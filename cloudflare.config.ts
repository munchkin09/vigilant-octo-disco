import { bindings, defineConfig } from 'cf/config';

// Modos: `production` es PRO, `dev` es DEV y `development` es el ordenador de cada uno.
// Los ids de las bases reales los pone el despliegue; el local es inventado.
const LOCAL_ID = '00000000-0000-4000-8000-000000000001';

export default defineConfig((ctx) => {
	const name = ctx.mode === 'production' ? 'planificador' : 'planificador-dev';
	return {
		worker: {
			name,
			compatibilityDate: '2026-12-01',
			workersDev: true,
			previewUrls: false,
			observability: { enabled: true },
			env: {
				DB: bindings.d1({ name, id: ctx.mode === 'development' ? LOCAL_ID : process.env.D1_DATABASE_ID }),
				GOOGLE_CLIENT_ID: bindings.secret(),
				GOOGLE_CLIENT_SECRET: bindings.secret(),
				ADMIN_EMAIL: bindings.secret()
			}
		}
	};
});
