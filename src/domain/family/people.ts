/** Who can pick the students up, temporary codes, the school's messages and the history. */
import type { Instant } from '../time/time';
import type { ValidationMethod } from './family';

/** A tutor is linked by the school; an authorized adult, by the school or by a tutor. */
export type PersonType = 'TUTOR' | 'AUTHORIZED';

export interface PickupPerson {
  readonly id: string;
  readonly type: PersonType;
  readonly name: string;
  readonly relationship: string;
  readonly isMe: boolean;
  readonly document: string;
  readonly email: string | null;
  /** "YYYY-MM-DD", last day they may pick up; null: no end. */
  readonly validUntil: string | null;
  readonly expired: boolean;
  readonly hasAccount: boolean;
  /** Null when it is not known. */
  readonly hasFace: boolean | null;
  /** The students (of this guardian) they may pick up. */
  readonly studentIds: readonly string[];
}

/** The same person appears once per student: they become one, tutors first, then by name. */
export function mergePeople(lists: readonly (readonly PickupPerson[])[]): PickupPerson[] {
  const byId = new Map<string, PickupPerson>();
  for (const person of lists.flat()) {
    const seen = byId.get(person.id);
    byId.set(
      person.id,
      seen
        ? {
            ...seen,
            hasFace: seen.hasFace ?? person.hasFace,
            studentIds: [...new Set([...seen.studentIds, ...person.studentIds])],
          }
        : person,
    );
  }
  const rank = (p: PickupPerson) => (p.isMe ? 0 : p.type === 'TUTOR' ? 1 : 2);
  return [...byId.values()].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, 'es'));
}

export interface DocumentType {
  readonly id: string;
  readonly name: string;
  /** Exact length, when the type has one (DNI: 8). */
  readonly length: number | null;
}

export const isValidFor = (type: DocumentType | undefined, document: string) =>
  type !== undefined &&
  (type.length ? document.length === type.length : /^[A-Z0-9]{6,15}$/.test(document));

/** A code for one person, valid for 12 hours. The server keeps only its hash. */
export interface PickupCode {
  readonly id: string;
  readonly studentId: string;
  /** Only on the phone that made it: null for one made on another phone or by someone else. */
  readonly code: string | null;
  readonly recipientName: string;
  readonly documentType: string;
  readonly recipientDocument: string;
  readonly createdAt: Instant;
  readonly expiresAt: Instant;
  /** Who made it; null: this guardian. */
  readonly requestedBy: string | null;
  /** It can still be revoked by this guardian (tutors: any of the student's; others: their own). */
  readonly canRevoke: boolean;
}

export const activeCodes = <T extends PickupCode>(codes: readonly T[], now: Instant): T[] =>
  codes.filter((c) => c.expiresAt > now).sort((a, b) => b.createdAt - a.createdAt);

export interface SchoolMessage {
  readonly id: string;
  readonly from: string;
  /** "Todo el colegio", "3.° B". */
  readonly audience: string;
  readonly at: Instant;
  readonly title: string;
  readonly paragraphs: readonly string[];
  readonly important: boolean;
  /** The school asks to confirm it was read. */
  readonly askAcknowledgement: boolean;
  readonly read: boolean;
  readonly acknowledgedAt: Instant | null;
}

export const unreadCount = (messages: readonly SchoolMessage[]) =>
  messages.filter((m) => !m.read).length;

export interface HistoryEntry {
  readonly at: Instant;
  /** Who dropped the student off or picked them up; null when it is not known. */
  readonly by: string | null;
  readonly relationship: string | null;
}

export interface HistoryExit extends HistoryEntry {
  readonly pickupId: string;
  readonly method: ValidationMethod | null;
  /** Kept 30 days. */
  readonly photoUrl: string | null;
}

export interface HistoryDay {
  /** The day's start. */
  readonly day: Instant;
  readonly entry: HistoryEntry | null;
  readonly exit: HistoryExit | null;
}
