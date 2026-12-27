import { env } from 'cloudflare:workers';
import { redirect } from '@sveltejs/kit';
import { ATTEMPT, SESSION, cookieOptions } from '#lib/server/cookies.ts';
import { createAppLogin, createSession, findAllowed } from '#lib/server/db.ts';
import { exchangeCode, type Attempt } from '#lib/server/google.ts';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ url, cookies }) => {
	const saved = cookies.get(ATTEMPT);
	cookies.delete(ATTEMPT, cookieOptions(url));
	const code = url.searchParams.get('code');

	let account;
	let attempt: Attempt;
	try {
		attempt = JSON.parse(saved ?? 'null');
		if (!code || !attempt?.state || attempt.state !== url.searchParams.get('state'))
			throw new Error('la respuesta no corresponde a un acceso iniciado aquí');
		account = await exchangeCode(
			{ id: env.GOOGLE_CLIENT_ID, secret: env.GOOGLE_CLIENT_SECRET },
			`${url.origin}/auth/google`,
			code,
			attempt
		);
	} catch (e) {
		console.error('Acceso con Google fallido:', e instanceof Error ? e.message : e);
		redirect(303, '/entrar?error=google');
	}

	const person = await findAllowed(env.DB, account.email, account.name, env.ADMIN_EMAIL);
	if (!person) redirect(303, '/entrar?error=lista');
	if (attempt.app) {
		const login = await createAppLogin(env.DB, person.id, attempt.app);
		redirect(303, `/entrar/app?codigo=${login}`);
	}
	const { token, maxAge } = await createSession(env.DB, person.id);
	cookies.set(SESSION, token, { ...cookieOptions(url), maxAge });
	redirect(303, '/');
};
