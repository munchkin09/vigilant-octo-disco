import { generateKeyPairSync } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, test } from 'vitest';
import {
	UserError, addPerson, createAppLogin, createSession, deleteSession, findAllowed, history, listPeople,
	markDay, personDevices, redeemAppLogin, repeatPreviousWeek, saveDevice, saveNote, sessionPerson,
	updatePerson, weekEntries
} from '../src/lib/server/db.ts';
import { authUrl, exchangeCode, newAttempt, readIdToken } from '../src/lib/server/google.ts';
import { dueReminder, sendTo } from '../src/lib/server/reminders.ts';
import { addDays, isDay, monday, todayInMadrid, weekTitle } from '../src/lib/week.ts';

/** Lo justo de la interfaz de D1 sobre el SQLite de Node, con las migraciones reales. */
function fakeD1() {
	const sqlite = new DatabaseSync(':memory:');
	for (const file of readdirSync('migrations').sort())
		sqlite.exec(readFileSync(`migrations/${file}`, 'utf8'));
	const prepare = (sql: string, args: (string | number)[] = []) => ({
		bind: (...a: (string | number)[]) => prepare(sql, a),
		run: async () => sqlite.prepare(sql).run(...args),
		first: async () => sqlite.prepare(sql).get(...args) ?? null,
		all: async () => ({ results: sqlite.prepare(sql).all(...args) })
	});
	const batch = async (steps: { run(): Promise<unknown> }[]) => {
		sqlite.exec('BEGIN');
		try {
			for (const s of steps) await s.run();
			sqlite.exec('COMMIT');
		} catch (e) {
			sqlite.exec('ROLLBACK');
			throw e;
		}
	};
	return { prepare, batch } as unknown as D1Database;
}

const ADMIN = 'admin@example.com';
const TODAY = '2026-12-23'; // miércoles
let db: D1Database;
beforeEach(async () => {
	db = fakeD1();
	await findAllowed(db, ADMIN, 'Admin', ADMIN);
	await addPerson(db, 'Ana', 'Ana@Example.com');
});

describe('semanas', () => {
	test('empiezan en lunes, también entre años y con cambio de hora', () => {
		expect(monday('2026-12-27')).toBe('2026-12-21');
		expect(monday('2027-01-01')).toBe('2026-12-28');
		expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
		expect(weekTitle('2026-12-28')).toBe('Semana del 28 de diciembre al 3 de enero');
	});
	test('hoy es el día de Madrid, no el de UTC', () => {
		expect(todayInMadrid(new Date('2026-12-23T23:30:00Z'))).toBe('2026-12-24');
	});
	test('rechaza fechas imposibles', () => {
		expect(['2026-02-30', '2026-2-3', '', null, 'x'].some(isDay)).toBe(false);
	});
});

describe('acceso', () => {
	test('solo entra quien está en la lista, sin distinguir mayúsculas', async () => {
		expect(await findAllowed(db, 'nadie@example.com', 'N', ADMIN)).toBeNull();
		expect((await findAllowed(db, 'ANA@example.com', 'x', ADMIN))?.name).toBe('Ana');
		expect(await findAllowed(db, 'nadie@example.com', 'N', '')).toBeNull();
		expect(await listPeople(db)).toHaveLength(2);
	});
	test('la baja cierra la sesión y conserva el histórico', async () => {
		const { token } = await createSession(db, 2);
		expect((await sessionPerson(db, token))?.id).toBe(2);
		await markDay(db, 2, '2026-12-15', true, TODAY);
		await updatePerson(db, 2, { name: 'Ana', email: 'ana@example.com', active: false }, ADMIN);
		expect(await sessionPerson(db, token)).toBeNull();
		expect(await findAllowed(db, 'ana@example.com', 'x', ADMIN)).toBeNull();
		expect(await history(db, '2026-12-21')).toEqual([
			{ week: '2026-12-14', person_id: 2, done: 1, planned: 0 }
		]);
	});
	test('el admin no puede dejarse fuera y no hay correos repetidos', async () => {
		const change = (over: object) =>
			updatePerson(db, 1, { name: 'A', email: ADMIN, active: true, ...over }, ADMIN);
		await expect(change({ active: false })).rejects.toThrow(UserError);
		await expect(change({ email: 'otro@example.com' })).rejects.toThrow(UserError);
		await expect(addPerson(db, 'B', 'ana@example.com')).rejects.toThrow('Ya hay alguien');
	});
});

