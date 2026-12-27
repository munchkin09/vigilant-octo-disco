<script lang="ts">
	import { enhance } from '$app/forms';
	import { openLogin } from '#lib/native.ts';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();

	$effect(() => {
		if (form?.challenge) openLogin(form.challenge);
	});
</script>

<section>
	<h1>Planificador semanal</h1>
	<p class="soft">Entra con la cuenta de Google que el admin haya añadido a la lista.</p>
	{#if data.message}<p class="error" role="alert">{data.message}</p>{/if}
	<form method="POST" action={data.native ? '?/app' : '?/google'} {@attach data.native && enhance()}>
		<button>Entrar con Google</button>
	</form>
</section>

<style>
	section {
		display: grid;
		gap: 16px;
		max-width: 480px;
		margin: 12vh auto;
	}
</style>
