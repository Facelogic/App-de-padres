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

/** `POST /password/validate`: whose account the recovery link is for. */
export interface ResetLinkDto {
  readonly name: string;
  readonly email: string;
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
  readonly school: {
    readonly id: string;
    readonly name: string;
    readonly phone?: string | null;
    /** UNTIL_18H or FOUR_HOURS. */
    readonly codeValidity?: string;
  };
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
    readonly recognition: RecognitionDto | null;
  } | null;
}

/** This guardian's answer to "¿lo reconoces?" about a pickup. */
export interface RecognitionDto {
  readonly answer: 'CONFIRMED' | 'DISPUTED' | null;
  readonly answeredAt: string | null;
  /** A tutor, and their own report (if any) is not open. */
  readonly canAnswer: boolean;
  /** `canAnswer`, and the school takes reports (`disputeButtonEnabled`). */
  readonly canDispute?: boolean;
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

/**
 * Same as the panel's `GET /api/students/:id/guardians`. The person is `guardianId` (backend
 * 810c777 and later); older answers sent it as `id`.
 */
export interface StudentGuardianDto {
  readonly guardianId?: string;
  /** @deprecated Before backend 810c777: the person's id. */
  readonly id?: string;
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
  /** The station can recognize the person's face; absent in older answers. */
  readonly hasFaceEnrollment?: boolean;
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

/** `GET /document-types`: the length goes as minSize/maxSize; `size` (the maximum) is the old field. */
export interface DocumentTypeDto {
  readonly id: string;
  readonly name: string;
  readonly minSize?: number | null;
  readonly maxSize?: number | null;
  /** @deprecated The maximum; use maxSize. */
  readonly size?: number | null;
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

/** `GET /guardian-portal/face-parameters`: only the fields a capture uses (names as the API spells them). */
export interface FaceParametersDto {
  readonly version: number;
  readonly enrollHeadOn: number;
  readonly enrollMinimalLateral: number;
  readonly enrollMaximumLateral: number;
  readonly recongnitionMinimumAntiFraudStaff: number;
}

/** `{ items, pagination }`: the lists of the portal that come in pages. */
export interface PageDto<T> {
  readonly items: readonly T[];
  readonly pagination: {
    readonly page: number;
    readonly pageSize: number;
    readonly total: number;
    readonly totalPages: number;
  };
}

/** An item of `GET /students/:id/pickup-codes`: the code itself is never returned. */
export interface PickupCodeItemDto {
  readonly id: string;
  readonly recipientName: string;
  readonly recipientDocumentTypeId: string;
  readonly recipientDocumentType: string | null;
  readonly recipientDocument: string;
  readonly requestedBy: { readonly guardianId: string; readonly name: string } | null;
  readonly createdByMe: boolean;
  readonly createdAt: string;
  readonly expiresAt: string;
  /** VALID, USED, EXPIRED or REVOKED. */
  readonly status: string;
  readonly usedAt: string | null;
  readonly pickupId: string | null;
  readonly canRevoke: boolean;
}

/** An item of `GET /students/:id/history`: a pickup (never a DENIED one). */
export interface HistoryItemDto {
  readonly pickupId: string;
  readonly code: string;
  /** "2026-12-11", in Lima. */
  readonly date: string;
  readonly time: string;
  readonly occurredAt: string;
  readonly status: string;
  readonly pickedUpBy: string;
  readonly guardianId: string | null;
  readonly relationship: string | null;
  /** FACE, CODE, NATIONAL_ID, MANUAL or UNACCOMPANIED. */
  readonly method: string;
  readonly station: { readonly id: string; readonly name: string } | null;
  readonly photoUrl: string | null;
  readonly recognition: RecognitionDto | null;
}

/** An item of `GET /students/:id/history/days`: a day with an arrival or a pickup. */
export interface HistoryDayDto {
  /** "2026-12-11", in Lima. */
  readonly date: string;
  /** The day's first arrival; null: it was not registered. */
  readonly arrival: {
    readonly occurredAt: string;
    readonly droppedOffBy: string | null;
  } | null;
  /** Newest first; empty: nobody registered the exit. */
  readonly pickups: readonly HistoryItemDto[];
}

/** An item of `GET /students/:id/unauthorized-attempts` (only for tutors). */
export interface AttemptItemDto {
  readonly pickupId: string;
  readonly occurredAt: string;
  readonly attemptedBy: string | null;
  readonly method: string;
  readonly reason: string | null;
  readonly station: { readonly id: string; readonly name: string } | null;
  readonly photoUrl: string | null;
}

/** Who answered "Ya voy en camino": what `POST /students/:id/reminders/on-my-way` returns. */
export interface OnMyWayDto {
  readonly guardianId: string;
  readonly name: string;
  readonly relationship: string | null;
  readonly byMe: boolean;
  readonly respondedAt: string;
  /** 30 minutes after `respondedAt`. */
  readonly pausedUntil: string;
}

/** `GET /students/:id/reminders?date=`: one item per reminder of the day, received or not. */
export interface RemindersDto {
  readonly date: string;
  readonly settings: {
    readonly enabled: boolean;
    readonly intervalMinutes: number;
    readonly total: number;
  };
  readonly exitTime: string | null;
  readonly firstReminderTime: string | null;
  /** Everyone who answered that day, each with their last answer. */
  readonly onMyWay: readonly OnMyWayDto[];
  readonly items: readonly {
    readonly attemptNumber: number;
    readonly total: number;
    /** When it went out (to anyone). */
    readonly sentAt: string | null;
    readonly receivedByMe: boolean;
    readonly notificationId: string | null;
    readonly delivered: boolean | null;
    readonly read: boolean | null;
  }[];
}

/** An item of `GET /notifications`: the notices this guardian got (exits, attempts, reminders). */
export interface NotificationDto {
  readonly id: string;
  /** EXIT, UNAUTHORIZED_ALERT, REMINDER or ARRIVAL. */
  readonly type: string;
  readonly title: string;
  readonly body: string;
  readonly student: { readonly id: string } | null;
  readonly pickupId: string | null;
  readonly attemptNumber: number | null;
  readonly sentAt: string;
  readonly read: boolean;
}

/** An item of `GET /messages`: what the school writes to the tutors. */
export interface SchoolMessageDto {
  readonly id: string;
  readonly title: string;
  /** Plain text, with its line breaks. */
  readonly body: string;
  /** Null: the account of who sent it no longer exists. */
  readonly sentBy: string | null;
  /** "Todo el colegio" or the classroom's name. */
  readonly audience: string;
  readonly sentAt: string;
  /** Only this guardian's. */
  readonly readAt: string | null;
}

export type SchoolMessagesDto = PageDto<SchoolMessageDto> & { readonly unread: number };

export type NotificationsDto = PageDto<NotificationDto> & { readonly unread: number };

/** `GET /push/public-key` (public): `enabled` is false when the server has no VAPID keys. */
export interface PushKeyDto {
  readonly enabled: boolean;
  readonly publicKey: string | null;
}

/** Body of `POST /push/subscriptions`: `PushSubscription.toJSON()`. */
export interface PushSubscriptionDto {
  readonly endpoint: string;
  readonly keys: { readonly p256dh: string; readonly auth: string };
}
