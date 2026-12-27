import { env } from 'cloudflare:workers';
import { error, redirect } from '@sveltejs/kit';
import { ATTEMPT, cookieOptions } from '#lib/server/cookies.ts';
import { authUrl, newAttempt } from '#lib/server/google.ts';
import type { RequestHandler } from './$types';

/** Primera parada del acceso desde la app, ya en el navegador del sistema. */
export const GET: RequestHandler = async ({ url, cookies }) => {
	const app = url.searchParams.get('reto') ?? '';
	if (!/^[\w-]{43}$/.test(app)) error(400, 'Abre el acceso desde la app.');
	const attempt = { ...newAttempt(), app };
	cookies.set(ATTEMPT, JSON.stringify(attempt), { ...cookieOptions(url), maxAge: 600 });
	const google = await authUrl(env.GOOGLE_CLIENT_ID, `${url.origin}/auth/google`, attempt);
	redirect(303, google, { external: ['https://accounts.google.com'] });
};
