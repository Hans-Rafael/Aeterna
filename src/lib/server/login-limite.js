import { createHmac } from 'node:crypto';
import { adminClient } from '#lib/server/supabaseAdmin.js';
import { limpiarFallos, registrarFallo, segundosBloqueado } from '#lib/server/auth.js';

const MAX_INTENTOS = 5;
const VENTANA_MS = 15 * 60 * 1000;

/** Huella de la IP: no guardamos la IP en claro en la base. @param {string} ip */
function huella(ip) {
  return createHmac('sha256', process.env.ADMIN_SESSION_SECRET ?? 'sin-secreto')
    .update(ip)
    .digest('hex');
}

/**
 * Segundos de bloqueo restantes para esta IP (0 si puede intentar).
 * Usa Supabase para que el límite valga entre instancias; si la base falla, cae al límite en memoria.
 * @param {string} ip
 * @returns {Promise<number>}
 */
export async function esperaLogin(ip) {
  try {
    const { data, error } = await adminClient()
      .from('login_intentos')
      .select('fallos, desde')
      .eq('huella', huella(ip))
      .maybeSingle();
    if (error) throw error;
    if (!data) return segundosBloqueado(ip);
    const restante = new Date(data.desde).getTime() + VENTANA_MS - Date.now();
    if (restante <= 0) return 0;
    return data.fallos >= MAX_INTENTOS ? Math.ceil(restante / 1000) : 0;
  } catch {
    return segundosBloqueado(ip);
  }
}

/** @param {string} ip */
export async function falloLogin(ip) {
  registrarFallo(ip); // respaldo en memoria
  try {
    const db = adminClient();
    const h = huella(ip);
    const { data } = await db
      .from('login_intentos')
      .select('fallos, desde')
      .eq('huella', h)
      .maybeSingle();
    const vigente = data && new Date(data.desde).getTime() + VENTANA_MS > Date.now();
    await db.from('login_intentos').upsert({
      huella: h,
      fallos: vigente ? data.fallos + 1 : 1,
      desde: vigente ? data.desde : new Date().toISOString(),
    });
  } catch (err) {
    console.error('[login] no se pudo guardar el intento fallido:', err);
  }
}

/** @param {string} ip */
export async function loginOk(ip) {
  limpiarFallos(ip);
  try {
    await adminClient().from('login_intentos').delete().eq('huella', huella(ip));
  } catch {
    // no es crítico
  }
}
