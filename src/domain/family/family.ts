/** What a parent follows during the day. */
import type { FaceRegistration } from '../face/face-registration';
import type { Instant } from '../time/time';

export interface School {
  readonly name: string;
  readonly phone: string;
  readonly door: string;
}

export interface Student {
  readonly id: string;
  readonly firstName: string;
  readonly fullName: string;
  readonly classroom: string;
  readonly feminine: boolean;
  /** "HH:MM" */
  readonly exitTime: string;
}

export interface Profile {
  readonly guardianId: string;
  readonly firstName: string;
  readonly fullName: string;
  readonly dni: string;
  readonly relationship: string;
  readonly school: School;
  readonly children: readonly Student[];
  readonly face: FaceRegistration;
}

export type ValidationMethod = 'FACE' | 'CODE' | 'DNI';
export type PickupAnswer = 'RECOGNIZED' | 'NOT_RECOGNIZED';

export interface Pickup {
  readonly id: string;
  readonly studentId: string;
  readonly at: Instant;
  readonly by: string;
  /** "mamá"; null for someone with a code. */
  readonly relationship: string | null;
  readonly method: ValidationMethod;
  readonly answer: PickupAnswer | null;
  readonly answeredAt: Instant | null;
}

export interface Attempt {
  readonly id: string;
  readonly studentId: string;
  readonly at: Instant;
  readonly seen: boolean;
}

export interface Recipient {
  readonly name: string;
  readonly relationship: string;
  readonly isMe: boolean;
  readonly sentAt: Instant;
  readonly answeredAt: Instant | null;
}

export interface Reminder {
  readonly id: string;
  readonly studentId: string;
  readonly at: Instant;
  readonly recipients: readonly Recipient[];
}

export interface StudentDay {
  readonly student: Student;
  readonly enteredAt: Instant | null;
  readonly pickup: Pickup | null;
  /** Who may pick the student up today, as the parent reads it: "tú", "Ana Rojas (mamá)". */
  readonly allowed: readonly string[];
}

export interface FamilyDay {
  readonly students: readonly StudentDay[];
  readonly attempts: readonly Attempt[];
  readonly reminders: readonly Reminder[];
}

export type StudentState = 'NOT_ARRIVED' | 'AT_SCHOOL' | 'LEFT';

export const stateOf = (d: StudentDay): StudentState =>
  d.pickup ? 'LEFT' : d.enteredAt === null ? 'NOT_ARRIVED' : 'AT_SCHOOL';

const hasLeft = (day: FamilyDay, studentId: string) =>
  day.students.some((s) => s.student.id === studentId && s.pickup !== null);

/** What still needs the parent's attention: it stays on Hoy until they see it. */
export const pendingAttempts = (day: FamilyDay) => day.attempts.filter((a) => !a.seen);

export const pendingReminders = (day: FamilyDay) =>
  day.reminders.filter(
    (r) => !hasLeft(day, r.studentId) && r.recipients.every((p) => p.answeredAt === null),
  );

export const initials = (name: string) =>
  name
    .split(' ')
    .slice(0, 2)
    .map((word) => word[0] ?? '')
    .join('')
    .toUpperCase();

/** ["a", "b", "c"] → "a, b y c" */
export const listOf = (names: readonly string[]) =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} y ${names.at(-1) ?? ''}`;
