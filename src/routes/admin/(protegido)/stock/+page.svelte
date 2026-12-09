<script>
  import { enhance } from '$app/forms';
  import { formaLabels } from '#lib/products.js';

  let { data, form } = $props();
  /** @type {Record<string, string>} */
  const categorias = { jabon: 'Jabón', vela: 'Vela' };
  let modo = $state('sumar');

  let productos = $derived(
    [...data.products].sort(
      (a, b) =>
        a.category.localeCompare(b.category) ||
        (a.shape ?? '').localeCompare(b.shape ?? '') ||
        a.name.localeCompare(b.name)
    )
  );
</script>

<svelte:head>
  <title>Stock · Admin · Aeterna</title>
</svelte:head>

<section class="mx-auto max-w-5xl px-4 pt-12 pb-16">
  <div class="flex flex-wrap items-center justify-between gap-4">
    <h1 class="font-serif text-3xl text-cacao">Editar stock</h1>
    <a
      href="/admin"
      class="rounded-full border border-cacao/20 px-4 py-2 text-sm hover:border-rosa-oscuro"
      >Volver</a
    >
  </div>

  {#if form?.error}
    <p class="mt-6 rounded-2xl bg-rosa p-3 text-sm">{form.error}</p>
  {:else if form && 'actualizados' in form}
    <p class="mt-6 rounded-2xl bg-salvia/20 p-3 text-sm">
      {form.actualizados} producto(s) actualizado(s).
    </p>
  {/if}

  <form
    method="POST"
    use:enhance={() =>
      async ({ update }) =>
        update({ reset: true })}
  >
    <div class="mt-6 flex flex-wrap items-center gap-4 text-sm">
      <label class="flex items-center gap-2">
        <input type="radio" name="modo" value="sumar" bind:group={modo} /> Sumar a lo que hay
      </label>
      <label class="flex items-center gap-2">
        <input type="radio" name="modo" value="fijar" bind:group={modo} /> Fijar cantidad
      </label>
      <button class="ml-auto rounded-full bg-cacao px-5 py-2 text-crema hover:bg-rosa-oscuro"
        >Guardar cambios</button
      >
    </div>

    <div class="mt-4 overflow-x-auto rounded-2xl border border-cacao/10 bg-white">
      <table class="w-full text-sm">
        <thead class="bg-vainilla/30 text-left text-cacao/70">
          <tr>
            <th class="px-4 py-3 font-normal">Producto</th>
            <th class="font-normal">Categoría</th>
            <th class="font-normal">Forma</th>
            <th class="font-normal">Variedad</th>
            <th class="font-normal">Stock actual</th>
            <th class="pr-4 font-normal">{modo === 'sumar' ? 'Sumar' : 'Nuevo stock'}</th>
          </tr>
        </thead>
        <tbody>
          {#each productos as p (p.id)}
            <tr class="border-t border-cacao/10">
              <td class="px-4 py-2 font-serif text-base">{p.name}</td>
              <td>{categorias[p.category]}</td>
              <td>{(p.shape && formaLabels[p.shape]) || p.shape || '—'}</td>
              <td>{p.fragrance || '—'}</td>
              <td>{p.stock}</td>
              <td class="py-2 pr-4">
                <input
                  type="number"
                  step="1"
                  min={modo === 'sumar' ? undefined : 0}
                  name="stock_{p.id}"
                  placeholder={modo === 'sumar' ? '0' : String(p.stock)}
                  class="w-24 rounded-lg border border-cacao/20 px-2 py-1"
                />
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </form>
</section>
