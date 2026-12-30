/** How an exit reads, also when the student left alone: the API then sends "Salió solo" as the person. */
import { describe, expect, it } from 'vitest';
import type { StudentLinkDto, StudentStatusDto } from '@/adapters/driven/http/guardian-portal-dto';
import { toChild, toStudentDay } from '@/adapters/driven/http/guardian-portal-mappers';
import { exitText, leftAlone, photoLabel } from '@/adapters/driving/ui/screens/today/pickup-text';
import { isInSchool, type Pickup } from '@/domain/family/family';

const pickup = {
  at: Date.parse('2026-12-30T18:34:00Z'),
  by: 'Ana Rojas',
  method: 'FACE',
} as Pickup;

describe('the exit in words', () => {
  it('names who picked the student up, or nobody', () => {
    expect(exitText(pickup)).toBe('salió a las 13:34 con Ana Rojas');
    const alone: Pickup = { ...pickup, by: 'Salió solo', method: 'ALONE' };
    expect(exitText(alone)).toBe('salió a las 13:34 sin acompañante');
    expect(photoLabel(alone, 'Lucas')).toBe('Foto de la salida de Lucas');
  });

  it('knows the student left alone even without the detail', () => {
    const child = toChild({
      studentId: 's',
      firstName: 'Lucas',
      lastName: 'Rojas',
      relationship: 'padre',
    } as StudentLinkDto);
    const status = (pickedUpBy: string) =>
      ({
        status: 'PICKED_UP',
        student: { id: 's' },
        pickupPersons: [],
        pickup: { pickupId: 'p', pickedUpBy, occurredAt: '2026-12-30T18:34:00Z' },
      }) as unknown as StudentStatusDto;
    const methodOf = (by: string) => toStudentDay(status(by), child, 'g', null).pickup?.method;
    expect(methodOf('Salió solo')).toBe('ALONE');
    expect(methodOf('Ana Rojas')).toBeNull();
    expect(leftAlone({ method: null })).toBe(false);
  });

  it('says the student is inside only with an entry today', () => {
    expect(isInSchool('PENDING_PICKUP')).toBe(true);
    expect(isInSchool('OUT_OF_SCHEDULE')).toBe(false);
  });
});
