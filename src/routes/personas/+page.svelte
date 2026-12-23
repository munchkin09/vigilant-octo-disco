<script lang="ts">
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

<section>
	<h1>Personas</h1>
	<p class="soft">Solo estas cuentas de Google pueden entrar. Dar de baja a alguien conserva su histórico.</p>
	{#each data.people as p (p.id)}
		<form class="person" method="POST" action="?/guardar" {@attach enhance(() => ({ update }) => update({ reset: false }))}>
			<input type="hidden" name="id" value={p.id} />
			<label>Nombre<input name="nombre" value={p.name} maxlength="40" required /></label>
			<label>Correo de Google<input name="correo" type="email" value={p.email} readonly={p.admin} required /></label>
			{#if p.admin}
				<input type="hidden" name="activa" value="1" />
				<p class="soft">Admin</p>
			{:else}
				<label>
					Acceso
					<select name="activa" value={p.active ? '1' : '0'}>
						<option value="1">Puede entrar</option>
						<option value="0">De baja</option>
					</select>
				</label>
			{/if}
			<button>Guardar</button>
		</form>
	{/each}
</section>

<section>
	<h2>Añadir a alguien</h2>
	<form class="person" method="POST" action="?/crear" {@attach enhance()}>
		<label>Nombre<input name="nombre" maxlength="40" required /></label>
		<label>Correo de Google<input name="correo" type="email" required /></label>
		<button>Añadir</button>
	</form>
</section>

<style>
	.person {
		display: grid;
		gap: 10px;
		padding-block: 16px;
	}
	.person + .person {
		border-top: 1px solid var(--line);
	}
	@media (min-width: 760px) {
		.person {
			grid-template-columns: 1fr 1.6fr 150px 110px;
			align-items: end;
		}
		.person button {
			grid-column: 4;
		}
		.person p {
			padding-block: 10px;
		}
	}
</style>
