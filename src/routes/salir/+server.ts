import { env } from 'cloudflare:workers';
import { redirect } from '@sveltejs/kit';
import { SESSION, cookieOptions } from '#lib/server/cookies.ts';
import { deleteSession } from '#lib/server/db.ts';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ cookies, url }) => {
	const token = cookies.get(SESSION);
	if (token) await deleteSession(env.DB, token);
	cookies.delete(SESSION, cookieOptions(url));
	redirect(303, '/entrar');
};
