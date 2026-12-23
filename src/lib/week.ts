// Los días son cadenas AAAA-MM-DD y se operan en UTC, para que el cambio de hora no mueva ninguno.
const DAY = 86_400_000;
const parse = (day: string) => Date.parse(day + 'T00:00:00Z');
const format = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const NOTE_MAX = 500;
export const DAY_NAMES = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

export const isDay = (s: unknown): s is string =>
	typeof s === 'string' &&
	/^20\d\d-\d\d-\d\d$/.test(s) &&
	!Number.isNaN(parse(s)) &&
	format(parse(s)) === s;

export const addDays = (day: string, n: number) => format(parse(day) + n * DAY);
export const weekdayIndex = (day: string) => (new Date(parse(day)).getUTCDay() + 6) % 7;
export const monday = (day: string) => addDays(day, -weekdayIndex(day));
export const weekDays = (day: string) => DAY_NAMES.map((_, i) => addDays(monday(day), i));

/** El día de hoy en Madrid, sea cual sea la zona horaria del servidor. */
export const todayInMadrid = (now = new Date()) =>
	new Intl.DateTimeFormat('en-CA', {
		timeZone: 'Europe/Madrid',
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).format(now);

export const dayNumber = (day: string) => Number(day.slice(8));

export function weekTitle(start: string) {
	const month = (d: string) =>
		new Date(parse(d)).toLocaleDateString('es-ES', { month: 'long', timeZone: 'UTC' });
	const end = addDays(start, 6);
	const from = month(start) === month(end) ? '' : ` de ${month(start)}`;
	return `Semana del ${dayNumber(start)}${from} al ${dayNumber(end)} de ${month(end)}`;
}
