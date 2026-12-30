/** API answers → the app's types, and the app's data → the API's bodies. */
import type { FaceSubmission, Invitation, NewPerson } from '@/application/ports';
import { captureSettings } from '@/domain/face/capture-settings';
import type { CaptureSettings } from '@/domain/face/face-capture-model';
import type {
  Attempt,
  Child,
  CodeValidity,
  Consents,
  Pickup,
  PickupAnswer,
  Profile,
  Reminder,
  StudentDay,
  StudentState,
  ValidationMethod,
} from '@/domain/family/family';
import { firstWord } from '@/domain/family/family';
import type {
  DocumentType,
  HistoryDay,
  PickupCode,
  PickupPerson,
  SchoolMessage,
} from '@/domain/family/people';
import { MS_PER_MINUTE } from '@/domain/time/time';
import type {
  AttemptItemDto,
  DocumentTypeDto,
  EnrollmentRequestDto,
  FaceParametersDto,
  HistoryDayDto,
  InvitationDto,
  MeDto,
  MeUpdateDto,
  NewGuardianDto,
  PickupCodeItemDto,
  PickupDetailDto,
  RemindersDto,
  SchoolMessageDto,
  StudentGuardianDto,
  StudentLinkDto,
  StudentStatusDto,
} from './guardian-portal-dto';

/** The backend has no "Importante" or "Enterado": those stay empty. */
export const toSchoolMessage = (dto: SchoolMessageDto): SchoolMessage => ({
  id: dto.id,
  from: dto.sentBy,
  audience: dto.audience,
  at: Date.parse(dto.sentAt),
  title: dto.title,
  // An empty line separates paragraphs; a single line break stays inside its paragraph.
  paragraphs: dto.body.split(/\n\s*\n/).filter((p) => p.trim() !== ''),
  important: false,
  askAcknowledgement: false,
  read: dto.readAt !== null,
  acknowledgedAt: null,
});

export const toInvitation = (dto: InvitationDto, code: string): Invitation => ({
  document: dto.document,
  code,
  name: dto.name,
  email: dto.email,
  school: dto.school,
  expiresAt: Date.parse(dto.expiresAt),
});

/** "padre" → "Padre": the school types it as it comes, the app shows it the same way everywhere. */
const capitalized = (text: string) => text.charAt(0).toLocaleUpperCase('es') + text.slice(1);

export const toChild = (dto: StudentLinkDto): Child => ({
  id: dto.studentId,
  firstName: firstWord(dto.firstName),
  fullName: `${dto.firstName} ${dto.lastName}`.trim(),
  relationship: capitalized(dto.relationship),
  canManage: dto.canManage,
});

const CODE_VALIDITIES: readonly CodeValidity[] = ['UNTIL_18H', 'FOUR_HOURS'];

export const toProfile = (me: MeDto, students: readonly StudentLinkDto[]): Profile => ({
  guardianId: me.guardianId,
  name: me.name,
  firstName: firstWord(me.name),
  email: me.email,
  phone: me.phone,
  documentType: me.documentType,
  document: me.document,
  school: {
    name: me.school.name,
    phone: me.school.phone ?? null,
    codeValidity: CODE_VALIDITIES.find((v) => v === me.school.codeValidity) ?? null,
  },
  children: students.map(toChild),
  face: { status: me.hasFaceEnrollment ? 'ACTIVE' : 'NOT_REGISTERED' },
  consents: {
    biometric: me.biometricConsent,
    imageUse: me.imageUseAuthorized,
    receivesPhotos: me.receivesPhotos,
  },
  biometricSince: me.biometricConsentAt ? Date.parse(me.biometricConsentAt) : null,
});

export const toMeUpdate = (c: Partial<Consents>): MeUpdateDto => ({
  ...(c.biometric === undefined ? {} : { biometricConsent: c.biometric }),
  ...(c.imageUse === undefined ? {} : { imageUseAuthorized: c.imageUse }),
  ...(c.receivesPhotos === undefined ? {} : { receivesPhotos: c.receivesPhotos }),
});

const STATES: readonly StudentState[] = [
  'OUT_OF_SCHEDULE',
  'IN_SCHOOL',
  'PENDING_PICKUP',
  'PICKED_UP',
];
const toState = (status: string): StudentState =>
  STATES.find((s) => s === status) ?? 'OUT_OF_SCHEDULE';

