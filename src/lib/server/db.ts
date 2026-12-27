import { NOTE_MAX, addDays, isDay, monday } from '#lib/week.ts';
import { randomToken } from './google.ts';

export type Person = { id: number; email: string; name: string; active: number };
export type Entry = { person_id: number; day: string; planned: number; done: number; note: string };
/** Un error que se puede enseñar tal cual a quien usa la aplicación. */
export class UserError extends Error {}

const SESSION_DAYS = 90;
const now = () => Math.floor(Date.now() / 1000);

export const normalizeEmail = (email: string) => email.trim().toLowerCase();
export const sameEmail = (a: string, b: string) => normalizeEmail(a) === normalizeEmail(b);

async function hash(token: string) {
	const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
	return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, '0')).join('');
}

// Personas

export const listPeople = async (db: D1Database) =>
	(await db.prepare('SELECT id, email, name, active FROM people ORDER BY id').all<Person>()).results;

/** Quién puede entrar con este correo. El admin se da de alta solo la primera vez. */
export async function findAllowed(db: D1Database, email: string, name: string, admin: string) {
	if (admin && sameEmail(email, admin)) {
		await db
			.prepare('INSERT INTO people (email, name) VALUES (?, ?) ON CONFLICT (email) DO NOTHING')
			.bind(normalizeEmail(email), name.trim().slice(0, 40) || 'Admin')
			.run();
	}
	return db
		.prepare('SELECT id, email, name, active FROM people WHERE email = ? AND active = 1')
		.bind(normalizeEmail(email))
		.first<Person>();
}

function validPerson(name: string, email: string) {
	const clean = { name: name.trim(), email: normalizeEmail(email) };
	if (!clean.name || clean.name.length > 40)
		throw new UserError('El nombre debe tener entre 1 y 40 caracteres.');
	if (clean.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean.email))
		throw new UserError('Ese correo no parece válido.');
	return clean;
}

const uniqueEmail = (e: unknown) => {
	if (String(e).includes('UNIQUE')) return new UserError('Ya hay alguien con ese correo.');
	return e;
};

export async function addPerson(db: D1Database, name: string, email: string) {
	const p = validPerson(name, email);
	try {
		await db.prepare('INSERT INTO people (email, name) VALUES (?, ?)').bind(p.email, p.name).run();
	} catch (e) {
		throw uniqueEmail(e);
	}
}

/** Dar de baja conserva el histórico y cierra las sesiones. El admin no puede dejarse fuera. */
export async function updatePerson(
	db: D1Database,
	id: number,
	change: { name: string; email: string; active: boolean },
	admin: string
) {
	const p = validPerson(change.name, change.email);
	const current = await db.prepare('SELECT email FROM people WHERE id = ?').bind(id).first<Person>();
	if (!current) throw new UserError('Esa persona no existe.');
	const emailChanged = !sameEmail(current.email, p.email);
	if (sameEmail(current.email, admin) && (emailChanged || !change.active))
		throw new UserError('El admin no puede darse de baja ni cambiar su correo desde aquí.');
	const steps = [
		db
			.prepare('UPDATE people SET name = ?, email = ?, active = ? WHERE id = ?')
			.bind(p.name, p.email, change.active ? 1 : 0, id)
	];
	if (emailChanged || !change.active)
		steps.push(db.prepare('DELETE FROM sessions WHERE person_id = ?').bind(id));
	try {
		await db.batch(steps);
	} catch (e) {
		throw uniqueEmail(e);
	}
}

// Sesiones: en la base de datos solo queda el hash del token

export async function createSession(db: D1Database, personId: number) {
	const token = randomToken();
	const maxAge = SESSION_DAYS * 86_400;
	await db.batch([
		db.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now()),
		db
			.prepare('INSERT INTO sessions (token_hash, person_id, expires_at) VALUES (?, ?, ?)')
			.bind(await hash(token), personId, now() + maxAge)
	]);
	return { token, maxAge };
}

export const sessionPerson = async (db: D1Database, token: string) =>
	db
		.prepare(
			`SELECT p.id, p.email, p.name, p.active FROM sessions s JOIN people p ON p.id = s.person_id
			 WHERE s.token_hash = ? AND s.expires_at > ? AND p.active = 1`
		)
		.bind(await hash(token), now())
		.first<Person>();

export const deleteSession = async (db: D1Database, token: string) =>
	db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await hash(token)).run();

// Acceso desde la app

const APP_LOGIN_SECONDS = 120;

/** Código de un solo uso. Solo lo puede canjear la app que envió `challenge` al empezar. */
export async function createAppLogin(db: D1Database, personId: number, challenge: string) {
	const code = randomToken();
	await db.batch([
		db.prepare('DELETE FROM app_logins WHERE expires_at < ?').bind(now()),
		db
			.prepare('INSERT INTO app_logins (code_hash, person_id, challenge, expires_at) VALUES (?, ?, ?, ?)')
			.bind(await hash(code), personId, challenge, now() + APP_LOGIN_SECONDS)
	]);
	return code;
}

export const redeemAppLogin = async (db: D1Database, code: string, challenge: string) =>
	(
		await db
			.prepare(
				'DELETE FROM app_logins WHERE code_hash = ? AND challenge = ? AND expires_at >= ? RETURNING person_id'
			)
			.bind(await hash(code), challenge, now())
			.first<{ person_id: number }>()
	)?.person_id;

