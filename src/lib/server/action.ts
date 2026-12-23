import { fail } from '@sveltejs/kit';
import { UserError } from './db.ts';

/** Ejecuta un cambio y convierte los errores de uso en un mensaje para el formulario. */
export async function attempt(change: () => Promise<unknown>) {
	try {
		await change();
	} catch (e) {
		if (e instanceof UserError) return fail(400, { message: e.message });
		throw e;
	}
}
