/** The answers of the parents' portal, as the backend sends them now (QA 2026-12-19). */
import { describe, expect, it } from 'vitest';
import { toPickupPerson } from '@/adapters/driven/http/guardian-portal-mappers';
import type { StudentGuardianDto } from '@/adapters/driven/http/guardian-portal-dto';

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
    const person = toPickupPerson({ ...BASE, guardianId: 'g1', hasFaceEnrollment: true }, 's1', 'g1', null);
    expect(person).toMatchObject({ id: 'g1', isMe: true, hasFace: true, studentIds: ['s1'] });
  });

  it('still reads an older answer with id, and the face from the status', () => {
    const status = { pickupPersons: [{ guardianId: 'g2', hasFaceEnrollment: false }] } as never;
    const person = toPickupPerson({ ...BASE, id: 'g2' }, 's1', 'g1', status);
    expect(person).toMatchObject({ id: 'g2', isMe: false, hasFace: false });
  });

  it('shows the relationship with a capital, as the school may type it either way', () => {
    expect(toPickupPerson({ ...BASE, guardianId: 'g1', relationship: 'padre' }, 's1', 'g1', null).relationship).toBe('Padre');
  });
});
