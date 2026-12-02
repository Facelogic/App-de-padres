/** What a parent types to enter: DNI, invitation code and PIN. */
import { isWellFormedPin } from './pin-lockout';

export const DNI_LENGTH = 8;
export const CODE_LENGTH = 6;

export const onlyDigits = (text: string, max: number) => text.replace(/\D/g, '').slice(0, max);
export const isWellFormedDni = (dni: string) => /^\d{8}$/.test(dni);
export const isWellFormedCode = (code: string) => /^\d{6}$/.test(code);

/** "****8736" */
export const maskDni = (dni: string) => `****${dni.slice(-4)}`;

export type PinProblem = 'MALFORMED' | 'TOO_EASY';

/** A PIN nobody should use: 111111, 123456, 654321, or part of their own DNI. */
export function pinProblem(pin: string, dni: string): PinProblem | null {
  if (!isWellFormedPin(pin)) return 'MALFORMED';
  const steps = new Set([...pin].slice(1).map((d, i) => Number(d) - Number(pin[i])));
  const [only] = steps;
  const sequence = steps.size === 1 && only !== undefined && Math.abs(only) <= 1;
  return sequence || dni.includes(pin) ? 'TOO_EASY' : null;
}
