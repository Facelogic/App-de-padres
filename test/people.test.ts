import { describe, expect, it } from 'vitest';
import {
  activeCodes,
  documentNounOf,
  isValidFor,
  lengthRuleOf,
  mergePeople,
  type PickupPerson,
} from '@/domain/family/people';
import {
  failureText,
  OFFLINE,
  SERVER_FAILED,
} from '@/adapters/driving/ui/screens/onboarding/entry-errors';
import { ApiError, OfflineError } from '@/application/shared/errors';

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
  it('keeps a person apart when their permission ended for only one student', () => {
    const merged = mergePeople([
      [person('Zoe', { validUntil: '2026-12-01', expired: true })],
      [person('Zoe', { studentIds: ['b'] })],
    ]);
    expect(merged.map((p) => [p.studentIds, p.expired])).toEqual([
      [['a'], true],
      [['b'], false],
    ]);
  });
  it('checks the document by the length of its type', () => {
    const dni = { id: 'dni', name: 'DNI', minLength: 8, maxLength: 8 };
    const passport = { id: 'p', name: 'Pasaporte', minLength: 6, maxLength: 12 };
    expect(isValidFor(dni, '4123456')).toBe(false);
    expect(isValidFor(dni, '41234567')).toBe(true);
    expect(isValidFor(passport, 'AB1234')).toBe(true);
    expect(isValidFor(passport, 'AB123')).toBe(false);
    expect(isValidFor(passport, 'AB1234567890X')).toBe(false);
    expect(isValidFor({ id: 'x', name: 'Otro', minLength: null, maxLength: null }, 'AB12345')).toBe(
      true,
    );
    expect(lengthRuleOf(dni)).toBe('8 caracteres');
    expect(lengthRuleOf(passport)).toBe('de 6 a 12 caracteres');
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

describe('words of the forms', () => {
  it('names the document type inside a sentence, keeping acronyms', () => {
    const type = (name: string) => ({ id: name, name, minLength: null, maxLength: null });
    expect(documentNounOf(type('Pasaporte'))).toBe('pasaporte');
    expect(documentNounOf(type('Carnet de Extranjería'))).toBe('carnet de Extranjería');
    expect(documentNounOf(type('DNI'))).toBe('DNI');
    expect(documentNounOf(type('CE'))).toBe('CE');
    expect(documentNounOf(undefined)).toBe('documento');
  });

  it('tells no internet from a server failure', () => {
    expect(failureText(new OfflineError())).toBe(OFFLINE);
    expect(failureText(new ApiError(500, 'Error interno'))).toBe(SERVER_FAILED);
    expect(failureText(new Error('x'))).toBe(SERVER_FAILED);
  });
});
