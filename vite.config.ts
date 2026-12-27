import { copyFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { getWorkerBundleDir } from '@cloudflare/build-output-utils';
import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

const cloudflare = adapter();
/** El adaptador, con la entrada de scripts/worker.js para las tareas programadas. */
const withSchedule: typeof cloudflare = {
	...cloudflare,
	async adapt(builder) {
		await cloudflare.adapt(builder);
		const dir = getWorkerBundleDir(import.meta.dirname);
		renameSync(join(dir, 'index.js'), join(dir, 'sveltekit.js'));
		copyFileSync('scripts/worker.js', join(dir, 'index.js'));
	}
};

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},
			csp: {
				directives: {
					'default-src': ['self'],
					'img-src': ['self', 'data:'],
					'font-src': ['self', 'data:'],
					'style-src': ['self', 'unsafe-inline'],
					'object-src': ['none'],
					'base-uri': ['self'],
					'frame-ancestors': ['none']
				}
			},
			adapter: withSchedule
		})
	],
	test: { include: ['tests/**/*.test.ts'] }
});
