/** The answers of the parents' portal, as the backend sends them now (QA 2026-12-19). */
import { describe, expect, it } from 'vitest';
import {
  toDocumentType,
  toPickupPerson,
  toProfile,
} from '@/adapters/driven/http/guardian-portal-mappers';
import type { MeDto, StudentGuardianDto } from '@/adapters/driven/http/guardian-portal-dto';
import { codesClosed } from '@/domain/family/family';

const BASE = {
  type: 'TUTOR',
  name: 'Ana Rojas',
  document: '45678912',
  email: 'ana@example.com',
  phone: null,
  relationship: 'Mamá',
  canPickUp: true,
  validUntil: null,
  expired: false,
  hasAccount: true,
} satisfies Partial<StudentGuardianDto>;

describe('GET /guardian-portal/students/:id/guardians → a person', () => {
  it('takes the person from guardianId (backend 810c777) and knows it is me', () => {
    const person = toPickupPerson(
      { ...BASE, guardianId: 'g1', hasFaceEnrollment: true },
      's1',
      'g1',
      null,
    );
    expect(person).toMatchObject({ id: 'g1', isMe: true, hasFace: true, studentIds: ['s1'] });
  });

  it('still reads an older answer with id, and the face from the status', () => {
    const status = { pickupPersons: [{ guardianId: 'g2', hasFaceEnrollment: false }] } as never;
    const person = toPickupPerson({ ...BASE, id: 'g2' }, 's1', 'g1', status);
    expect(person).toMatchObject({ id: 'g2', isMe: false, hasFace: false });
  });

  it('shows the relationship with a capital, as the school may type it either way', () => {
    expect(
      toPickupPerson({ ...BASE, guardianId: 'g1', relationship: 'padre' }, 's1', 'g1', null)
        .relationship,
    ).toBe('Padre');
  });
});

describe('document types', () => {
  it('read the range of minSize and maxSize, or the old size', () => {
    expect(
      toDocumentType({ id: 'p', name: 'Pasaporte', minSize: 6, maxSize: 12, size: 12 }),
    ).toEqual({
      id: 'p',
      name: 'Pasaporte',
      minLength: 6,
      maxLength: 12,
    });
    expect(toDocumentType({ id: 'd', name: 'DNI', size: 8 })).toMatchObject({
      minLength: 8,
      maxLength: 8,
    });
    expect(toDocumentType({ id: 'x', name: 'Otro' })).toMatchObject({
      minLength: null,
      maxLength: null,
    });
  });
});

describe('how long the pickup codes last (school.codeValidity of GET /me)', () => {
  const validityOf = (codeValidity?: string) =>
    toProfile(
      { name: 'Ana Rojas', school: { id: 's', name: 'Colegio', codeValidity } } as MeDto,
      [],
    ).school.codeValidity;

  it('reads the two rules, and nothing it does not know', () => {
    expect(validityOf('UNTIL_18H')).toBe('UNTIL_18H');
    expect(validityOf('FOUR_HOURS')).toBe('FOUR_HOURS');
    expect(validityOf('OTHER')).toBeNull();
    expect(validityOf()).toBeNull();
  });

  it('closes at 18:00 in Lima only with codes until 18:00', () => {
    const before = Date.parse('2026-12-30T22:59:00Z');
    const after = Date.parse('2026-12-30T23:00:00Z');
    expect(codesClosed('UNTIL_18H', before)).toBe(false);
    expect(codesClosed('UNTIL_18H', after)).toBe(true);
    expect(codesClosed('FOUR_HOURS', after)).toBe(false);
    expect(codesClosed(null, after)).toBe(false);
  });
});
