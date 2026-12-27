// Uso: PLAY_SERVICE_ACCOUNT='{…}' node scripts/subir-play.mjs app-release.aab
// Sube el .aab a la prueba interna de Google Play.
import { createSign } from 'node:crypto';
import { readFileSync } from 'node:fs';

const PACKAGE = 'dev.munchkin09.planificador';
const file = process.argv[2];
const account = JSON.parse(process.env.PLAY_SERVICE_ACCOUNT ?? '{}');
if (!file || !account.private_key) throw new Error('Falta el .aab o PLAY_SERVICE_ACCOUNT');

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
const iat = Math.floor(Date.now() / 1000);
const unsigned = `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode({
	iss: account.client_email,
	scope: 'https://www.googleapis.com/auth/androidpublisher',
	aud: 'https://oauth2.googleapis.com/token',
	iat,
	exp: iat + 3600
})}`;
const signature = createSign('RSA-SHA256').update(unsigned).sign(account.private_key, 'base64url');

async function call(url, init) {
	const response = await fetch(url, init);
	const body = await response.text();
	if (!response.ok) throw new Error(`Google Play respondió ${response.status}: ${body}`);
	return JSON.parse(body);
}

const { access_token } = await call('https://oauth2.googleapis.com/token', {
	method: 'POST',
	body: new URLSearchParams({
		grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
		assertion: `${unsigned}.${signature}`
	})
});
const api = `androidpublisher/v3/applications/${PACKAGE}/edits`;
const google = (path, init = {}, type = 'application/json') =>
	call(`https://androidpublisher.googleapis.com/${path}`, {
		method: 'POST',
		...init,
		headers: { authorization: `Bearer ${access_token}`, 'content-type': type }
	});

async function publish(status) {
	const { id } = await google(api);
	const { versionCode } = await google(
		`upload/${api}/${id}/bundles?uploadType=media`,
		{ body: readFileSync(file) },
		'application/octet-stream'
	);
	await google(`${api}/${id}/tracks/internal`, {
		method: 'PUT',
		body: JSON.stringify({ releases: [{ status, versionCodes: [String(versionCode)] }] })
	});
	await google(`${api}/${id}:commit`);
	console.log(`Versión ${versionCode} en la prueba interna (${status}).`);
}

try {
	await publish('completed');
} catch (e) {
	// Hasta completar la ficha de la app, Google Play solo admite borradores.
	if (!/draft/i.test(String(e))) throw e;
	await publish('draft');
	console.log('Google Play la ha dejado en borrador: lánzala desde Play Console.');
}
