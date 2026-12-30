/** What the app needs from the outside. The demo and the HTTP adapters implement it. */
import type {
  CaptureSettings,
  CapturedPose,
  FaceEngineVersion,
  FaceSample,
} from '@/domain/face/face-capture-model';
import type { Consents, FamilyDay, Pickup, Profile, Reminder } from '@/domain/family/family';
import type {
  DocumentType,
  HistoryDay,
  PickupCode,
  PickupPerson,
  SchoolMessage,
} from '@/domain/family/people';
import type { DeviceProgress, Platform } from '@/domain/onboarding/onboarding';
import type { Instant } from '@/domain/time/time';
import type { Result } from '../shared/result';

export interface Clock {
  now(): Instant;
}

/** Who an invitation belongs to, shown before choosing the password. */
export interface Invitation {
  readonly document: string;
  readonly code: string;
  readonly name: string;
  readonly email: string;
  readonly school: string;
  readonly expiresAt: Instant;
}

/** 400: wrong document or code (5 failures void it). 410: expired, used or no longer linked. */
export type InvitationError = 'WRONG' | 'EXPIRED';
/** 409: there is an account with that email or document already. */
export type AccountError = InvitationError | 'TOO_SHORT' | 'EXISTS';
/** 401, 403 (not active, or not a guardian), 423 (locked for a while). */
export type SignInError = 'WRONG' | 'NOT_ALLOWED' | 'LOCKED';

/** Whose password a recovery link changes, shown before choosing the new one. */
export interface ResetLink {
  readonly token: string;
  readonly name: string;
  readonly email: string;
  readonly expiresAt: Instant;
}

/** 400: malformed email. 502: the email could not be sent. */
export type ForgotError = 'INVALID' | 'NOT_SENT';
/** 404: no such link. 410: used, expired (60 min), replaced by a newer one, or account inactive. */
export type ResetLinkError = 'WRONG' | 'EXPIRED';
export type ResetError = ResetLinkError | 'TOO_SHORT';

export interface AccountGateway {
  /** The open session's profile, or null. */
  current(): Promise<Profile | null>;
  validateInvitation(document: string, code: string): Promise<Result<Invitation, InvitationError>>;
  createAccount(invitation: Invitation, password: string): Promise<Result<null, AccountError>>;
  signIn(email: string, password: string): Promise<Result<Profile, SignInError>>;
  signOut(): Promise<void>;
  /** Only the consents sent change. `biometric: false` deletes the face. */
  updateConsents(change: Partial<Consents>): Promise<Profile>;
  /** The email is also the sign-in. The document is changed only by the school. */
  updateDetails(details: PersonalDetails): Promise<Result<Profile, DetailsError>>;
  /** Sends a recovery link; the same answer whether the email has an account or not. */
  forgotPassword(email: string): Promise<Result<null, ForgotError>>;
  validateResetLink(token: string): Promise<Result<ResetLink, ResetLinkError>>;
  /** Changes it, unlocks the account and closes all its sessions. */
  resetPassword(link: ResetLink, password: string): Promise<Result<null, ResetError>>;
}

export interface PersonalDetails {
  readonly name: string;
  readonly email: string;
  /** Null deletes it. */
  readonly phone: string | null;
}

/** 400: malformed. 409: another account has that email. */
export type DetailsError = 'INVALID' | 'EMAIL_TAKEN';

export interface NewPerson {
  readonly name: string;
  readonly documentTypeId: string;
  readonly document: string;
  readonly email: string;
  readonly phone: string | null;
  readonly relationship: string;
  /** "YYYY-MM-DD"; null: no end. */
  readonly validUntil: string | null;
}

/** Whether the new person got an invitation code by email; NOT_NEEDED: the school knew them. */
export type InvitationOutcome = 'SENT' | 'FAILED' | 'NOT_NEEDED';
/** 400: malformed or wrong length. 409: already linked, or their document has another type. */
export type AddPersonError = 'INVALID' | 'EXISTS';

/** Only for the students the guardian is a tutor of (`canManage`). */
export interface PeopleGateway {
  documentTypes(): Promise<readonly DocumentType[]>;
  list(studentIds: readonly string[]): Promise<readonly PickupPerson[]>;
  add(studentId: string, person: NewPerson): Promise<Result<InvitationOutcome, AddPersonError>>;
  /** Only authorized adults: tutors are removed by the school. */
  remove(studentId: string, personId: string): Promise<void>;
}

