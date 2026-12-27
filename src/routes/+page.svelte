<script lang="ts">
	import { enhance } from '$app/forms';
	import Avisos from '#lib/Avisos.svelte';
	import { personColor } from '#lib/colors.ts';
	import { DAY_NAMES, NOTE_MAX, addDays, dayNumber, monday, weekDays, weekTitle } from '#lib/week.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const days = $derived(weekDays(data.start));
	const thisWeek = $derived(monday(data.today));
	const nextWeek = $derived(addDays(thisWeek, 7));
	const me = $derived(data.me!.id);
	const people = $derived([...data.people].sort((a, b) => Number(b.id === me) - Number(a.id === me)));
	const entry = (person: number, day: string) =>
		data.entries.find((e) => e.person_id === person && e.day === day);
	const notes = $derived(data.entries.filter((e) => e.note));
	const nameOf = (id: number) => data.people.find((p) => p.id === id)?.name;

	function status(person: number, day: string) {
		const e = entry(person, day);
		if (e?.done) return { kind: 'done', text: 'hecho' };
		if (!e?.planned) return { kind: '', text: 'libre' };
		return day < data.today
			? { kind: 'missed', text: 'previsto, sin confirmar' }
			: { kind: 'planned', text: 'previsto' };
	}
	const label = (day: string) => `${DAY_NAMES[days.indexOf(day)]} ${dayNumber(day)}`;
	const total = (person: number, field: 'done' | 'planned') =>
		data.entries.filter((e) => e.person_id === person && e[field]).length;
	const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

	// Al cambiar de semana, la nota vuelve a hoy (o al lunes de esa semana).
	let noteDay = $derived(days.includes(data.today) ? data.today : days[0]);
	let noteText = $derived(entry(me, noteDay)?.note ?? '');
</script>

