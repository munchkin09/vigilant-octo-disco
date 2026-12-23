import { env } from 'cloudflare:workers';
import { attempt } from '#lib/server/action.ts';
import { listPeople, markDay, repeatPreviousWeek, saveNote, weekEntries } from '#lib/server/db.ts';
import { isDay, monday, todayInMadrid } from '#lib/week.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const today = todayInMadrid();
	const asked = url.searchParams.get('semana');
	const start = monday(isDay(asked) ? asked : today);
	const [people, entries] = await Promise.all([listPeople(env.DB), weekEntries(env.DB, start)]);
	return {
		today,
		start,
		entries,
		// Quien está de baja solo sale en las semanas en las que apuntó algo. El correo no va al navegador.
		people: people
			.filter((p) => p.active || entries.some((e) => e.person_id === p.id))
			.map(({ id, name, active }) => ({ id, name, active }))
	};
};

export const actions: Actions = {
	marcar: async ({ request, locals }) => {
		const form = await request.formData();
		return attempt(() =>
			markDay(env.DB, locals.person!.id, form.get('dia'), form.get('valor') === '1', todayInMadrid())
		);
	},
	nota: async ({ request, locals }) => {
		const form = await request.formData();
		return attempt(() =>
			saveNote(env.DB, locals.person!.id, form.get('dia'), String(form.get('nota') ?? ''))
		);
	},
	repetir: async ({ request, locals }) => {
		const form = await request.formData();
		return attempt(() =>
			repeatPreviousWeek(env.DB, locals.person!.id, form.get('semana'), todayInMadrid())
		);
	}
};
