import { env } from 'cloudflare:workers';
import { redirect } from '@sveltejs/kit';
import type { Handle } from '@sveltejs/kit/hooks';
import { SESSION } from '#lib/server/cookies.ts';
import { sameEmail, sessionPerson } from '#lib/server/db.ts';

const PUBLIC = new Set([
	'/entrar',
	'/entrar/app',
	'/auth/google',
	'/auth/app',
	'/auth/app/canje',
	'/tareas/avisos' // Solo responde al programador del propio Worker.
]);

export const handle: Handle = async ({ event, resolve }) => {
	const token = event.cookies.get(SESSION);
	const person = token ? await sessionPerson(env.DB, token) : null;
	event.locals.person = person;
	event.locals.isAdmin = !!person && !!env.ADMIN_EMAIL && sameEmail(person.email, env.ADMIN_EMAIL);

	if (!person && !PUBLIC.has(event.url.pathname)) redirect(303, '/entrar');

	const response = await resolve(event);
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'same-origin');
	response.headers.set('Cache-Control', 'private, no-store');
	return response;
};
