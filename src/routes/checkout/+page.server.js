import { fail, redirect } from '@sveltejs/kit';
import { normalizarCuit } from '#lib/cuit.js';
import { errorEmail, errorNombre, errorTelefono } from '#lib/validar.js';
import { MINUTOS_RESERVA } from '#lib/envio.js';
import { getActiveProducts } from '#lib/server/catalog.js';
import { crearPreferencia } from '#lib/server/mercadopago.js';
import { ipCliente } from '#lib/server/ip.js';
import { claveSitioTurnstile, verificarTurnstile } from '#lib/server/turnstile.js';
import {
  SinStockError,
  crearPedido,
  guardarPreferencia,
  vencerPedidosViejos,
} from '#lib/server/orders.js';

const MAX_QTY = 99;

/** @param {FormDataEntryValue | null} valor */
const texto = (valor) => String(valor ?? '').trim();

/** Largo máximo del JSON del carrito (unos 100 productos distintos sobran). */
const MAX_CARRITO_CHARS = 8000;

export function load() {
  return { siteKey: claveSitioTurnstile() };
}

/** @type {import('./$types').Actions} */
export const actions = {
  default: async (event) => {
    const { request, url } = event;
    const form = await request.formData();

    if (!(await verificarTurnstile(form, ipCliente(event)))) {
      return fail(400, {
        error: 'No pudimos verificar que no sos un robot. Probá de nuevo.',
        nombre: texto(form.get('nombre')),
        email: texto(form.get('email')),
        telefono: texto(form.get('telefono')),
        metodo_pago: texto(form.get('metodo_pago')) === 'alias' ? 'alias' : 'mercadopago',
      });
    }

    // Solo hay retiro / punto de encuentro en Escobar (se coordina por WhatsApp). No hay envíos.
    const datos = {
      nombre: texto(form.get('nombre')),
      email: texto(form.get('email')),
      telefono: texto(form.get('telefono')),
      entrega: 'retiro',
      envio: null,
    };

    const metodoPago = texto(form.get('metodo_pago')) === 'alias' ? 'alias' : 'mercadopago';

    // Transferencia: necesitamos saber quién transfiere para cruzarlo con el banco.
    /** @type {{ nombre: string, cuit: string } | null} */
    let pagador = null;
    if (metodoPago === 'alias') {
      const nombrePagador = texto(form.get('pagador_nombre'));
      const cuit = normalizarCuit(texto(form.get('pagador_cuit')));
      const recuerdo = {
        metodo_pago: 'alias',
        pagador_nombre: nombrePagador,
        pagador_cuit: texto(form.get('pagador_cuit')),
      };
      const errorPagador =
        (errorNombre(nombrePagador) &&
          `El nombre del titular de la cuenta ${errorNombre(nombrePagador)}.`) ||
        (!cuit && 'El CUIT/CUIL del titular no es válido (11 dígitos, ej. 20-12345678-9).') ||
        null;
      if (errorPagador || !cuit) {
        return fail(400, { error: errorPagador, ...datos, ...recuerdo });
      }
      pagador = { nombre: nombrePagador, cuit };
    }

    // El teléfono es obligatorio siempre (la entrega se coordina por WhatsApp).
    // El email solo es obligatorio con Mercado Pago; con alias es opcional pero, si se pone, válido.
    const errorDatos =
      (errorNombre(datos.nombre) && `El nombre ${errorNombre(datos.nombre)}.`) ||
      (errorTelefono(datos.telefono) && `El teléfono ${errorTelefono(datos.telefono)}.`) ||
      (datos.email || metodoPago === 'mercadopago'
        ? errorEmail(datos.email) && `El email ${errorEmail(datos.email)}.`
        : null) ||
      null;
    if (errorDatos) {
      return fail(400, { error: errorDatos, ...datos, metodo_pago: metodoPago });
    }

    // El carrito llega como lista de { slug, qty }. El precio NUNCA viene del navegador.
    /** @type {{ slug: string, qty: number }[]} */
    let pedidoCarrito;
    try {
      const crudo = texto(form.get('carrito')) || '[]';
      if (crudo.length > MAX_CARRITO_CHARS) throw new Error('carrito demasiado grande');
      pedidoCarrito = JSON.parse(crudo);
    } catch {
      return fail(400, { error: 'El carrito no es válido. Probá de nuevo.', ...datos });
    }
    if (
      !Array.isArray(pedidoCarrito) ||
      pedidoCarrito.length === 0 ||
      !pedidoCarrito.every(
        (i) =>
          typeof i.slug === 'string' && Number.isInteger(i.qty) && i.qty >= 1 && i.qty <= MAX_QTY
      )
    ) {
      return fail(400, { error: 'El carrito no es válido. Probá de nuevo.', ...datos });
    }

    const catalogo = /** @type {any[]} */ (await getActiveProducts());
    const lineas = [];
    for (const item of pedidoCarrito) {
      const product = catalogo.find((p) => p.slug === item.slug);
      // Productos de muestra no tienen id en la base: no se pueden cobrar.
      if (!product || !product.id) {
        return fail(400, {
          error: 'Algún producto del carrito ya no está disponible. Revisá el carrito.',
          ...datos,
        });
      }
      lineas.push({ product, qty: item.qty });
    }

    // Stock a descontar: un pack descuenta las unidades de sus componentes.
    /** @type {{ product_id: string, qty: number }[]} */
    const reservas = [];
    for (const l of lineas) {
      if (l.product.isPack) {
        for (const c of l.product.componentes ?? []) {
          reservas.push({ product_id: c.product_id, qty: c.quantity * l.qty });
        }
      } else {
        reservas.push({ product_id: l.product.id, qty: l.qty });
      }
    }

    // Liberamos el stock de pedidos viejos que nunca se pagaron.
    await vencerPedidosViejos(MINUTOS_RESERVA);

    let pedido;
    try {
      pedido = await crearPedido({ datos, costoEnvio: 0, lineas, reservas, metodoPago, pagador });
    } catch (err) {
      if (err instanceof SinStockError) {
        return fail(409, {
          error: 'Alguno de los productos ya no tiene stock suficiente. Revisá el carrito.',
          ...datos,
        });
      }
      throw err;
    }

    if (metodoPago === 'alias') redirect(303, `/checkout/alias?pedido=${pedido.id}`);

    // Mercado Pago necesita una URL pública para avisar del pago. En localhost no la usamos.
    const esLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    const items = lineas.map((l) => ({
      title: `${l.product.name} (${l.product.fragrance})`,
      quantity: l.qty,
      unit_price: l.product.price,
    }));

    const preferencia = await crearPreferencia({
      pedidoId: pedido.id,
      items,
      baseUrl: url.origin,
      notificationUrl: esLocal ? null : `${url.origin}/api/mercadopago/webhook`,
      payer: { name: datos.nombre, email: datos.email },
    });

    await guardarPreferencia(pedido.id, String(preferencia.id));
    redirect(303, String(preferencia.init_point), { external: true });
  },
};
