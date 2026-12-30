/** The wireframes' family. Two guardians, so the invitation can be tried twice. */
import type { Child } from '@/domain/family/family';
import type { DocumentType } from '@/domain/family/people';

export const SCHOOL = {
  name: 'Colegio A',
  phone: '000000000',
  codeValidity: 'FOUR_HOURS',
} as const;
export const DOOR = 'Puerta principal';

export interface DemoStudent extends Omit<Child, 'relationship' | 'canManage'> {
  readonly classroom: string;
  readonly entryTime: string;
  readonly exitTime: string;
}

export const STUDENTS: readonly DemoStudent[] = [
  {
    id: 'lucas',
    firstName: 'Lucas',
    fullName: 'Lucas Rojas',
    classroom: '3.° B',
    entryTime: '07:45',
    exitTime: '13:30',
  },
  {
    id: 'sofia',
    firstName: 'Sofía',
    fullName: 'Sofía Rojas',
    classroom: '1.° A',
    entryTime: '07:45',
    exitTime: '14:00',
  },
];

export interface DemoGuardian {
  readonly id: string;
  readonly document: string;
  readonly invitation: string;
  readonly name: string;
  readonly email: string;
  readonly phone: string;
  readonly relationship: string;
  readonly hasFace: boolean;
}

export const GUARDIANS: readonly DemoGuardian[] = [
  {
    id: 'carlos',
    document: '41528736',
    invitation: 'K7M2QX9P',
    name: 'Carlos Rojas',
    email: 'carlos.rojas@correo.com',
    phone: '+51900000482',
    relationship: 'Padre',
    hasFace: false,
  },
  {
    // Already enrolled by the school: the first entry skips the face registration.
    id: 'ana',
    document: '40873315',
    invitation: 'P4WN8RT2',
    name: 'Ana Rojas',
    email: 'ana.rojas@correo.com',
    phone: '+51900000731',
    relationship: 'Madre',
    hasFace: true,
  },
];

export const DOCUMENT_TYPES: readonly DocumentType[] = [
  { id: 'dni', name: 'DNI', minLength: 8, maxLength: 8 },
  { id: 'ce', name: 'Carné de extranjería', minLength: 6, maxLength: 12 },
  { id: 'pasaporte', name: 'Pasaporte', minLength: 6, maxLength: 12 },
];

/** An adult the school enrolled at its office, with the tutors' written authorization. */
export const GRANDMOTHER = {
  id: 'rosa',
  name: 'Rosa Díaz',
  documentTypeId: 'dni',
  document: '07214538',
  email: null,
  phone: null,
  relationship: 'Abuela',
  hasFace: true,
} as const;

/** The school's messages, `daysAgo` days before today at `time`. */
export const MESSAGES = [
  {
    id: 'clausura',
    daysAgo: 0,
    time: '08:10',
    audience: 'Todo el colegio',
    title: 'Clausura del año escolar el viernes 18',
    paragraphs: [
      'El viernes 18 de diciembre a las 10:00 haremos la clausura del año escolar en el patio principal.',
      'Ese día la salida será a las 12:00. El recojo sigue igual: con tu rostro o con un código.',
    ],
    important: true,
    askAcknowledgement: true,
    read: false,
    acknowledged: false,
  },
  {
    id: 'reunion-3b',
    daysAgo: 1,
    time: '16:20',
    audience: '3.° B',
    title: 'Reunión de padres de 3.° B',
    paragraphs: [
      'Los esperamos el jueves 3 a las 18:30 en el aula de 3.° B.',
      'Hablaremos del cierre del año y de las vacaciones útiles.',
    ],
    important: false,
    askAcknowledgement: true,
    read: true,
    acknowledged: true,
  },
  {
    id: 'gafete',
    daysAgo: 6,
    time: '09:00',
    audience: 'Todo el colegio',
    title: 'Desde el lunes, la entrada es con gafete',
    paragraphs: [
      'Cada alumno mostrará el QR de su gafete en la puerta. Si lo pierde, pide uno nuevo en la secretaría.',
    ],
    important: false,
    askAcknowledgement: false,
    read: true,
    acknowledged: false,
  },
  {
    id: 'inicio',
    daysAgo: 11,
    time: '10:30',
    audience: 'Todo el colegio',
    title: 'Recojo Seguro empieza el 1 de diciembre',
    paragraphs: [
      'Desde el 1 de diciembre recibirás en tu celular la entrada y la salida de tus hijos, con la hora, la puerta y quién los recogió.',
      'Para que la puerta te reconozca, registra tu rostro en la app o en la secretaría.',
    ],
    important: false,
    askAcknowledgement: false,
    read: true,
    acknowledged: false,
  },
] as const;

/** The demo's photo of a pickup: a drawing, so no real person appears. */
export const SAMPLE_PHOTO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80"><rect width="120" height="80" fill="#e3e6eb"/><g fill="#bcc3cc"><circle cx="50" cy="24" r="11"/><path d="M30 80V56c0-11 9-18 20-18s20 7 20 18v24Z"/><circle cx="80" cy="44" r="8"/><path d="M66 80V68c0-8 6-13 14-13s14 5 14 13v12Z"/></g><text x="114" y="9" font-family="sans-serif" font-size="5.5" fill="#59616b" text-anchor="end">Foto de muestra</text></svg>',
)}`;
