import { env } from 'cloudflare:workers';
import { history, listPeople } from '#lib/server/db.ts';
import { monday, todayInMadrid } from '#lib/week.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const [people, rows] = await Promise.all([
		listPeople(env.DB),
		history(env.DB, monday(todayInMadrid()))
	]);
	const weeks = [...new Set(rows.map((r) => r.week))].map((week) => ({
		week,
		counts: Object.fromEntries(rows.filter((r) => r.week === week).map((r) => [r.person_id, r.done]))
	}));
	return {
		weeks,
		people: people
			.filter((p) => p.active || rows.some((r) => r.person_id === p.id))
			.map(({ id, name, active }) => ({ id, name, active }))
	};
};
