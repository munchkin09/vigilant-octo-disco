<script lang="ts">
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { enableNotifications, notificationState } from '#lib/native.ts';

	let { isAdmin, notice }: { isAdmin: boolean; notice?: string } = $props();
	let permission = $state<string>();
	let failed = $state(false);

	const update = (next: Promise<string>) =>
		next.then(
			(value) => {
				permission = value;
				failed = false;
			},
			(e) => {
				console.error('Avisos:', e);
				failed = true;
			}
		);
	onMount(() => {
		update(notificationState());
	});
</script>

{#if failed || permission === 'denied' || permission?.startsWith('prompt') || (permission === 'granted' && isAdmin)}
	<section>
		{#if permission === 'granted' && !failed}
			<form method="POST" action="?/probar" {@attach enhance()}>
				<button class="light">Enviarme un aviso de prueba</button>
			</form>
			{#if notice}<p role="status">{notice}</p>{/if}
		{:else if permission === 'denied' && !failed}
			<p class="soft">Los avisos están desactivados. Puedes activarlos en los ajustes del móvil.</p>
		{:else}
			<p>Te avisamos el domingo para planificar y la noche de cada día previsto para confirmarlo.</p>
			<button onclick={() => update(enableNotifications())}>Activar avisos</button>
			{#if failed}<p class="error" role="alert">No se han podido activar los avisos. Prueba otra vez.</p>{/if}
		{/if}
	</section>
{/if}

<style>
	section {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}
</style>
