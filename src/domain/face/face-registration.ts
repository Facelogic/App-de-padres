import type { Instant } from '../time/time';

/** A guardian's face: registered by them, reviewed by the school, then used at the door. */
export type FaceStatus = 'NOT_REGISTERED' | 'IN_REVIEW' | 'ACTIVE' | 'REJECTED';

export interface FaceRegistration {
  readonly status: FaceStatus;
  readonly submittedAt: Instant | null;
  readonly rejectedReason: string | null;
}

/** The consent text shown; a new version must be accepted again. */
export const CONSENT = { version: 1, date: '01/12/2026' } as const;

export interface FaceConsent {
  readonly version: number;
  readonly acceptedAt: Instant;
  /** Optional: their photo may appear in the exit notices of the other guardians. */
  readonly photoInNotices: boolean;
}

export const needsRegistration = (f: FaceRegistration) =>
  f.status === 'NOT_REGISTERED' || f.status === 'REJECTED';
