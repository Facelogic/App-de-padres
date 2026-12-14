/** API answers → the app's types, and the app's data → the API's bodies. */
import type { FaceSubmission, Invitation, NewPerson } from '@/application/ports';
import { captureSettings } from '@/domain/face/capture-settings';
import type { CaptureSettings } from '@/domain/face/face-capture-model';
import type {
  Child,
  Consents,
  Pickup,
  PickupAnswer,
  Profile,
  StudentDay,
  StudentState,
  ValidationMethod,
} from '@/domain/family/family';
import { firstWord } from '@/domain/family/family';
import type { DocumentType, PickupPerson } from '@/domain/family/people';
import type {
  DocumentTypeDto,
  EnrollmentRequestDto,
  FaceParametersDto,
  InvitationDto,
  MeDto,
  MeUpdateDto,
  NewGuardianDto,
  PickupDetailDto,
  StudentGuardianDto,
  StudentLinkDto,
  StudentStatusDto,
} from './guardian-portal-dto';

export const toInvitation = (dto: InvitationDto, code: string): Invitation => ({
  document: dto.document,
  code,
  name: dto.name,
  email: dto.email,
  school: dto.school,
  expiresAt: Date.parse(dto.expiresAt),
});

export const toChild = (dto: StudentLinkDto): Child => ({
  id: dto.studentId,
  firstName: firstWord(dto.firstName),
  fullName: `${dto.firstName} ${dto.lastName}`.trim(),
  relationship: dto.relationship,
  canManage: dto.canManage,
});

export const toProfile = (me: MeDto, students: readonly StudentLinkDto[]): Profile => ({
  guardianId: me.guardianId,
  name: me.name,
  firstName: firstWord(me.name),
  email: me.email,
  phone: me.phone,
  documentType: me.documentType,
  document: me.document,
  school: { name: me.school.name, phone: null },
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

const withRelationship = (name: string, relationship: string | null) =>
  relationship ? `${name} (${relationship})` : name;

export function toStudentDay(
  dto: StudentStatusDto,
  child: Child,
  me: string,
  detail: PickupDetailDto | null,
  answer: PickupAnswer | null,
): StudentDay {
  const { student, pickup } = dto;
  const classroom = [student.grade, student.section].filter(Boolean).join(' ') || null;
  const toPickup = (p: NonNullable<StudentStatusDto['pickup']>): Pickup => ({
    id: p.pickupId,
    studentId: student.id,
    at: Date.parse(p.occurredAt),
    by: p.pickedUpBy,
    relationship: p.relationship,
    method: detail ? (METHODS[detail.method] ?? 'MANUAL') : null,
    place: detail?.station?.name ?? null,
    photoUrl: p.photoUrl,
    answer,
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
  length: dto.length ?? null,
});

/** A guardian of the student; whether they have a face comes from the student's status. */
export const toPickupPerson = (
  dto: StudentGuardianDto,
  studentId: string,
  me: string,
  status: StudentStatusDto | null,
): PickupPerson => ({
  id: dto.id,
  type: dto.type === 'TUTOR' ? 'TUTOR' : 'AUTHORIZED',
  name: dto.name,
  relationship: dto.relationship,
  isMe: dto.id === me,
  document: dto.document,
  email: dto.email,
  validUntil: dto.validUntil ? dto.validUntil.slice(0, 10) : null,
  expired: dto.expired,
  hasAccount: dto.hasAccount,
  hasFace: status?.pickupPersons.find((p) => p.guardianId === dto.id)?.hasFaceEnrollment ?? null,
  studentIds: [studentId],
});

export const toNewGuardian = (p: NewPerson): NewGuardianDto => ({
  name: p.name.trim(),
  documentTypeId: p.documentTypeId,
  document: p.document,
  email: p.email.trim(),
  relationship: p.relationship.trim(),
  ...(p.phone ? { phone: p.phone } : {}),
  ...(p.validUntil ? { validUntil: p.validUntil } : {}),
});
