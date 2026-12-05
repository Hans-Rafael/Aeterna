import { redirect } from '@sveltejs/kit';
import { dev } from '$app/env';
import { COOKIE_NAME, isValidSession } from '#lib/server/auth.js';

/**
 * Protege todo /admin (también los POST de formularios, que no pasan por el load del layout).
 * La única ruta pública es /admin/login.
 * @param {{ event: import('@sveltejs/kit').RequestEvent, resolve: (event: import('@sveltejs/kit').RequestEvent) => Promise<Response> }} input
 */
export async function handle({ event, resolve }) {
  // Fuerza HTTPS: detrás de Vercel/Cloudflare el protocolo original llega en x-forwarded-proto.
  // Se usa 308 para que los POST (ej. el webhook) conserven método y cuerpo.
  if (!dev && event.request.headers.get('x-forwarded-proto') === 'http') {
    const destino = new URL(event.url);
    destino.protocol = 'https:';
    return new Response(null, { status: 308, headers: { location: destino.toString() } });
  }

  const { pathname } = event.url;
  if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login')) {
    const valida = isValidSession(
      event.cookies.get(COOKIE_NAME),
      process.env.ADMIN_USERNAME,
      process.env.ADMIN_SESSION_SECRET
    );
    if (!valida) redirect(303, '/admin/login');
  }
  const response = await resolve(event);
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-Frame-Options', 'DENY');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=()'
  );
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
  if (event.url.protocol === 'https:') {
    // Sin `preload` a propósito: es un compromiso difícil de revertir; solo conviene con dominio propio.
    response.headers.set('Strict-Transport-Security', 'max-age=63072000; includeSubDomains');
  }
  return response;
}
