/** What a parent follows during the day. */
import type { FaceRegistration } from '../face/face-registration';
import { atTime, type Instant } from '../time/time';

/** How long the school's pickup codes last: until 18:00 of the day they are made, or 4 hours. */
export type CodeValidity = 'UNTIL_18H' | 'FOUR_HOURS';

export interface School {
  readonly name: string;
  /** Without it the app does not offer to call. */
  readonly phone: string | null;
  /** Null when the API does not say it. */
  readonly codeValidity: CodeValidity | null;
}

/** With codes until 18:00, none can be made from that time until the next day. */
export const codesClosed = (validity: CodeValidity | null, now: Instant) =>
  validity === 'UNTIL_18H' && now >= atTime(now, '18:00');

/** A student the guardian is linked to (`GET /students`). */
export interface Child {
  readonly id: string;
  readonly firstName: string;
  readonly fullName: string;
  /** The guardian's relationship to the student: "Madre", "Tío". */
  readonly relationship: string;
  /** A tutor: manages who picks the student up and confirms pickups. */
  readonly canManage: boolean;
}

export interface Consents {
  /** Needed to register the face. Withdrawing it deletes the face. */
  readonly biometric: boolean;
  /** Their photo may appear in the exit notices of the other guardians. */
  readonly imageUse: boolean;
  /** They want photos in the exit notices they receive. */
  readonly receivesPhotos: boolean;
}

export interface Profile {
  readonly guardianId: string;
  readonly name: string;
  readonly firstName: string;
  readonly email: string;
  readonly phone: string | null;
  readonly documentType: string;
  readonly document: string;
  readonly school: School;
  readonly children: readonly Child[];
  readonly face: FaceRegistration;
  readonly consents: Consents;
  /** When the biometric consent was given; null without it. */
  readonly biometricSince: Instant | null;
}

/** How the door validated whoever picked the student up. */
export type ValidationMethod = 'FACE' | 'CODE' | 'DOCUMENT' | 'MANUAL' | 'ALONE';
export type PickupAnswer = 'RECOGNIZED' | 'NOT_RECOGNIZED';

export interface Pickup {
  readonly id: string;
  readonly studentId: string;
  readonly at: Instant;
  readonly by: string;
  /** "Madre"; null for someone with a temporary code. */
  readonly relationship: string | null;
  /** Null until the detail is known. */
  readonly method: ValidationMethod | null;
  /** Where: the station's name ("Puerta principal"). */
  readonly place: string | null;
  /** Temporary; null without a photo, expired, or not allowed. */
  readonly photoUrl: string | null;
  /** What this guardian answered, on any phone. */
  readonly answer: PickupAnswer | null;
  /** A tutor who can still answer: not while the school has their own report open. */
  readonly canAnswer: boolean;
  /** They can also answer that they do not recognize the person: the school may turn it off. */
  readonly canReport: boolean;
}

/** As `GET /students/:id/status` names it. */
export type StudentState = 'OUT_OF_SCHEDULE' | 'IN_SCHOOL' | 'PENDING_PICKUP' | 'PICKED_UP';

export interface StudentDay {
  readonly student: Child & { readonly classroom: string | null };
  readonly state: StudentState;
  /** "HH:MM"; null on a day without classes. */
  readonly entryTime: string | null;
  readonly exitTime: string | null;
  /** "HH:MM" of today's arrival, if it was registered. */
  readonly arrivalTime: string | null;
  readonly pickup: Pickup | null;
  /** Who may pick the student up today, as the parent reads it: "tú", "Ana Rojas (Madre)". */
  readonly allowed: readonly string[];
}

/** Someone not allowed tried to pick the student up and the door refused (only for tutors). */
export interface Attempt {
  readonly id: string;
  readonly studentId: string;
  readonly at: Instant;
  /** The name the door wrote down; null when it is not known. */
  readonly by: string | null;
  readonly seen: boolean;
}

export interface Recipient {
  readonly name: string;
  readonly relationship: string;
  readonly isMe: boolean;
  readonly sentAt: Instant;
}

/** Someone who answered "Ya voy en camino". */
export interface OnMyWay {
  readonly name: string;
  /** Null when the school no longer has it. */
  readonly relationship: string | null;
  readonly isMe: boolean;
  /** Their last answer. */
  readonly at: Instant;
  /** The answer pauses the reminders until then; after it they can answer again. */
  readonly pausedUntil: Instant;
}

export interface Reminder {
  readonly id: string;
  readonly studentId: string;
  readonly at: Instant;
  /** Who got it, as far as the app knows (the API only says whether this guardian did). */
  readonly recipients: readonly Recipient[];
  /** Every tutor who answered today, once each. */
  readonly onMyWay: readonly OnMyWay[];
  /** Only who got one of the day's reminders can answer. */
  readonly canAnswer: boolean;
  /** When the next one goes out if nobody picks the student up, pauses included; null: there are no more. */
  readonly nextAt: Instant | null;
}

export interface FamilyDay {
  readonly students: readonly StudentDay[];
  readonly attempts: readonly Attempt[];
  readonly reminders: readonly Reminder[];
}

/** Known to be inside: an entry today and no exit. Without an entry the school does not know it. */
export const isInSchool = (state: StudentState) =>
  state === 'IN_SCHOOL' || state === 'PENDING_PICKUP';

const hasLeft = (day: FamilyDay, studentId: string) =>
  day.students.some((s) => s.student.id === studentId && s.pickup !== null);

/** What still needs the parent's attention: it stays on Hoy until they see it. */
export const pendingAttempts = (day: FamilyDay) => day.attempts.filter((a) => !a.seen);

/** Someone said they are on their way and the pause of that answer is not over. */
export const isPaused = (answers: readonly OnMyWay[], now: Instant) =>
  answers.some((a) => a.pausedUntil > now);

/** Nobody is on their way: nobody answered, or the pause ended and the student is still there. */
export const pendingReminders = (day: FamilyDay, now: Instant) =>
  day.reminders.filter((r) => !hasLeft(day, r.studentId) && !isPaused(r.onMyWay, now));

export const initials = (name: string) =>
  name
    .split(' ')
    .slice(0, 2)
    .map((word) => word[0] ?? '')
    .join('')
    .toUpperCase();

export const firstWord = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** ["a", "b", "c"] → "a, b y c" */
export const listOf = (names: readonly string[]) =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} y ${names.at(-1) ?? ''}`;