describe('días', () => {
	test('el futuro se prevé y hoy o el pasado se confirma', async () => {
		await markDay(db, 2, '2026-12-24', true, TODAY);
		await markDay(db, 2, TODAY, true, TODAY);
		expect((await weekEntries(db, '2026-12-21')).map((e) => [e.day, e.planned, e.done])).toEqual([
			[TODAY, 0, 1],
			['2026-12-24', 1, 0]
		]);
		await markDay(db, 2, TODAY, false, TODAY);
		expect(await weekEntries(db, '2026-12-21')).toHaveLength(1);
	});
	test('desmarcar un día no borra su nota', async () => {
		await markDay(db, 2, TODAY, true, TODAY);
		await saveNote(db, 2, TODAY, 'lluvia');
		await markDay(db, 2, TODAY, false, TODAY);
		expect((await weekEntries(db, '2026-12-21'))[0]).toMatchObject({ done: 0, note: 'lluvia' });
	});
	test('la nota admite 500 caracteres y los saltos de línea cuentan uno', async () => {
		await saveNote(db, 2, TODAY, 'a'.repeat(249) + '\r\n' + 'b'.repeat(250));
		await expect(saveNote(db, 2, TODAY, 'a'.repeat(501))).rejects.toThrow(UserError);
	});
	test('repetir la semana anterior no toca los días pasados ni a otras personas', async () => {
		for (const d of ['2026-12-14', '2026-12-17', '2026-12-19']) await markDay(db, 2, d, true, TODAY);
		await markDay(db, 1, '2026-12-18', true, TODAY);
		await repeatPreviousWeek(db, 2, '2026-12-21', TODAY);
		expect((await weekEntries(db, '2026-12-21')).map((e) => [e.person_id, e.day, e.planned])).toEqual([
			[2, '2026-12-24', 1],
			[2, '2026-12-26', 1]
		]);
	});
});

describe('Google', () => {
	const claims = {
		iss: 'https://accounts.google.com', aud: 'cliente', nonce: 'n', email: 'ana@example.com',
		email_verified: true, given_name: 'Añá', exp: Date.now() / 1000 + 60
	};
	const jwt = (c: object) => `x.${Buffer.from(JSON.stringify(c)).toString('base64url')}.x`;
	test('acepta un token correcto y rechaza los que no son para esta app', () => {
		expect(readIdToken(jwt(claims), 'cliente', 'n')).toEqual({ email: 'ana@example.com', name: 'Añá' });
		const bad = [{ aud: 'otra' }, { nonce: 'otro' }, { iss: 'https://malo.example' }, { exp: 1 }, { exp: undefined }, { email_verified: false }];
		for (const over of bad) expect(() => readIdToken(jwt({ ...claims, ...over }), 'cliente', 'n')).toThrow();
	});
	test('envía el código con PKCE a la dirección de Google', async () => {
		const a = newAttempt();
		const url = new URL(await authUrl('cliente', 'https://app.example/auth/google', a));
		expect(url.searchParams.get('state')).toBe(a.state);
		expect(url.searchParams.get('code_challenge')).toHaveLength(43);
		const fetcher = (async (to: string, init: RequestInit) => {
			expect(to).toBe('https://oauth2.googleapis.com/token');
			expect((init.body as URLSearchParams).get('code_verifier')).toBe(a.verifier);
			return Response.json({ id_token: jwt({ ...claims, nonce: a.nonce }) });
		}) as unknown as typeof fetch;
		const got = await exchangeCode({ id: 'cliente', secret: 's' }, 'https://app.example/auth/google', 'c', a, fetcher);
		expect(got.email).toBe('ana@example.com');
	});
});

