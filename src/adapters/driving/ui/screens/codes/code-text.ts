import type { PickupCode } from '@/domain/family/people';
import { startOfDay, timeOf, type Instant } from '@/domain/time/time';

/** "hasta las 18:00", or "hasta mañana a las 02:00" for a code made at night. */
export function validity(code: PickupCode, now: Instant) {
  const sameDay = startOfDay(code.expiresAt) === startOfDay(now);
  return `hasta ${sameDay ? '' : 'mañana '}${sameDay ? 'las' : 'a las'} ${timeOf(code.expiresAt)}`;
}
