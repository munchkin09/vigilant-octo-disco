<script lang="ts">
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<section>
	<h1>Planificador semanal</h1>
	<p class="soft">Entra con la cuenta de Google que el admin haya añadido a la lista.</p>
	{#if data.message}<p class="error" role="alert">{data.message}</p>{/if}
	<form method="POST"><button>Entrar con Google</button></form>
</section>

<style>
	section {
		display: grid;
		gap: 16px;
		max-width: 480px;
		margin: 12vh auto;
	}
</style>
