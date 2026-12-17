import { describe, expect, it } from 'vitest';
import { activeCodes, isValidFor, mergePeople, type PickupPerson } from '@/domain/family/people';

const person = (id: string, change: Partial<PickupPerson> = {}): PickupPerson => ({
  id,
  type: 'AUTHORIZED',
  name: id,
  relationship: 'Tío',
  isMe: false,
  document: '41234567',
  email: null,
  validUntil: null,
  expired: false,
  hasAccount: false,
  hasFace: null,
  studentIds: ['a'],
  ...change,
});

describe('people', () => {
  it('joins a person of two students, me first, then tutors, then by name', () => {
    const merged = mergePeople([
      [
        person('Zoe'),
        person('Ana', { type: 'TUTOR' }),
        person('Yo', { type: 'TUTOR', isMe: true }),
      ],
      [person('Zoe', { studentIds: ['b'], hasFace: true }), person('Beto')],
    ]);
    expect(merged.map((p) => p.id)).toEqual(['Yo', 'Ana', 'Beto', 'Zoe']);
    expect(merged.at(-1)).toMatchObject({ studentIds: ['a', 'b'], hasFace: true });
  });
  it('checks the document by the length of its type', () => {
    expect(isValidFor({ id: 'dni', name: 'DNI', length: 8 }, '4123456')).toBe(false);
    expect(isValidFor({ id: 'dni', name: 'DNI', length: 8 }, '41234567')).toBe(true);
    expect(isValidFor({ id: 'p', name: 'Pasaporte', length: null }, 'AB12345')).toBe(true);
    expect(isValidFor(undefined, '41234567')).toBe(false);
  });
  it('keeps only the codes that have not expired, newest first', () => {
    const code = (id: string, createdAt: number, expiresAt: number) => ({
      id,
      studentId: 'a',
      code: 'X',
      recipientName: '',
      documentType: 'DNI',
      recipientDocument: '',
      createdAt,
      expiresAt,
      requestedBy: null,
      canRevoke: true,
    });
    expect(
      activeCodes([code('old', 1, 5), code('a', 2, 20), code('b', 3, 20)], 10).map((c) => c.id),
    ).toEqual(['b', 'a']);
  });
});
