<script lang="ts">
	import '@fontsource-variable/fredoka';
	import '../app.css';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();
</script>

<svelte:head>
	<title>Planificador semanal</title>
	<link rel="icon" href={favicon} />
</svelte:head>

<main>
	{#if data.me}
		<nav aria-label="Principal">
			<a href="/">Semana</a>
			<a href="/historico">Histórico</a>
			{#if data.isAdmin}<a href="/personas">Personas</a>{/if}
			<form method="POST" action="/salir"><button class="light">Salir</button></form>
		</nav>
	{/if}
	{@render children()}
</main>

<style>
	main {
		max-width: 1080px;
		margin: auto;
		padding: 12px 16px 48px;
	}
	nav {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 18px;
		margin-bottom: 14px;
	}
	a {
		padding-block: 10px;
		color: inherit;
		font-weight: 500;
	}
	form {
		margin-left: auto;
	}
</style>
