<script>
  import { onMount } from 'svelte';

  /** @type {{ siteKey?: string | null }} */
  let { siteKey = null } = $props();

  const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

  /** @type {HTMLDivElement | undefined} */
  let contenedor = $state();

  /** Carga el script de Cloudflare una sola vez. @returns {Promise<void>} */
  function cargarScript() {
    return new Promise((resolve, reject) => {
      if (/** @type {any} */ (window).turnstile) return resolve();
      let tag = /** @type {HTMLScriptElement | null} */ (
        document.querySelector(`script[src="${SCRIPT_SRC}"]`)
      );
      if (!tag) {
        tag = document.createElement('script');
        tag.src = SCRIPT_SRC;
        tag.async = true;
        document.head.appendChild(tag);
      }
      tag.addEventListener('load', () => resolve(), { once: true });
      tag.addEventListener('error', () => reject(new Error('turnstile')), { once: true });
    });
  }

  onMount(() => {
    if (!siteKey) return;
    /** @type {string | undefined} */
    let widgetId;
    let activo = true;

    cargarScript()
      .then(() => {
        if (!activo || !contenedor) return;
        widgetId = /** @type {any} */ (window).turnstile.render(contenedor, {
          sitekey: siteKey,
          language: 'es',
        });
      })
      .catch(() => {});

    return () => {
      activo = false;
      if (widgetId) /** @type {any} */ (window).turnstile?.remove(widgetId);
    };
  });
</script>

{#if siteKey}
  <!-- Turnstile agrega solo el campo oculto `cf-turnstile-response` dentro del formulario. -->
  <div bind:this={contenedor} class="min-h-[65px]"></div>
{/if}
