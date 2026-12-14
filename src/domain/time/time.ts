/** Instants (ms) and how they read in Peru, which has a fixed offset of UTC-5. */
export type Instant = number;

export const MS_PER_MINUTE = 60_000;
export const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;
const OFFSET = -5 * 60 * MS_PER_MINUTE;

const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const pad = (n: number) => String(n).padStart(2, '0');
const local = (at: Instant) => new Date(at + OFFSET);

/** "13:34" */
export const timeOf = (at: Instant) =>
  `${pad(local(at).getUTCHours())}:${pad(local(at).getUTCMinutes())}`;

/** "01/12/2026" */
export const dateOf = (at: Instant) =>
  `${pad(local(at).getUTCDate())}/${pad(local(at).getUTCMonth() + 1)}/${String(local(at).getUTCFullYear())}`;

/** "martes" */
export const weekdayOf = (at: Instant) => WEEKDAYS[local(at).getUTCDay()] ?? '';

/** The instant the local day of `at` starts. */
export const startOfDay = (at: Instant): Instant =>
  Math.floor((at + OFFSET) / MS_PER_DAY) * MS_PER_DAY - OFFSET;

/** The instant of "HH:MM" on the local day of `at`. */
export function atTime(at: Instant, time: string): Instant {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return startOfDay(at) + (h * 60 + m) * MS_PER_MINUTE;
}

/** "2026-12-01", as the API writes dates. */
export const isoDateOf = (at: Instant) => {
  const d = local(at);
  return `${String(d.getUTCFullYear())}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
};

/** "2026-12-31" → "31/12/2026" */
export const fromIsoDate = (date: string) => date.split('-').reverse().join('/');
