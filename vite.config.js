import adapter from '@sveltejs/adapter-auto';
import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig, loadEnv } from 'vite';

/**
 * Content-Security-Policy. SvelteKit le agrega solo los nonces para sus scripts y estilos en línea.
 * - Mercado Pago: el formulario del checkout termina en un redirect a su página de pago, y el
 *   navegador también valida ese destino contra `form-action`.
 * - Turnstile: script y iframe de challenges.cloudflare.com.
 * - Supabase Storage: imágenes de productos (https://<proyecto>.supabase.co/storage/...).
 * - Google Fonts: hoja de estilos y archivos de la tipografía Lora.
 * @param {boolean} desarrollo
 * @returns {import('@sveltejs/kit/vite').Config['csp']}
 */
const csp = (desarrollo) => ({
  directives: {
    'default-src': ['self'],
    'script-src': ['self', 'https://challenges.cloudflare.com'],
    'style-src': ['self', 'https://fonts.googleapis.com'],
    // Atributos style="..." generados por Svelte/Tailwind; no permiten ejecutar código.
    'style-src-attr': ['unsafe-inline'],
    'font-src': ['self', 'https://fonts.gstatic.com'],
    'img-src': ['self', 'data:', 'blob:', 'https://*.supabase.co'],
    'connect-src': [
      'self',
      'https://challenges.cloudflare.com',
      ...(desarrollo ? /** @type {['ws:']} */ (['ws:']) : []),
    ],
    'frame-src': ['https://challenges.cloudflare.com'],
    'form-action': [
      'self',
      'https://*.mercadopago.com.ar',
      'https://*.mercadopago.com',
      'https://*.mercadolibre.com',
    ],
    'frame-ancestors': ['none'],
    'base-uri': ['self'],
    'object-src': ['none'],
  },
});

export default defineConfig(({ mode, command }) => {
  // Carga el archivo .env en process.env para el servidor (las claves de Supabase y del admin).
  // En Vercel las variables ya vienen del entorno, así que no se pisan.
  for (const [key, value] of Object.entries(loadEnv(mode, process.cwd(), ''))) {
    process.env[key] ??= value;
  }

  return {
    plugins: [
      tailwindcss(),
      sveltekit({
        compilerOptions: {
          // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
          runes: ({ filename }) =>
            filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
        },

        csp: csp(command === 'serve'),

        // adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapter-auto for a list.
        // If your environment is not supported, or you settled on a specific environment, switch out the adapter.
        // See https://svelte.dev/docs/kit/adapters for more information about adapters.
        adapter: adapter(),
      }),
    ],
  };
});
