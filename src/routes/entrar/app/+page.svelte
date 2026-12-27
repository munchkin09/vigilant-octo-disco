<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { APP_SCHEME } from '#lib/app-id.ts';

	const code = $derived(page.url.searchParams.get('codigo') ?? '');
	const back = $derived(`${APP_SCHEME}://entrar?codigo=${encodeURIComponent(code)}`);

	// Algunos navegadores solo abren la app si se toca algo: para eso está el botón.
	onMount(() => location.assign(back));
</script>

<section>
	<h1>Ya casi está</h1>
	<p class="soft">Vuelve a la app para terminar de entrar.</p>
	<a class="button" href={back} rel="external">Volver a la app</a>
</section>

<style>
	section {
		display: grid;
		gap: 16px;
		max-width: 480px;
		margin: 12vh auto;
	}
</style>
