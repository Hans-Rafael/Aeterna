// Genera el hash de la contraseña de admin para ADMIN_PASSWORD_HASH.
// Uso: node scripts/hash-password.mjs "tu-contraseña"
import { randomBytes, scryptSync } from 'node:crypto';

const password = process.argv[2];
if (!password) {
  console.error('Uso: node scripts/hash-password.mjs "tu-contraseña"');
  process.exit(1);
}

const MIN_LARGO = 12;
const complejidad = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(password)).length;
if (password.length < MIN_LARGO || complejidad < 3) {
  console.error(
    `Contraseña débil: usá al menos ${MIN_LARGO} caracteres y combiná 3 de estos: minúsculas, mayúsculas, números y símbolos.`
  );
  process.exit(1);
}

const salt = randomBytes(16);
const hash = scryptSync(password, salt, 64);
console.log(`scrypt:${salt.toString('base64')}:${hash.toString('base64')}`);