// Móviles

/** Un móvil recibe los avisos de quien ha entrado en él por última vez. */
export const saveDevice = async (db: D1Database, token: string, fid: string) =>
	db
		.prepare(
			`INSERT INTO devices (fid, session_hash) VALUES (?, ?)
			 ON CONFLICT (fid) DO UPDATE SET session_hash = excluded.session_hash`
		)
		.bind(fid, await hash(token))
		.run();

export const deleteDevice = (db: D1Database, fid: string) =>
	db.prepare('DELETE FROM devices WHERE fid = ?').bind(fid).run();

const ACTIVE_DEVICES = `SELECT d.fid FROM devices d
	JOIN sessions s ON s.token_hash = d.session_hash
	JOIN people p ON p.id = s.person_id
	WHERE p.active = 1 AND s.expires_at > ?`;
const fids = async (query: D1PreparedStatement) =>
	(await query.all<{ fid: string }>()).results.map((d) => d.fid);

export const personDevices = (db: D1Database, personId: number) =>
	fids(db.prepare(`${ACTIVE_DEVICES} AND p.id = ?`).bind(now(), personId));

/** Móviles de quienes no han previsto ningún día de la semana que empieza en `start`. */
export const devicesWithoutPlan = (db: D1Database, start: string) =>
	fids(
		db
			.prepare(
				`${ACTIVE_DEVICES} AND NOT EXISTS (
				 SELECT 1 FROM entries e WHERE e.person_id = p.id AND e.planned = 1 AND e.day BETWEEN ? AND ?)`
			)
			.bind(now(), start, addDays(start, 6))
	);

/** Móviles de quienes tenían previsto ese día y no lo han confirmado. */
export const devicesToConfirm = (db: D1Database, day: string) =>
	fids(
		db
			.prepare(
				`${ACTIVE_DEVICES} AND EXISTS (
				 SELECT 1 FROM entries e WHERE e.person_id = p.id AND e.planned = 1 AND e.done = 0 AND e.day = ?)`
			)
			.bind(now(), day)
	);

// Días

const PRUNE = "DELETE FROM entries WHERE person_id = ? AND planned = 0 AND done = 0 AND note = ''";

export const weekEntries = async (db: D1Database, start: string) =>
	(
		await db
			.prepare(
				'SELECT person_id, day, planned, done, note FROM entries WHERE day BETWEEN ? AND ? ORDER BY day, person_id'
			)
			.bind(start, addDays(start, 6))
			.all<Entry>()
	).results;

/** Los días futuros se prevén; hoy y los pasados se marcan como hechos. */
export async function markDay(
	db: D1Database,
	personId: number,
	day: unknown,
	on: boolean,
	today: string
) {
	if (!isDay(day)) throw new UserError('Ese día no es válido.');
	const column = day > today ? 'planned' : 'done';
	await db.batch([
		db
			.prepare(
				`INSERT INTO entries (person_id, day, ${column}) VALUES (?, ?, ?)
				 ON CONFLICT (person_id, day) DO UPDATE SET ${column} = excluded.${column}`
			)
			.bind(personId, day, on ? 1 : 0),
		db.prepare(PRUNE).bind(personId)
	]);
}

export async function saveNote(db: D1Database, personId: number, day: unknown, text: string) {
	if (!isDay(day)) throw new UserError('Ese día no es válido.');
	// Los formularios envían los saltos de línea como \r\n, que contarían doble.
	const note = text.replace(/\r\n/g, '\n').trim();
	if (note.length > NOTE_MAX) throw new UserError(`La nota no puede pasar de ${NOTE_MAX} caracteres.`);
	await db.batch([
		db
			.prepare(
				`INSERT INTO entries (person_id, day, note) VALUES (?, ?, ?)
				 ON CONFLICT (person_id, day) DO UPDATE SET note = excluded.note`
			)
			.bind(personId, day, note),
		db.prepare(PRUNE).bind(personId)
	]);
}

/** Prevé, de hoy en adelante, los mismos días que se previeron o hicieron la semana anterior. */
export async function repeatPreviousWeek(
	db: D1Database,
	personId: number,
	week: unknown,
	today: string
) {
	if (!isDay(week)) throw new UserError('Esa semana no es válida.');
	const start = monday(week);
	await db
		.prepare(
			`INSERT INTO entries (person_id, day, planned)
			 SELECT person_id, date(day, '+7 days'), 1 FROM entries
			 WHERE person_id = ? AND day BETWEEN ? AND ? AND (planned = 1 OR done = 1) AND date(day, '+7 days') >= ?
			 ON CONFLICT (person_id, day) DO UPDATE SET planned = 1`
		)
		.bind(personId, addDays(start, -7), addDays(start, -1), today)
		.run();
}

export type HistoryRow = { week: string; person_id: number; done: number; planned: number };

/** Días hechos y previstos por semana y persona, de la semana más reciente a la más antigua. */
export const history = async (db: D1Database, before: string) =>
	(
		await db
			.prepare(
				`SELECT date(day, '-' || ((strftime('%w', day) + 6) % 7) || ' days') AS week, person_id,
				 SUM(done) AS done, SUM(planned) AS planned
				 FROM entries WHERE day < ? GROUP BY week, person_id ORDER BY week DESC`
			)
			.bind(before)
			.all<HistoryRow>()
	).results;
