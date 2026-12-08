<script>
  import { aromas } from '#lib/products.js';

  /** @type {{ products: import('#lib/products.js').Product[] }} */
  let { products } = $props();

  // Fotos de ingredientes: src/lib/assets/aromas/<aroma>.jpg (en minúsculas y sin tildes: limon.jpg).
  const fotos = /** @type {Record<string, string>} */ (
    import.meta.glob('../assets/aromas/*.{jpg,jpeg,png,webp}', {
      eager: true,
      query: '?url',
      import: 'default',
    })
  );
  const fotoIngrediente = Object.fromEntries(
    Object.entries(fotos).map(([ruta, url]) => [ruta.split('/').pop()?.split('.')[0], url])
  );
  /** @param {string} nombre */
  const archivo = (nombre) =>
    nombre
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();

  // `aromas.vela` tiene solo aromas (sin funciones como Exfoliante).
  // Se muestra cada aroma con la foto del ingrediente (haya o no productos) o,
  // si falta esa foto, con la de un producto de ese aroma.
  let items = $derived(
    aromas.vela.flatMap((nombre) => {
      const foto =
        fotoIngrediente[archivo(nombre)] ??
        products.find((p) => p.fragrance === nombre && p.image)?.image;
      return foto ? [{ nombre, foto }] : [];
    })
  );

  // Cada mitad de la cinta tiene que ser más ancha que la pantalla para que no queden huecos.
  let cinta = $derived(
    Array.from({ length: Math.ceil(12 / (items.length || 1)) }, () => items).flat()
  );
</script>

{#if items.length}
  <section class="mt-10" aria-labelledby="titulo-aromas">
    <h2 id="titulo-aromas" class="text-center text-xs tracking-[0.4em] text-rosa-oscuro uppercase">
      Nuestros Aromas y Bases
    </h2>
    <div class="ventana mt-5 overflow-hidden py-2">
      <div class="cinta flex w-max">
        {#each [0, 1] as mitad (mitad)}
          <ul class="flex shrink-0" class:copia={mitad === 1} aria-hidden={mitad === 1}>
            {#each cinta as item, i (i)}
              {@const repetido = mitad === 1 || i >= items.length}
              <li class:copia={repetido} aria-hidden={repetido}>
                <a
                  href="/tienda?aroma={encodeURIComponent(item.nombre)}"
                  tabindex={repetido ? -1 : undefined}
                  class="mx-5 flex items-center gap-3 font-serif text-lg text-cacao/80 hover:text-rosa-oscuro"
                >
                  <img
                    src={item.foto}
                    alt=""
                    loading="lazy"
                    class="h-14 w-14 rounded-full border border-cacao/10 object-cover"
                  />
                  {item.nombre}
                </a>
              </li>
            {/each}
          </ul>
        {/each}
      </div>
    </div>
  </section>
{/if}

<style>
  .cinta {
    animation: desplazar 40s linear infinite;
  }
  .ventana:hover .cinta,
  .ventana:focus-within .cinta {
    animation-play-state: paused;
  }
  @keyframes desplazar {
    to {
      transform: translateX(-50%);
    }
  }
  /* Sin movimiento: lista fija, sin repetidos. */
  @media (prefers-reduced-motion: reduce) {
    .cinta {
      animation: none;
      width: auto;
      justify-content: center;
    }
    ul {
      flex-wrap: wrap;
      flex-shrink: 1;
      justify-content: center;
      row-gap: 1rem;
    }
    .copia {
      display: none;
    }
  }
</style>
