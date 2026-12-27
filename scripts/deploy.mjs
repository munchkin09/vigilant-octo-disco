// Uso: node scripts/deploy.mjs dev|production
// Crea la base de datos si falta, aplica las migraciones pendientes y despliega.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const mode = process.argv[2];
if (mode !== 'dev' && mode !== 'production') throw new Error('Indica el entorno: dev o production');
const name = mode === 'production' ? 'planificador' : 'planificador-dev';
const SECRETS = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'ADMIN_EMAIL'];
const missing = [...SECRETS, 'CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'].filter(
	(key) => !process.env[key]
);
if (missing.length) throw new Error(`Faltan estos secretos: ${missing.join(', ')}`);

const npx = (...args) =>
	execFileSync('npx', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
const cf = (...args) => npx('cf', ...args);
const rows = (text) => {
	const data = JSON.parse(text);
	return Array.isArray(data) ? data : [data.result ?? data].flat();
};

const find = () => rows(cf('d1', 'list', '--name', name)).find((db) => db.name === name);
let database = find();
if (!database) {
	cf('d1', 'create', '--name', name, '--primary-location-hint', 'weur');
	database = find();
}
if (!database?.uuid) throw new Error(`No encuentro la base de datos ${name}`);
process.env.D1_DATABASE_ID = database.uuid;

// Se compila antes de tocar la base de datos: si el código no compila, no se migra nada.
console.log(npx('vite', 'build', '--mode', mode));
console.log(cf('d1', 'migrations', 'apply', database.uuid));

const dir = mkdtempSync(join(tmpdir(), 'planificador-'));
try {
	const file = join(dir, 'secrets.json');
	const values = Object.fromEntries(SECRETS.map((key) => [key, process.env[key]]));
	// Opcional: sin ella todo funciona, pero no se envían avisos al móvil.
	values.FIREBASE_SERVICE_ACCOUNT = process.env.FIREBASE_SERVICE_ACCOUNT || '{}';
	writeFileSync(file, JSON.stringify(values), { mode: 0o600 });
	console.log(cf('deploy', '--prebuilt', '--secrets-file', file));
} finally {
	rmSync(dir, { recursive: true });
}
