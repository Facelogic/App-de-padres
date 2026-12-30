import type { Pickup, ValidationMethod } from '@/domain/family/family';
import { timeOf } from '@/domain/time/time';

export const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Nobody picked them up: `by` is not a person. */
export const leftAlone = (p: Pick<Pickup, 'method'>) => p.method === 'ALONE';

/** "salió a las 13:34 con Ana Rojas", "salió a las 13:34 sin acompañante". */
export const exitText = (p: Pickup) =>
  `salió a las ${timeOf(p.at)} ${leftAlone(p) ? 'sin acompañante' : `con ${p.by}`}`;

/** The photo's description for who cannot see it. */
export const photoLabel = (p: Pickup, firstName: string) =>
  leftAlone(p)
    ? `Foto de la salida de ${firstName}`
    : `Foto de la salida: ${p.by} con ${firstName}`;

export const collector = (p: Pickup) => (p.relationship ? `${p.by} (${p.relationship})` : p.by);

export const METHOD_SHORT: Readonly<Record<ValidationMethod, string>> = {
  FACE: 'rostro validado',
  CODE: 'con un código temporal',
  DOCUMENT: 'el personal revisó su documento',
  MANUAL: 'registrado por el personal de puerta',
  ALONE: 'sin acompañante',
};

export const METHOD_LONG: Readonly<Record<ValidationMethod, string>> = {
  FACE: 'Rostro validado por la estación',
  CODE: 'Código temporal y documento',
  DOCUMENT: 'Documento revisado por el personal',
  MANUAL: 'Registro manual del personal de puerta',
  ALONE: 'Salida sin acompañante, permitida en su ficha del colegio',
};
