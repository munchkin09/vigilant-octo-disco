// Lo que solo existe dentro de la app de iOS o Android. En el navegador no se llama a nada de esto.
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { registerPlugin } from '@capacitor/core';
import type { FirebaseMessagingPlugin } from '@capacitor-firebase/messaging';

// Se registra aquí porque importar el paquete arrastraría el SDK web de Firebase, que no se usa.
const Messaging = registerPlugin<FirebaseMessagingPlugin>('FirebaseMessaging');

export const openLogin = (challenge: string) =>
	Browser.open({ url: `${location.origin}/auth/app?reto=${challenge}` });

/** El navegador vuelve con esquema://entrar?codigo=… y la app lo canjea por su sesión. */
function finishLogin(url: string) {
	const code = new URL(url).searchParams.get('codigo');
	// Android recuerda la dirección de arranque: sin esto se canjearía otra vez en cada carga.
	if (!code || sessionStorage.getItem('codigo') === code) return;
	sessionStorage.setItem('codigo', code);
	Browser.close().catch(() => {}); // En Android no existe: la pestaña queda detrás.
	location.assign(`/auth/app/canje?codigo=${encodeURIComponent(code)}`);
}

export async function startApp(loggedIn: boolean, open: (path: string) => unknown) {
	if (!loggedIn) {
		await App.addListener('appUrlOpen', ({ url }) => finishLogin(url));
		const launch = await App.getLaunchUrl();
		if (launch?.url) finishLogin(launch.url);
		return;
	}
	await Messaging.addListener('registered', ({ installationId }) => {
		fetch('/dispositivo', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ fid: installationId })
		}).catch((e) => console.error('No se ha guardado el móvil:', e));
	});
	await Messaging.addListener('notificationActionPerformed', ({ notification }) => {
		const path = (notification.data as { url?: unknown } | undefined)?.url;
		if (typeof path === 'string' && /^\/(?!\/)/.test(path)) open(path);
	});
	if ((await notificationState()) === 'granted') await Messaging.register();
}

export const notificationState = async () => (await Messaging.checkPermissions()).receive;

export async function enableNotifications() {
	const { receive } = await Messaging.requestPermissions();
	if (receive === 'granted') await Messaging.register();
	return receive;
}
