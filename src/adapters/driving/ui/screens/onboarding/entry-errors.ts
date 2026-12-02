import type { EntryError } from '@/application/ports';

export function entryErrorText(error: EntryError, wrong: string): string {
  if (error.kind === 'WRONG') return wrong;
  const minutes = error.minutes === 1 ? '1 minuto' : `${String(error.minutes)} minutos`;
  return `Demasiados intentos. Vuelve a intentarlo en ${minutes}.`;
}
