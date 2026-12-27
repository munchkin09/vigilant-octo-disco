import { addDays, monday, todayInMadrid, weekdayIndex } from '#lib/week.ts';
import { deleteDevice, devicesToConfirm, devicesWithoutPlan } from './db.ts';
import { push, readAccount, type Notice } from './fcm.ts';

const SUNDAY = 6;
const PLAN_HOUR = 19;
const CONFIRM_HOUR = 21;

const hourInMadrid = (now: Date) =>
	Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', hourCycle: 'h23' }).format(now));

/** Qué recordatorio toca a esta hora de Madrid y a qué móviles. */
export async function dueReminder(db: D1Database, now: Date) {
	const today = todayInMadrid(now);
	const hour = hourInMadrid(now);
	if (hour === PLAN_HOUR && weekdayIndex(today) === SUNDAY) {
		const next = addDays(monday(today), 7);
		const notice: Notice = {
			title: 'Planifica la semana que entra',
			body: 'Todavía no has previsto ningún día. ¿Cuáles te apuntas?',
			url: `/?semana=${next}`
		};
		return { fids: await devicesWithoutPlan(db, next), notice };
	}
	if (hour === CONFIRM_HOUR) {
		const notice: Notice = {
			title: '¿Lo has hecho hoy?',
			body: 'Lo tenías previsto. Entra y confírmalo.',
			url: '/'
		};
		return { fids: await devicesToConfirm(db, today), notice };
	}
	return null;
}

/** Envía y olvida los móviles que ya no tienen la app. Devuelve cuántos avisos han salido. */
export async function sendTo(
	db: D1Database,
	serviceAccount: string | undefined,
	fids: string[],
	notice: Notice,
	fetcher: typeof fetch = fetch
) {
	if (!fids.length) return 0;
	const account = readAccount(serviceAccount);
	if (!account) {
		console.warn('Avisos sin enviar: falta FIREBASE_SERVICE_ACCOUNT');
		return 0;
	}
	const { sent, gone } = await push(account, fids, notice, fetcher);
	for (const fid of gone) await deleteDevice(db, fid);
	return sent;
}

export async function sendReminders(db: D1Database, serviceAccount: string | undefined, now: Date) {
	const due = await dueReminder(db, now);
	return due ? sendTo(db, serviceAccount, due.fids, due.notice) : 0;
}
