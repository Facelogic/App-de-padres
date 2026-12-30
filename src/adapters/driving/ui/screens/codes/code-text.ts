import type { CodeValidity } from '@/domain/family/family';
import type { PickupCode } from '@/domain/family/people';
import { startOfDay, timeOf, type Instant } from '@/domain/time/time';

/** "hasta las 18:00", or "hasta mañana a las 02:00" for a code made at night. */
export function validity(code: PickupCode, now: Instant) {
  const sameDay = startOfDay(code.expiresAt) === startOfDay(now);
  return `hasta ${sameDay ? '' : 'mañana '}${sameDay ? 'las' : 'a las'} ${timeOf(code.expiresAt)}`;
}

/** How long a code made now would last, before making it. */
export const VALIDITY_RULE: Readonly<Record<CodeValidity, string>> = {
  UNTIL_18H: 'Vale una sola vez, hasta las 18:00 del día en que lo generas.',
  FOUR_HOURS: 'Vale una sola vez, durante 4 horas desde que lo generas.',
};
