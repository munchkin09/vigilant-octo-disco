import { env } from 'cloudflare:workers';
import { error } from '@sveltejs/kit';
import { SESSION } from '#lib/server/cookies.ts';
import { saveDevice } from '#lib/server/db.ts';
import type { RequestHandler } from './$types';

/** La app guarda aquí el identificador de Firebase del móvil. La sesión ya está comprobada en hooks. */
export const POST: RequestHandler = async ({ request, cookies }) => {
	const { fid } = (await request.json().catch(() => ({}))) as { fid?: unknown };
	if (typeof fid !== 'string' || !/^[\w-]{10,64}$/.test(fid)) error(400, 'Identificador no válido');
	await saveDevice(env.DB, cookies.get(SESSION)!, fid);
	return new Response(null, { status: 204 });
};
