/**
 * What the parents' portal API receives and answers (backend docs/portal-padres.md).
 * Names are the API's: if the backend renames one, it changes here and in the mappers only.
 */

export interface InvitationDto {
  readonly name: string;
  readonly email: string;
  readonly documentType: string;
  readonly document: string;
  readonly school: string;
  readonly expiresAt: string;
}

export interface LoginDto {
  readonly expiresAt: string;
  readonly user: {
    readonly id: string;
    readonly email: string;
    readonly name: string;
    readonly role: string;
    readonly school: { readonly id: string; readonly name: string } | null;
  };
}

export interface MeDto {
  readonly guardianId: string;
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly phone: string | null;
  readonly documentTypeId: string;
  readonly documentType: string;
  readonly document: string;
  readonly school: { readonly id: string; readonly name: string };
  readonly receivesPhotos: boolean;
  readonly imageUseAuthorized: boolean;
  readonly biometricConsent: boolean;
  readonly biometricConsentAt: string | null;
  readonly hasFaceEnrollment: boolean;
  readonly appStatus: string;
}

/** Body of `PUT /me`: only the fields sent change. */
export interface MeUpdateDto {
  readonly name?: string;
  readonly email?: string;
  readonly phone?: string | null;
  readonly receivesPhotos?: boolean;
  readonly biometricConsent?: boolean;
  readonly imageUseAuthorized?: boolean;
}

export interface StudentLinkDto {
  readonly studentId: string;
  readonly firstName: string;
  readonly lastName: string;
  /** "TUTOR" or "AUTHORIZED". */
  readonly type: string;
  readonly relationship: string;
  readonly canManage: boolean;
}

export interface StudentStatusDto {
  readonly student: {
    readonly id: string;
    readonly firstName: string;
    readonly lastName: string;
    readonly grade: string | null;
    readonly section: string | null;
  };
  readonly date: string;
  readonly entryTime: string | null;
  readonly exitTime: string | null;
  readonly arrivalTime: string | null;
  /** PICKED_UP, PENDING_PICKUP, IN_SCHOOL or OUT_OF_SCHEDULE. */
  readonly status: string;
  readonly statusLabel: string;
  readonly pickupPersons: readonly {
    readonly guardianId: string;
    readonly name: string;
    readonly relationship: string | null;
    readonly type: string;
    readonly hasFaceEnrollment: boolean;
  }[];
  readonly pickup: {
    readonly pickupId: string;
    readonly pickedUpBy: string;
    readonly guardianId: string | null;
    readonly relationship: string | null;
    readonly occurredAt: string;
    readonly time: string;
    readonly photoUrl: string | null;
  } | null;
}

export interface PickupDetailDto {
  readonly pickupId: string;
  readonly code: string;
  readonly pickedUpBy: string;
  readonly guardianId: string | null;
  readonly relationship: string | null;
  readonly occurredAt: string;
  readonly time: string;
  /** FACE, CODE, NATIONAL_ID, MANUAL or UNACCOMPANIED. */
  readonly method: string;
  /** STATION, CODE or MANUAL. */
  readonly validation: string;
  readonly validationLabel: string;
  readonly station: { readonly id: string; readonly name: string; readonly code: string } | null;
  readonly school: string;
}

export interface RectifyDto {
  readonly pickupId: string;
  readonly authorized: boolean;
  readonly alertId: string | null;
}

/** Same as the panel's `GET /api/students/:id/guardians`. */
export interface StudentGuardianDto {
  readonly id: string;
  /** "TUTOR" or "AUTHORIZED". */
  readonly type: string;
  readonly name: string;
  readonly document: string;
  readonly email: string | null;
  readonly phone: string | null;
  readonly relationship: string;
  readonly canPickUp: boolean;
  readonly validUntil: string | null;
  readonly expired: boolean;
  readonly hasAccount: boolean;
}

export interface NewGuardianDto {
  readonly name: string;
  readonly documentTypeId: string;
  readonly document: string;
  readonly email: string;
  readonly phone?: string;
  readonly relationship: string;
  /** "YYYY-MM-DD"; without it the authorization does not expire. */
  readonly validUntil?: string;
}

export interface NewGuardianResultDto {
  readonly id: string;
  /** true sent, false failed, null not needed (already in the school). */
  readonly invitationSent: boolean | null;
}

export interface PickupCodeRequestDto {
  readonly recipientName: string;
  readonly recipientDocumentTypeId: string;
  readonly recipientDocument: string;
}

export interface PickupCodeDto {
  readonly id: string;
  /** Only returned here: the server keeps its hash. */
  readonly code: string;
  readonly recipientName: string;
  readonly recipientDocument: string;
  readonly expiresAt: string;
}

export interface DocumentTypeDto {
  readonly id: string;
  readonly name: string;
  readonly length?: number | null;
}

export interface EnrollmentRequestDto {
  readonly consent: true;
  readonly engine: { readonly name: string; readonly version: string };
  readonly parametersVersion: number;
  readonly poses: readonly {
    readonly pose: string;
    readonly descriptor: readonly number[];
    readonly quality: {
      readonly detectionScore: number;
      readonly yaw: number;
      readonly faceWidth: number;
      readonly brightness: number | null;
      readonly real: number | null;
      readonly live: number | null;
    };
  }[];
}

export interface EnrollmentResultDto {
  readonly id: string;
  readonly created: boolean;
}

/** `GET /api/face-parameters`: only the fields a capture uses (names as the API spells them). */
export interface FaceParametersDto {
  readonly version: number;
  readonly enrollHeadOn: number;
  readonly enrollMinimalLateral: number;
  readonly enrollMaximumLateral: number;
  readonly recongnitionMinimumAntiFraudStaff: number;
}
