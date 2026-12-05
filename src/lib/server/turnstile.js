const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/**
 * Clave del sitio (pública) para mostrar el widget. Solo se entrega si Turnstile está completo,
 * es decir, si también está la clave secreta: así nunca se muestra un widget que no se verifica.
 * @returns {string | null}
 */
export function claveSitioTurnstile() {
  const site = process.env.PUBLIC_TURNSTILE_SITE_KEY;
  return site && process.env.TURNSTILE_SECRET_KEY ? site : null;
}

/**
 * Verifica el token de Cloudflare Turnstile que el navegador manda en `cf-turnstile-response`.
 * Solo exige el token si están configuradas LAS DOS claves (sitio y secreta); si falta alguna,
 * no bloquea (para no dejar sin acceso al admin ni sin ventas por un error de configuración)
 * pero avisa en el log.
 * @param {FormData} form
 * @param {string} ip
 * @returns {Promise<boolean>}
 */
export async function verificarTurnstile(form, ip) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!claveSitioTurnstile() || !secret) {
    console.warn(
      '[turnstile] faltan claves PUBLIC_TURNSTILE_SITE_KEY o TURNSTILE_SECRET_KEY: anti-spam desactivado'
    );
    return true;
  }

  const token = String(form.get('cf-turnstile-response') ?? '');
  if (!token || token.length > 2048) return false;

  try {
    const res = await fetch(VERIFY_URL, {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(5000),
    });
    const datos = await res.json();
    return datos.success === true;
  } catch (err) {
    // Si Cloudflare no responde, preferimos bloquear antes que dejar pasar bots.
    console.error('[turnstile] error al verificar:', err);
    return false;
  }
}