export interface CodeRecipient {
  readonly name: string;
  readonly documentType: DocumentType;
  readonly document: string;
}

/**
 * 400: malformed. 403: the school does not allow it. 409: the day's limit for the student.
 * 422: the school's codes last until 18:00 and it is past that.
 */
export type CodeError = 'INVALID' | 'NOT_ALLOWED' | 'LIMIT' | 'CLOSED_TODAY';
/** 403: made by someone else and this guardian is not a tutor. 409: used, expired or revoked. */
export type RevokeError = 'NOT_ALLOWED' | 'GONE';

export interface CodesGateway {
  create(studentId: string, recipient: CodeRecipient): Promise<Result<PickupCode, CodeError>>;
  /**
   * The codes of the guardian's students that still work, newest first. The code itself only
   * comes from the phone that made it (the API keeps its hash).
   */
  mine(): Promise<readonly PickupCode[]>;
  /** It stops working at the door. */
  revoke(code: PickupCode): Promise<Result<null, RevokeError>>;
}

/** The school's messages to the families; only the students' tutors receive them. */
export interface MessagesGateway {
  /** Newest first. */
  list(): Promise<readonly SchoolMessage[]>;
  /** How many are not read, for the tab bar. */
  unread(): Promise<number>;
  markRead(id: string): Promise<void>;
  /** "Enterado" (only the demo: no message of the backend asks for it). */
  acknowledge(id: string): Promise<void>;
}

export interface HistoryGateway {
  /** The last 30 days, newest first; null: not available. */
  days(studentId: string): Promise<readonly HistoryDay[] | null>;
}

/** CLOSED: the student left already, or this guardian got no reminder today. */
export type AnswerReminderError = 'CLOSED';

/**
 * ALREADY_REPORTED: a tutor reported this pickup and the school has not closed the alert yet.
 * NOT_ALLOWED: the school does not take reports from the app.
 */
export type RectifyError = 'ALREADY_REPORTED' | 'NOT_ALLOWED';

export interface FamilyGateway {
  today(): Promise<FamilyDay>;
  /** "Todo bien" (true) or "No reconozco a esta persona" (false: the school gets an alert). */
  rectify(pickup: Pickup, authorized: boolean): Promise<Result<null, RectifyError>>;
  markAttemptSeen(id: string): Promise<void>;
  /** "Ya voy en camino": the school and the other tutors see it. It can be repeated, not undone. */
  answerReminder(reminder: Reminder): Promise<Result<null, AnswerReminderError>>;
  /** Something changed (a notice arrived). Returns how to stop listening. */
  subscribe(listener: () => void): () => void;
}

export interface FaceSubmission {
  readonly engine: FaceEngineVersion;
  readonly parametersVersion: number;
  readonly poses: readonly CapturedPose[];
}

export interface FaceGateway {
  captureSettings(): Promise<CaptureSettings>;
  /** The guardian's own face; it replaces the one there was. */
  submit(submission: FaceSubmission): Promise<void>;
}

export type FaceFrame = HTMLVideoElement;

export interface FaceEngine {
  readonly version: FaceEngineVersion;
  load(): Promise<void>;
  detect(frame: FaceFrame): Promise<readonly FaceSample[]>;
  /** 0..100 */
  similarity(a: readonly number[], b: readonly number[]): number;
}

export type NoticePermission = 'granted' | 'denied' | 'default' | 'unsupported';

export interface DeviceNotice {
  readonly title: string;
  readonly body: string;
  /** Path inside the app. */
  readonly url: string;
  readonly tag: string;
}

export interface Notifier {
  permission(): NoticePermission;
  request(): Promise<NoticePermission>;
  /** With a delay the service worker shows it, so the phone can be locked meanwhile. */
  show(notice: DeviceNotice, delaySeconds?: number): Promise<void>;
}

export interface Installer {
  readonly platform: Platform;
  isStandalone(): boolean;
  /** The browser offers its own install dialog. */
  canPrompt(): boolean;
  prompt(): Promise<boolean>;
  subscribe(listener: () => void): () => void;
}

export interface DeviceStore {
  /** Email of the last person who entered on this device, to fill the sign-in. */
  lastEmail(): string | null;
  rememberEmail(email: string | null): void;
  progress(guardianId: string): DeviceProgress;
  saveProgress(guardianId: string, progress: DeviceProgress): void;
}
