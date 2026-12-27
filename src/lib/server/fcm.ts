// Envío de avisos con Firebase Cloud Messaging (API HTTP v1). Firebase los reparte a Android y a APNs.
import { base64url } from './google.ts';

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';

export type Notice = { title: string; body: string; url: string };
type Account = { project_id: string; client_email: string; private_key: string };

/** Nulo si no hay cuenta de servicio configurada. */
export function readAccount(json: string | undefined): Account | null {
	const account = JSON.parse(json || '{}');
	return account.project_id && account.client_email && account.private_key ? account : null;
}

const encode = (value: object) => base64url(new TextEncoder().encode(JSON.stringify(value)));

async function accessToken(account: Account, fetcher: typeof fetch) {
	const pem = account.private_key.replace(/-----[^-]+-----|\s/g, '');
	const key = await crypto.subtle.importKey(
		'pkcs8',
		Uint8Array.from(atob(pem), (c) => c.charCodeAt(0)),
		{ name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
		false,
		['sign']
	);
	const iat = Math.floor(Date.now() / 1000);
	const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
		iss: account.client_email, scope: SCOPE, aud: TOKEN_URL, iat, exp: iat + 3600
	})}`;
	const signature = await crypto.subtle.sign(key.algorithm, key, new TextEncoder().encode(unsigned));
	const response = await fetcher(TOKEN_URL, {
		method: 'POST',
		body: new URLSearchParams({
			grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
			assertion: `${unsigned}.${base64url(new Uint8Array(signature))}`
		})
	});
	if (!response.ok) throw new Error(`Google respondió ${response.status} al pedir acceso a Firebase`);
	return ((await response.json()) as { access_token: string }).access_token;
}

/** Envía el aviso a cada móvil. Devuelve cuántos ha aceptado Firebase y cuáles ya no existen. */
export async function push(account: Account, fids: string[], notice: Notice, fetcher: typeof fetch = fetch) {
	const token = await accessToken(account, fetcher);
	const gone: string[] = [];
	let sent = 0;
	for (const fid of fids) {
		const response = await fetcher(
			`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`,
			{
				method: 'POST',
				headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
				body: JSON.stringify({
					message: {
						fid,
						notification: { title: notice.title, body: notice.body },
						data: { url: notice.url },
						apns: { payload: { aps: { sound: 'default' } } }
					}
				})
			}
		);
		if (response.ok) {
			sent++;
			continue;
		}
		const detail = await response.text();
		if (response.status === 404 && detail.includes('UNREGISTERED')) gone.push(fid);
		else console.error(`Firebase respondió ${response.status}:`, detail);
	}
	return { sent, gone };
}
