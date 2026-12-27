// Login con Google (OpenID Connect, flujo de código con PKCE).
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';

export const base64url = (bytes: Uint8Array) =>
	btoa(String.fromCharCode(...bytes))
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=+$/, '');
export const randomToken = () => base64url(crypto.getRandomValues(new Uint8Array(32)));

/** `app` es el reto de la app móvil cuando el acceso empieza en ella. */
export type Attempt = { state: string; nonce: string; verifier: string; app?: string };
/** Reto PKCE (S256) de un verificador. */
export const challengeOf = async (verifier: string) =>
	base64url(
		new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)))
	);
export const newAttempt = (): Attempt => ({
	state: randomToken(),
	nonce: randomToken(),
	verifier: randomToken()
});

export async function authUrl(clientId: string, redirectUri: string, attempt: Attempt) {
	const url = new URL(AUTH_URL);
	url.search = new URLSearchParams({
		client_id: clientId,
		redirect_uri: redirectUri,
		response_type: 'code',
		scope: 'openid email profile',
		state: attempt.state,
		nonce: attempt.nonce,
		code_challenge: await challengeOf(attempt.verifier),
		code_challenge_method: 'S256',
		prompt: 'select_account'
	}).toString();
	return url.toString();
}

/**
 * Comprueba el contenido del ID token. No se verifica la firma porque el token llega
 * directamente de Google por TLS (OpenID Connect Core, 3.1.3.7, punto 6).
 */
export function readIdToken(idToken: string, clientId: string, nonce: string, now = Date.now()) {
	const payload = (idToken.split('.')[1] ?? '').replace(/-/g, '+').replace(/_/g, '/');
	const claims = JSON.parse(
		new TextDecoder().decode(Uint8Array.from(atob(payload), (c) => c.charCodeAt(0)))
	);
	const issuers = ['https://accounts.google.com', 'accounts.google.com'];
	if (
		!issuers.includes(claims.iss) ||
		claims.aud !== clientId ||
		claims.nonce !== nonce ||
		!(claims.exp * 1000 > now) ||
		claims.email_verified !== true ||
		typeof claims.email !== 'string'
	)
		throw new Error('ID token no válido');
	return { email: claims.email as string, name: String(claims.given_name ?? claims.name ?? '') };
}

export async function exchangeCode(
	client: { id: string; secret: string },
	redirectUri: string,
	code: string,
	attempt: Attempt,
	fetcher: typeof fetch = fetch
) {
	const response = await fetcher(TOKEN_URL, {
		method: 'POST',
		body: new URLSearchParams({
			client_id: client.id,
			client_secret: client.secret,
			redirect_uri: redirectUri,
			grant_type: 'authorization_code',
			code,
			code_verifier: attempt.verifier
		})
	});
	if (!response.ok) throw new Error(`Google respondió ${response.status} al canjear el código`);
	const { id_token } = (await response.json()) as { id_token: string };
	return readIdToken(id_token, client.id, attempt.nonce);
}
