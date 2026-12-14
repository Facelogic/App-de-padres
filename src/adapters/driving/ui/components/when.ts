import { MS_PER_DAY, dateOf, startOfDay, timeOf, type Instant } from '@/domain/time/time';

/** "Hoy, 08:10", "Ayer, 16:20" or "25/11". */
export function whenOf(at: Instant, now: Instant) {
  const days = Math.round((startOfDay(now) - startOfDay(at)) / MS_PER_DAY);
  if (days === 0) return `Hoy, ${timeOf(at)}`;
  if (days === 1) return `Ayer, ${timeOf(at)}`;
  return dateOf(at).slice(0, 5);
}
