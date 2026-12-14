/**
 * A guardian's face. The backend activates it as soon as the guardian sends it: there is no
 * review by the school (GET /me only says `hasFaceEnrollment`).
 */
export type FaceStatus = 'NOT_REGISTERED' | 'ACTIVE';

export interface FaceRegistration {
  readonly status: FaceStatus;
}

/** The consent text shown; a new version must be accepted again. */
export const CONSENT = { version: 1, date: '01/12/2026' } as const;

export const needsRegistration = (f: FaceRegistration) => f.status === 'NOT_REGISTERED';
