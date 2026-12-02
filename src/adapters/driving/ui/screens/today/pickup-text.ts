import type { Pickup, Student } from '@/domain/family/family';

export const collector = (p: Pickup) => (p.relationship ? `${p.by} (${p.relationship})` : p.by);

export const METHOD_SHORT = {
  FACE: 'rostro validado',
  CODE: 'con un código de un solo uso',
  DNI: 'el personal revisó su DNI',
} as const;

export const METHOD_LONG = {
  FACE: 'Rostro validado por la estación',
  CODE: 'Código de un solo uso y DNI',
  DNI: 'DNI revisado por el personal',
} as const;

export const pronoun = (s: Student) => (s.feminine ? 'La' : 'Lo');
