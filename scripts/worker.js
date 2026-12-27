// Entrada del Worker. El adaptador de SvelteKit solo genera fetch(); aquí se añade scheduled().
// vite.config.ts copia este archivo junto a la salida del adaptador, que pasa a llamarse sveltekit.js.
import app from './sveltekit.js';

export default {
	...app,
	async scheduled(controller, env, ctx) {
		globalThis.__tareas ??= crypto.randomUUID();
		const response = await app.fetch(
			new Request('https://interno/tareas/avisos', {
				method: 'POST',
				headers: {
					'content-type': 'application/json', // Sin él, SvelteKit lo trata como un formulario ajeno.
					'x-tareas': globalThis.__tareas,
					'x-hora': String(controller.scheduledTime)
				}
			}),
			env,
			ctx
		);
		if (!response.ok) throw new Error(`Los avisos han fallado con estado ${response.status}`);
	}
};
