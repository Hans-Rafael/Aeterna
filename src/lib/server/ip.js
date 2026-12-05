/**
 * IP del visitante. Detrás de Cloudflare (nube naranja) la IP "directa" que ve Vercel puede ser la
 * de Cloudflare, y el límite de intentos del login trataría a todos como la misma persona.
 *
 * Solo si TRUST_CLOUDFLARE_IP=1 se usa la cabecera CF-Connecting-IP. Se deja apagado por defecto
 * porque esa cabecera la puede falsificar cualquiera que entre directo a Vercel sin pasar por
 * Cloudflare. Activala únicamente cuando el sitio ya esté detrás de Cloudflare.
 * @param {{ request: Request, getClientAddress: () => string }} event
 * @returns {string}
 */
export function ipCliente(event) {
  if (process.env.TRUST_CLOUDFLARE_IP === '1') {
    const cf = event.request.headers.get('cf-connecting-ip');
    if (cf && cf.length <= 64) return cf;
  }
  return event.getClientAddress();
}
