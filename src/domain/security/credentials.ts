/** What a parent types to enter: document, invitation code, email and password. */

export const CODE_LENGTH = 8;
export const MIN_PASSWORD = 8;

/** Spaces, dashes and case do not matter: "k7m2-qx9p" is "K7M2QX9P". */
export const normalizeCode = (text: string) =>
  text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, CODE_LENGTH);

/** "K7M2QX9P" → "K7M2-QX9P", easier to read and copy. */
export const formatCode = (code: string) =>
  code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;

export const isWellFormedCode = (code: string) => normalizeCode(code).length === CODE_LENGTH;

/** DNI, carné de extranjería or passport: letters and digits. */
export const normalizeDocument = (text: string) =>
  text
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 15);

export const isWellFormedDocument = (document: string) => /^[A-Z0-9]{6,15}$/.test(document);

export const isWellFormedEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

export type PasswordProblem = 'TOO_SHORT' | 'DIFFERENT';

/** The backend asks for 8 characters at least. */
export function passwordProblem(password: string, again: string): PasswordProblem | null {
  if (password.length < MIN_PASSWORD) return 'TOO_SHORT';
  return password === again ? null : 'DIFFERENT';
}

/** "****8736" */
export const maskEnd = (text: string, visible = 4) => `****${text.slice(-visible)}`;