const METHODS: Readonly<Record<string, ValidationMethod>> = {
  FACE: 'FACE',
  CODE: 'CODE',
  NATIONAL_ID: 'DOCUMENT',
  MANUAL: 'MANUAL',
  UNACCOMPANIED: 'ALONE',
};

/** What the door writes as `pickedUpBy` when the student leaves on their own. */
const LEFT_ALONE = 'Salió solo';

const withRelationship = (name: string, relationship: string | null) =>
  relationship ? `${name} (${relationship})` : name;

export function toStudentDay(
  dto: StudentStatusDto,
  child: Child,
  me: string,
  detail: PickupDetailDto | null,
): StudentDay {
  const { student, pickup } = dto;
  const classroom = [student.grade, student.section].filter(Boolean).join(' ') || null;
  const canAnswer = pickup?.recognition?.canAnswer ?? child.canManage;
  const toPickup = (p: NonNullable<StudentStatusDto['pickup']>): Pickup => ({
    id: p.pickupId,
    studentId: student.id,
    at: Date.parse(p.occurredAt),
    by: p.pickedUpBy,
    relationship: p.relationship,
    // Without the detail, only a student who left alone is known.
    method: detail
      ? (METHODS[detail.method] ?? 'MANUAL')
      : p.pickedUpBy === LEFT_ALONE
        ? 'ALONE'
        : null,
    place: detail?.station?.name ?? null,
    photoUrl: p.photoUrl,
    answer: ANSWERS[p.recognition?.answer ?? ''] ?? null,
    canAnswer,
    canReport: p.recognition?.canDispute ?? canAnswer,
  });
  return {
    student: { ...child, classroom },
    state: toState(dto.status),
    entryTime: dto.entryTime,
    exitTime: dto.exitTime,
    arrivalTime: dto.arrivalTime,
    pickup: pickup ? toPickup(pickup) : null,
    allowed: dto.pickupPersons.map((p) =>
      p.guardianId === me ? 'tú' : withRelationship(p.name, p.relationship),
    ),
  };
}

export const toCaptureSettings = (dto: FaceParametersDto): CaptureSettings =>
  captureSettings(
    {
      frontalUpToDegrees: dto.enrollHeadOn,
      minRotationDegrees: dto.enrollMinimalLateral,
      maxRotationDegrees: dto.enrollMaximumLateral,
      antiFraud: dto.recongnitionMinimumAntiFraudStaff,
    },
    dto.version,
  );

/** The 3 poses → the body of `PUT /me/enrollment`. The consent was saved with `PUT /me`. */
export const toEnrollmentRequest = (s: FaceSubmission): EnrollmentRequestDto => ({
  consent: true,
  engine: { name: s.engine.name, version: s.engine.version },
  parametersVersion: s.parametersVersion,
  poses: s.poses.map((p) => ({
    pose: p.pose,
    descriptor: [...p.descriptor],
    quality: {
      detectionScore: p.quality.detectionScore,
      yaw: p.quality.yaw,
      faceWidth: p.quality.faceWidth,
      brightness: p.quality.brightness,
      real: p.quality.real,
      live: p.quality.live,
    },
  })),
});

export const toDocumentType = (dto: DocumentTypeDto): DocumentType => ({
  id: dto.id,
  name: dto.name,
  minLength: dto.minSize ?? dto.maxSize ?? dto.size ?? null,
  maxLength: dto.maxSize ?? dto.size ?? null,
});

/** A guardian of the student; whether they have a face comes from the student's status. */
export const toPickupPerson = (
  dto: StudentGuardianDto,
  studentId: string,
  me: string,
  status: StudentStatusDto | null,
): PickupPerson => {
  const id = dto.guardianId ?? dto.id ?? '';
  return {
    id,
    type: dto.type === 'TUTOR' ? 'TUTOR' : 'AUTHORIZED',
    name: dto.name,
    relationship: capitalized(dto.relationship),
    isMe: id !== '' && id === me,
    document: dto.document,
    email: dto.email,
    validUntil: dto.validUntil ? dto.validUntil.slice(0, 10) : null,
    expired: dto.expired,
    hasAccount: dto.hasAccount,
    hasFace:
      dto.hasFaceEnrollment ??
      status?.pickupPersons.find((p) => p.guardianId === id)?.hasFaceEnrollment ??
      null,
    studentIds: [studentId],
  };
};

