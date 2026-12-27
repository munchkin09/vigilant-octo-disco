import { env } from 'cloudflare:workers';
import { error } from '@sveltejs/kit';
import { sendReminders } from '#lib/server/reminders.ts';
import type { RequestHandler } from './$types';

/** La llama scripts/worker.js desde scheduled(). La clave vive en memoria: desde fuera es inaccesible. */
export const POST: RequestHandler = async ({ request }) => {
	const key = (globalThis as { __tareas?: string }).__tareas;
	if (!key || request.headers.get('x-tareas') !== key) error(404, 'No existe');
	await sendReminders(env.DB, env.FIREBASE_SERVICE_ACCOUNT, new Date(Number(request.headers.get('x-hora'))));
	return new Response(null, { status: 204 });
};