<header>
	<h1>{weekTitle(data.start)}</h1>
	<div>
		<a class="button light" href="/?semana={addDays(data.start, -7)}" aria-label="Semana anterior">‹</a>
		<a class="button light" href="/?semana={addDays(data.start, 7)}" aria-label="Semana siguiente">›</a>
		{#if data.start === nextWeek}
			<a class="button" href="/">Ir a esta semana</a>
		{:else}
			{#if data.start !== thisWeek}<a class="button light" href="/">Esta semana</a>{/if}
			<a class="button" href="/?semana={nextWeek}">Planificar la que entra</a>
		{/if}
	</div>
</header>

{#if data.native}<Avisos isAdmin={data.isAdmin} notice={form?.notice} />{/if}
{#if form?.message}<p class="error" role="alert">{form.message}</p>{/if}

<section>
	<p class="soft">
		Toca un día futuro para preverlo. Toca hoy o un día pasado para confirmar que lo hiciste.
	</p>
	<div class="days" aria-hidden="true">
		{#each days as day, i (day)}
			<div class={{ today: day === data.today }}>
				{['L', 'M', 'X', 'J', 'V', 'S', 'D'][i]}<b>{dayNumber(day)}</b>
			</div>
		{/each}
	</div>
	{#each people as person (person.id)}
		<div class="row" style:--c={personColor(person.id)}>
			<p>
				{person.name}{person.active ? '' : ' (de baja)'}
				<span>{plural(total(person.id, 'done'), 'hecho')}, {plural(total(person.id, 'planned'), 'previsto')}</span>
			</p>
			<div class="marks">
				{#each days as day (day)}
					{const s = $derived(status(person.id, day))}
					{#if person.id === me}
						{const on = $derived(day > data.today ? entry(me, day)?.planned : entry(me, day)?.done)}
						<form method="POST" action="?/marcar&semana={data.start}" {@attach enhance()}>
							<input type="hidden" name="dia" value={day} />
							<input type="hidden" name="valor" value={on ? '0' : '1'} />
							<button class="mark mine {s.kind}" aria-label="{label(day)}: {s.text}"></button>
						</form>
					{:else}
						<span class="mark {s.kind}" role="img" aria-label="{person.name}, {label(day)}: {s.text}"></span>
					{/if}
				{/each}
			</div>
		</div>
	{/each}
	{#if days[6] >= data.today}
		<form class="repeat" method="POST" action="?/repetir&semana={data.start}" {@attach enhance()}>
			<input type="hidden" name="semana" value={data.start} />
			<button>Repetir mis días de la semana anterior</button>
		</form>
	{/if}
</section>

<section class="notes">
	<form method="POST" action="?/nota&semana={data.start}" {@attach enhance(() => ({ update }) => update({ reset: false }))}>
		<h2>Tu nota del día</h2>
		<label>
			Día
			<select name="dia" bind:value={noteDay}>
				{#each days as day (day)}<option value={day}>{label(day)}</option>{/each}
			</select>
		</label>
		<label>
			Nota (opcional)
			<textarea name="nota" rows="4" maxlength={NOTE_MAX} bind:value={noteText}></textarea>
		</label>
		<p class="soft">{noteText.length} de {NOTE_MAX}</p>
		<button>Guardar nota</button>
	</form>
	<div>
		<h2>Notas de la semana</h2>
		{#each notes as n (n.person_id + n.day)}
			<p class="note"><b>{nameOf(n.person_id)}, {label(n.day)}</b>{n.note}</p>
		{:else}
			<p class="soft">Nadie ha escrito nada todavía.</p>
		{/each}
	</div>
</section>

<style>
	header {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 14px;
		margin-bottom: 18px;
	}
	header div {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}
	.days,
	.marks {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		gap: 3px;
	}
	.days {
		margin: 14px 0 6px;
		color: var(--soft);
		font-size: 14px;
		text-align: center;
	}
	.days b {
		display: block;
		color: var(--ink);
		font-size: 18px;
		font-weight: 500;
	}
	.today,
	.today b {
		border-radius: 12px;
		background: var(--btn);
		color: var(--btn-ink);
	}
	.row {
		padding: 8px 0;
	}
	.row + .row {
		border-top: 1px solid var(--line);
	}
	.row p {
		display: flex;
		justify-content: space-between;
		gap: 10px;
		font-weight: 500;
		overflow-wrap: anywhere;
	}
	.row p span {
		color: var(--soft);
		font-weight: 400;
	}
	.mark {
		display: grid;
		grid-template: 100% / 100%;
		place-items: center;
		width: 100%;
		max-width: 38px;
		min-width: 0;
		min-height: 0;
		aspect-ratio: 1;
		margin: auto;
		padding: 0;
		border: 2px solid transparent;
		border-radius: 50%;
		background: none;
	}
	.mine {
		max-width: 60px;
		border-color: var(--line);
	}
	.mark::before {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: var(--line);
		content: '';
	}
	.planned {
		--p: light-dark(var(--c), color-mix(in srgb, var(--c), #fff 50%));
		border: 3px dashed var(--p);
	}
	.planned::before {
		background: var(--p);
	}
	.done {
		border-color: var(--c);
		background: var(--c);
	}
	.done::before {
		width: 34%;
		height: 17%;
		border: solid #fff;
		border-width: 0 0 4px 4px;
		border-radius: 0;
		background: none;
		transform: rotate(-45deg) translate(6%, -20%);
	}
	.missed {
		border-color: var(--line);
	}
	.missed::before {
		width: 16px;
		height: 3px;
		border-radius: 2px;
		background: var(--soft);
	}
	.repeat {
		margin-top: 14px;
	}
	.notes,
	.notes form {
		display: grid;
		gap: 14px;
		align-content: start;
	}
	.notes {
		gap: 30px;
	}
	.notes button {
		justify-self: start;
	}
	.note {
		margin-top: 12px;
		overflow-wrap: anywhere;
		white-space: pre-wrap;
	}
	.note b {
		display: block;
		font-weight: 500;
	}
	@media (min-width: 860px) {
		.row {
			display: grid;
			grid-template-columns: 170px 1fr;
			align-items: center;
		}
		.row p,
		.row p span {
			display: block;
		}
		.row p span {
			font-size: 14px;
		}
		.days {
			margin-left: 170px;
		}
		.notes {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