describe('app móvil', () => {
	test('el código de acceso solo sirve una vez y para la app que lo pidió', async () => {
		const code = await createAppLogin(db, 2, 'reto');
		expect(await redeemAppLogin(db, code, 'otro')).toBeUndefined();
		expect(await redeemAppLogin(db, code, 'reto')).toBe(2);
		expect(await redeemAppLogin(db, code, 'reto')).toBeUndefined();
	});
	test('el móvil deja de recibir avisos al salir o al dar de baja', async () => {
		const first = await createSession(db, 2);
		await saveDevice(db, first.token, 'movil');
		expect(await personDevices(db, 2)).toEqual(['movil']);
		await deleteSession(db, first.token);
		expect(await personDevices(db, 2)).toEqual([]);

		await saveDevice(db, (await createSession(db, 2)).token, 'movil');
		await updatePerson(db, 2, { name: 'Ana', email: 'ana@example.com', active: false }, ADMIN);
		expect(await personDevices(db, 2)).toEqual([]);
	});
	test('si otra persona entra en el mismo móvil, los avisos pasan a ser suyos', async () => {
		await saveDevice(db, (await createSession(db, 2)).token, 'movil');
		await saveDevice(db, (await createSession(db, 1)).token, 'movil');
		expect(await personDevices(db, 2)).toEqual([]);
		expect(await personDevices(db, 1)).toEqual(['movil']);
	});
});

describe('recordatorios', () => {
	beforeEach(async () => {
		await saveDevice(db, (await createSession(db, 1)).token, 'admin');
		await saveDevice(db, (await createSession(db, 2)).token, 'ana');
	});
	test('el domingo a las 19 avisa a quien no ha previsto nada, en invierno y en verano', async () => {
		await markDay(db, 1, '2026-12-30', true, '2026-12-27');
		const winter = await dueReminder(db, new Date('2026-12-27T18:00:00Z'));
		expect(winter).toMatchObject({ fids: ['ana'], notice: { url: '/?semana=2026-12-28' } });
		expect((await dueReminder(db, new Date('2026-07-05T17:00:00Z')))?.notice.url).toBe('/?semana=2026-07-06');
		expect(await dueReminder(db, new Date('2026-12-27T17:00:00Z'))).toBeNull();
		expect(await dueReminder(db, new Date('2026-12-26T18:00:00Z'))).toBeNull();
	});
	test('a las 21 avisa a quien lo tenía previsto y no lo ha confirmado', async () => {
		for (const id of [1, 2]) await markDay(db, id, TODAY, true, '2026-12-22');
		await markDay(db, 1, TODAY, true, TODAY);
		expect((await dueReminder(db, new Date(`${TODAY}T20:00:00Z`)))?.fids).toEqual(['ana']);
	});
	test('envía por Firebase y olvida los móviles sin la app', async () => {
		const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
		const account = JSON.stringify({
			project_id: 'proyecto', client_email: 'x@example.com',
			private_key: privateKey.export({ type: 'pkcs8', format: 'pem' })
		});
		const fetcher = (async (to: string, init: RequestInit) => {
			if (to.includes('oauth2')) return Response.json({ access_token: 't' });
			expect(to).toBe('https://fcm.googleapis.com/v1/projects/proyecto/messages:send');
			const { message } = JSON.parse(init.body as string);
			return message.fid === 'ana'
				? new Response('{"errorCode":"UNREGISTERED"}', { status: 404 })
				: Response.json({});
		}) as unknown as typeof fetch;
		const notice = { title: 't', body: 'b', url: '/' };
		expect(await sendTo(db, account, ['admin', 'ana'], notice, fetcher)).toBe(1);
		expect(await personDevices(db, 2)).toEqual([]);
		expect(await personDevices(db, 1)).toEqual(['admin']);
		expect(await sendTo(db, '{}', ['admin'], notice, fetcher)).toBe(0);
	});
});
