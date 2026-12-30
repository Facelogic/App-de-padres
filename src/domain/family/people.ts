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

/**
 * The same person appears once per student: they become one, tutors first, then by name. Only
 * with the same conditions for each: someone whose permission ended for one child and not for
 * the other stays apart, or the list would say the same of both.
 */
export function mergePeople(lists: readonly (readonly PickupPerson[])[]): PickupPerson[] {
  const byId = new Map<string, PickupPerson>();
  for (const person of lists.flat()) {
    const key = rowKeyOf(person);
    const seen = byId.get(key);
    byId.set(
      key,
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

/** One row of the list: the person and the conditions of their permission. */
export const rowKeyOf = (p: PickupPerson) =>
  [p.id, p.type, p.validUntil ?? '', String(p.expired)].join(' ');

export interface DocumentType {
  readonly id: string;
  readonly name: string;
  /** Fewest characters (DNI: 8, passport: 6); null when the type has no rule. */
  readonly minLength: number | null;
  /** Most characters (DNI: 8, passport: 12); null when the type has no rule. */
  readonly maxLength: number | null;
}

/**
 * The type's name inside a sentence: "Su pasaporte", "El carnet de extranjería". An acronym
 * (DNI, CE) stays as it is.
 */
export function documentNounOf(type: DocumentType | undefined): string {
  const name = type?.name.trim() ?? '';
  if (!name) return 'documento';
  const first = name.split(/\s+/)[0] ?? '';
  if (first.length > 1 && first === first.toUpperCase()) return name;
  return `${name.charAt(0).toLowerCase()}${name.slice(1)}`;
}

/** The type's length rule, or null without one: "8 caracteres", "de 6 a 12 caracteres". */
export function lengthRuleOf(type: DocumentType | undefined): string | null {
  if (!type?.maxLength) return null;
  const min = type.minLength && type.minLength <= type.maxLength ? type.minLength : type.maxLength;
  return min === type.maxLength
    ? `${String(min)} caracteres`
    : `de ${String(min)} a ${String(type.maxLength)} caracteres`;
}

/** The rule as the help under the field: "8 caracteres.", "De 6 a 12 caracteres."; undefined without one. */
export function lengthHelpOf(type: DocumentType | undefined): string | undefined {
  const rule = lengthRuleOf(type);
  return rule ? `${rule.charAt(0).toUpperCase()}${rule.slice(1)}.` : undefined;
}

export function isValidFor(type: DocumentType | undefined, document: string): boolean {
  if (type === undefined) return false;
  if (!type.maxLength) return /^[A-Z0-9]{6,15}$/.test(document);
  const min = type.minLength && type.minLength <= type.maxLength ? type.minLength : type.maxLength;
  return document.length >= min && document.length <= type.maxLength;
}

/** A code for one person, valid until `expiresAt` (the school chooses how long). The server keeps only its hash. */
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
  /** Who sent it; null: that account no longer exists. */
  readonly from: string | null;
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
