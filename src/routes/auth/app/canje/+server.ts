import { env } from 'cloudflare:workers';
import { redirect } from '@sveltejs/kit';
import { APP_VERIFIER, SESSION, cookieOptions } from '#lib/server/cookies.ts';
import { createSession, redeemAppLogin } from '#lib/server/db.ts';
import { challengeOf } from '#lib/server/google.ts';
import type { RequestHandler } from './$types';

/** Última parada: la app cambia el código del navegador por su propia sesión. */
export const GET: RequestHandler = async ({ url, cookies }) => {
	const verifier = cookies.get(APP_VERIFIER);
	const code = url.searchParams.get('codigo');
	const person =
		verifier && code
			? await redeemAppLogin(env.DB, code, await challengeOf(verifier))
			: undefined;
	if (!person) redirect(303, '/entrar?error=app');
	cookies.delete(APP_VERIFIER, cookieOptions(url));
	const { token, maxAge } = await createSession(env.DB, person);
	cookies.set(SESSION, token, { ...cookieOptions(url), maxAge });
	redirect(303, '/');
};
