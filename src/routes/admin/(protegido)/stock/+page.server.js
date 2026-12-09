import { fail } from '@sveltejs/kit';
import { actualizarStocks, listAllProducts } from '#lib/server/admin-products.js';

export async function load() {
  const products = await listAllProducts();
  return { products: products.filter((/** @type {any} */ p) => !p.is_pack) };
}

/** @type {import('./$types').Actions} */
export const actions = {
  default: async ({ request }) => {
    const form = await request.formData();
    const sumar = form.get('modo') !== 'fijar';
    const productos = await listAllProducts();

    /** @type {{ id: string, stock: number }[]} */
    const cambios = [];
    for (const p of productos) {
      if (p.is_pack) continue;
      const crudo = String(form.get(`stock_${p.id}`) ?? '').trim();
      if (crudo === '') continue;
      if (!/^-?\d+$/.test(crudo)) return fail(400, { error: `Cantidad inválida en "${p.name}".` });
      const valor = Number.parseInt(crudo, 10);
      const nuevo = sumar ? (p.stock ?? 0) + valor : valor;
      if (nuevo < 0) return fail(400, { error: `"${p.name}" quedaría con stock negativo.` });
      if (nuevo !== p.stock) cambios.push({ id: p.id, stock: nuevo });
    }

    await actualizarStocks(cambios);
    return { actualizados: cambios.length };
  },
};
