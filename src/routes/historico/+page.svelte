<script lang="ts">
	import { personColor } from '#lib/colors.ts';
	import { weekTitle } from '#lib/week.ts';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<section>
	<h1>Histórico</h1>
	{#if data.weeks.length}
		<p class="soft">Días hechos por semana. Abre una semana para ver el detalle y las notas.</p>
		<div class="scroll">
			<table>
				<thead>
					<tr>
						<th scope="col">Semana</th>
						{#each data.people as p (p.id)}
							<th scope="col">{p.name}{p.active ? '' : ' (de baja)'}</th>
						{/each}
					</tr>
				</thead>
				<tbody>
					{#each data.weeks as w (w.week)}
						<tr>
							<th scope="row">
								<a href="/?semana={w.week}">{weekTitle(w.week).replace('Semana del ', '')} {w.week.slice(0, 4)}</a>
							</th>
							{#each data.people as p (p.id)}
								<td><b class={{ zero: !w.counts[p.id] }} style:--c={personColor(p.id)}>{w.counts[p.id] ?? 0}</b></td>
							{/each}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<p class="soft">Aquí aparecerán las semanas terminadas. De momento no hay ninguna.</p>
	{/if}
</section>

<style>
	.scroll {
		margin-top: 14px;
		overflow-x: auto;
	}
	table {
		width: 100%;
		border-collapse: collapse;
	}
	th {
		font-weight: 500;
		text-align: left;
	}
	th,
	td {
		min-width: 64px;
		padding: 8px 10px 8px 0;
		border-bottom: 1px solid var(--line);
	}
	th:first-child {
		min-width: 150px;
	}
	a {
		display: block;
		padding-block: 8px;
		color: inherit;
	}
	b {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 50%;
		background: var(--c);
		color: #fff;
		font-weight: 600;
	}
	.zero {
		background: none;
		color: var(--soft);
	}
</style>