export const toNewGuardian = (p: NewPerson): NewGuardianDto => ({
  name: p.name.trim(),
  documentTypeId: p.documentTypeId,
  document: p.document,
  email: p.email.trim(),
  relationship: p.relationship.trim(),
  ...(p.phone ? { phone: p.phone } : {}),
  ...(p.validUntil ? { validUntil: p.validUntil } : {}),
});

/** A code of `GET /pickup-codes`, with its text when this phone made it. */
export const toPickupCode = (
  dto: PickupCodeItemDto,
  studentId: string,
  code: string | null,
): PickupCode => ({
  id: dto.id,
  studentId,
  code,
  recipientName: dto.recipientName,
  documentType: dto.recipientDocumentType ?? 'documento',
  recipientDocument: dto.recipientDocument,
  createdAt: Date.parse(dto.createdAt),
  expiresAt: Date.parse(dto.expiresAt),
  requestedBy: dto.createdByMe ? null : (dto.requestedBy?.name ?? 'otra persona'),
  canRevoke: dto.canRevoke,
});

const ANSWERS: Readonly<Record<string, PickupAnswer>> = {
  CONFIRMED: 'RECOGNIZED',
  DISPUTED: 'NOT_RECOGNIZED',
};

/** `GET /history/days` → one entry and one exit (the last) a day, newest first. */
export const toHistoryDays = (items: readonly HistoryDayDto[]): HistoryDay[] =>
  items
    .map(({ date, arrival, pickups: [last] }) => ({
      day: Date.parse(`${date}T00:00:00-05:00`),
      entry: arrival && {
        at: Date.parse(arrival.occurredAt),
        by: arrival.droppedOffBy,
        relationship: null,
      },
      exit: last
        ? {
            at: Date.parse(last.occurredAt),
            by: last.pickedUpBy || null,
            relationship: last.relationship,
            pickupId: last.pickupId,
            method: METHODS[last.method] ?? 'MANUAL',
            photoUrl: last.photoUrl,
          }
        : null,
    }))
    .sort((a, b) => b.day - a.day);

export const toAttempt = (dto: AttemptItemDto, studentId: string, seen: boolean): Attempt => ({
  id: dto.pickupId,
  studentId,
  at: Date.parse(dto.occurredAt),
  by: dto.attemptedBy?.trim() || null,
  seen,
});

/** The guardian who reads the app, as a reminder's recipient. */
export interface ReminderReader {
  readonly name: string;
  readonly relationship: string;
}

/**
 * The day's reminders → the last one that went out, or none. Its id is the notice's when this
 * guardian got it (what the push opens), or the student's and its number otherwise.
 */
export function toReminder(
  dto: RemindersDto,
  studentId: string,
  me: ReminderReader,
): Reminder | null {
  const sent = dto.items.filter((i) => i.sentAt !== null);
  const last = sent.reduce<RemindersDto['items'][number] | null>(
    (latest, i) => (latest && latest.attemptNumber >= i.attemptNumber ? latest : i),
    null,
  );
  if (!last?.sentAt) return null;
  const at = Date.parse(last.sentAt);
  const id = last.notificationId ?? `${studentId}-${String(last.attemptNumber)}`;
  return {
    id,
    studentId,
    at,
    recipients: last.receivedByMe
      ? [
          {
            name: me.name,
            relationship: me.relationship,
            isMe: true,
            sentAt: at,
          },
        ]
      : [],
    onMyWay: dto.onMyWay.map((a) => ({
      name: a.name,
      relationship: a.relationship,
      isMe: a.byMe,
      at: Date.parse(a.respondedAt),
      pausedUntil: Date.parse(a.pausedUntil),
    })),
    canAnswer: sent.some((i) => i.receivedByMe),
    nextAt:
      last.attemptNumber < last.total
        ? Math.max(
            at + dto.settings.intervalMinutes * MS_PER_MINUTE,
            ...dto.onMyWay.map((a) => Date.parse(a.pausedUntil)),
          )
        : null,
  };
}
