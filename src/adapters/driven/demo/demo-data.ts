/** The wireframes' family. Two guardians, so the invitation can be tried twice. */
import type { FaceStatus } from '@/domain/face/face-registration';
import type { School, Student } from '@/domain/family/family';

export const SCHOOL: School = { name: 'Colegio A', phone: '000000000', door: 'puerta principal' };

export const STUDENTS: readonly Student[] = [
  {
    id: 'lucas',
    firstName: 'Lucas',
    fullName: 'Lucas Rojas',
    classroom: '3.° B',
    feminine: false,
    exitTime: '13:30',
  },
  {
    id: 'sofia',
    firstName: 'Sofía',
    fullName: 'Sofía Rojas',
    classroom: '1.° A',
    feminine: true,
    exitTime: '14:00',
  },
];

export interface DemoGuardian {
  readonly id: string;
  readonly dni: string;
  readonly invitation: string;
  readonly firstName: string;
  readonly fullName: string;
  readonly relationship: string;
  readonly face: FaceStatus;
}

export const GUARDIANS: readonly DemoGuardian[] = [
  {
    id: 'carlos',
    dni: '41528736',
    invitation: '482915',
    firstName: 'Carlos',
    fullName: 'Carlos Rojas',
    relationship: 'papá',
    face: 'NOT_REGISTERED',
  },
  {
    // Already enrolled by the school: the first entry skips the face registration.
    id: 'ana',
    dni: '40873315',
    invitation: '730264',
    firstName: 'Ana',
    fullName: 'Ana Rojas',
    relationship: 'mamá',
    face: 'ACTIVE',
  },
];

/** Adults enrolled at the school's office; they do not use the app. */
export const FREQUENT_ADULTS = ['Rosa Díaz (abuela)'];
