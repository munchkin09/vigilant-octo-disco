// La app nativa carga la web desplegada: así comparte sesión, datos y versión con ella.
// APP_URL la pone quien compila (ver docs/movil.md); en el código no hay ninguna dirección real.
const url = process.env.APP_URL;
if (!url?.startsWith('https://')) throw new Error('Falta APP_URL, la dirección https de la web');

/** @type {import('@capacitor/cli').CapacitorConfig} */
export default {
	appId: 'dev.munchkin09.planificador',
	appName: 'Planificador',
	webDir: 'movil/www',
	appendUserAgent: 'PlanificadorApp', // Igual que en src/lib/app-id.ts
	backgroundColor: '#8fd3d8',
	server: { url, errorPath: 'index.html' },
	ios: { contentInset: 'never' }
};
