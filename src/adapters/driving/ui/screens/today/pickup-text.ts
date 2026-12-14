import type { Pickup, ValidationMethod } from '@/domain/family/family';

export const collector = (p: Pickup) => (p.relationship ? `${p.by} (${p.relationship})` : p.by);

export const METHOD_SHORT: Readonly<Record<ValidationMethod, string>> = {
  FACE: 'rostro validado',
  CODE: 'con un código temporal',
  DOCUMENT: 'el personal revisó su documento',
  MANUAL: 'registrado por el personal de puerta',
  ALONE: 'salió sin acompañante, autorizado',
};

export const METHOD_LONG: Readonly<Record<ValidationMethod, string>> = {
  FACE: 'Rostro validado por la estación',
  CODE: 'Código temporal y documento',
  DOCUMENT: 'Documento revisado por el personal',
  MANUAL: 'Registro manual del personal de puerta',
  ALONE: 'Salida sin acompañante autorizada',
};
