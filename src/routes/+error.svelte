<script lang="ts">
	import { page } from '$app/state';
</script>

<section>
	<h1>{page.status === 404 ? 'Esta página no existe' : 'Algo no ha ido bien'}</h1>
	<p>{page.status === 404 ? '' : page.error?.message}</p>
	<p><a href="/">Volver a la semana</a></p>
</section>

<style>
	a {
		color: inherit;
	}
</style>
