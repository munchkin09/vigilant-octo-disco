import { env } from 'cloudflare:workers';
import { redirect } from '@sveltejs/kit';
import { APP_VERIFIER, ATTEMPT, cookieOptions } from '#lib/server/cookies.ts';
import { authUrl, challengeOf, newAttempt, randomToken } from '#lib/server/google.ts';
import type { Actions, PageServerLoad } from './$types';

const MESSAGES: Record<string, string> = {
	lista: 'Esa cuenta no está en la lista. Pide al admin que te añada.',
	app: 'El acceso ha caducado o no empezó en esta app. Prueba otra vez.',
	google: 'No se ha podido completar el acceso con Google. Prueba otra vez.'
};

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.person) redirect(303, '/');
	return { message: MESSAGES[url.searchParams.get('error') ?? ''] ?? '' };
};

export const actions: Actions = {
	google: async ({ cookies, url }) => {
		const attempt = newAttempt();
		cookies.set(ATTEMPT, JSON.stringify(attempt), { ...cookieOptions(url), maxAge: 600 });
		const google = await authUrl(env.GOOGLE_CLIENT_ID, `${url.origin}/auth/google`, attempt);
		redirect(303, google, { external: ['https://accounts.google.com'] });
	},
	// Google no admite su acceso dentro de una app con vista web. La app abre el navegador del
	// sistema con este reto y luego canjea el código con el verificador que se queda en su cookie.
	app: async ({ cookies, url }) => {
		const verifier = randomToken();
		cookies.set(APP_VERIFIER, verifier, { ...cookieOptions(url), maxAge: 600 });
		return { challenge: await challengeOf(verifier) };
	}
};
