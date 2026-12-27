export const SESSION = 'sesion';
export const ATTEMPT = 'intento';
export const APP_VERIFIER = 'verificador_app';
export const cookieOptions = (url: URL) => ({
	path: '/',
	httpOnly: true,
	sameSite: 'lax' as const,
	secure: url.protocol === 'https:'
});
