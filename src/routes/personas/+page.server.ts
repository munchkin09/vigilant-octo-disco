import { env } from 'cloudflare:workers';
import { error } from '@sveltejs/kit';
import { attempt } from '#lib/server/action.ts';
import { addPerson, listPeople, sameEmail, updatePerson } from '#lib/server/db.ts';
import type { Actions, PageServerLoad } from './$types';

function requireAdmin(locals: App.Locals) {
	if (!locals.isAdmin) error(403, 'Solo el admin puede gestionar las personas.');
}

export const load: PageServerLoad = async ({ locals }) => {
	requireAdmin(locals);
	const people = await listPeople(env.DB);
	return { people: people.map((p) => ({ ...p, admin: sameEmail(p.email, env.ADMIN_EMAIL) })) };
};

export const actions: Actions = {
	crear: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		return attempt(() =>
			addPerson(env.DB, String(form.get('nombre') ?? ''), String(form.get('correo') ?? ''))
		);
	},
	guardar: async ({ request, locals }) => {
		requireAdmin(locals);
		const form = await request.formData();
		return attempt(() =>
			updatePerson(
				env.DB,
				Number(form.get('id')),
				{
					name: String(form.get('nombre') ?? ''),
					email: String(form.get('correo') ?? ''),
					active: form.get('activa') === '1'
				},
				env.ADMIN_EMAIL
			)
		);
	}
};
