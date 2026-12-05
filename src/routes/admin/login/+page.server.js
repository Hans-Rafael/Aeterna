import { fail, redirect } from '@sveltejs/kit';
import { COOKIE_NAME, DURACION_S, createSessionToken, verifyPassword } from '#lib/server/auth.js';
import { ipCliente } from '#lib/server/ip.js';
import { esperaLogin, falloLogin, loginOk } from '#lib/server/login-limite.js';
import { claveSitioTurnstile, verificarTurnstile } from '#lib/server/turnstile.js';

/** Largo máximo aceptado: evita gastar CPU en scrypt con entradas enormes. */
const MAX_CAMPO = 200;

export function load() {
  return { siteKey: claveSitioTurnstile() };
}

/** @type {import('./$types').Actions} */
export const actions = {
  default: async (event) => {
    const { request, cookies, url } = event;
    const ip = ipCliente(event);
    const espera = await esperaLogin(ip);
    if (espera > 0) {
      return fail(429, {
        error: `Demasiados intentos. Probá de nuevo en ${Math.ceil(espera / 60)} min.`,
        usuario: '',
      });
    }

    const form = await request.formData();
    const usuario = String(form.get('usuario') ?? '').trim();
    const contrasena = String(form.get('contrasena') ?? '');

    if (usuario.length > MAX_CAMPO || contrasena.length > MAX_CAMPO) {
      await falloLogin(ip);
      return fail(400, { error: 'Usuario o contraseña incorrectos.', usuario: '' });
    }

    if (!(await verificarTurnstile(form, ip))) {
      return fail(400, {
        error: 'No pudimos verificar que no sos un robot. Probá de nuevo.',
        usuario,
      });
    }

    const adminUser = process.env.ADMIN_USERNAME;
    const adminHash = process.env.ADMIN_PASSWORD_HASH;
    const secret = process.env.ADMIN_SESSION_SECRET;

    const okUsuario = Boolean(adminUser) && usuario === adminUser;
    const okContrasena = verifyPassword(contrasena, adminHash);

    if (!secret || !okUsuario || !okContrasena) {
      await falloLogin(ip);
      return fail(400, { error: 'Usuario o contraseña incorrectos.', usuario });
    }

    await loginOk(ip);
    cookies.set(COOKIE_NAME, createSessionToken(usuario, secret), {
      path: '/',
      httpOnly: true,
      sameSite: 'strict',
      secure: url.protocol === 'https:',
      maxAge: DURACION_S,
    });
    redirect(303, '/admin');
  },
};
