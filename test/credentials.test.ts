import { describe, expect, it } from 'vitest';
import {
  formatCode,
  isWellFormedCode,
  normalizeCode,
  passwordProblem,
} from '@/domain/security/credentials';

describe('invitation code', () => {
  it('ignores case, spaces and dashes, as the backend', () => {
    expect(normalizeCode('k7m2-qx9p')).toBe('K7M2QX9P');
    expect(normalizeCode(' K7M2 QX9P ')).toBe('K7M2QX9P');
    expect(isWellFormedCode('k7m2-qx9')).toBe(false);
    expect(formatCode('K7M2QX9P')).toBe('K7M2-QX9P');
  });
});

describe('password', () => {
  it('needs 8 characters and the same twice', () => {
    expect(passwordProblem('corta', 'corta')).toBe('TOO_SHORT');
    expect(passwordProblem('unaClaveSegura', 'otraClave1')).toBe('DIFFERENT');
    expect(passwordProblem('unaClaveSegura', 'unaClaveSegura')).toBeNull();
  });
});
