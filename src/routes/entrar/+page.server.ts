import { env } from 'cloudflare:workers';
import { redirect } from '@sveltejs/kit';
import { ATTEMPT, cookieOptions } from '#lib/server/cookies.ts';
import { authUrl, newAttempt } from '#lib/server/google.ts';
import type { Actions, PageServerLoad } from './$types';

const MESSAGES: Record<string, string> = {
	lista: 'Esa cuenta no está en la lista. Pide al admin que te añada.',
	google: 'No se ha podido completar el acceso con Google. Prueba otra vez.'
};

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.person) redirect(303, '/');
	return { message: MESSAGES[url.searchParams.get('error') ?? ''] ?? '' };
};

export const actions: Actions = {
	default: async ({ cookies, url }) => {
		const attempt = newAttempt();
		cookies.set(ATTEMPT, JSON.stringify(attempt), { ...cookieOptions(url), maxAge: 600 });
		const google = await authUrl(env.GOOGLE_CLIENT_ID, `${url.origin}/auth/google`, attempt);
		redirect(303, google, { external: ['https://accounts.google.com'] });
	}
};
