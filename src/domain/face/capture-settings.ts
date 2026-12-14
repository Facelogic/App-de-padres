// Shared with Administrador (domain/rules/capture-settings.ts): change both.
/**
 * The capture rules of a face enrollment: what the provider configures (`GET /face-parameters`)
 * plus fixed values the API does not send yet. Values taken from MKB, which worked in production.
 */
import type { CaptureSettings, FaceEngineVersion } from './face-capture-model';

/** The engine every descriptor of the platform is made with. */
export const ENROLLMENT_ENGINE: FaceEngineVersion = { name: 'human', version: '3.3.6' };

export const FIXED_CAPTURE_RULES = {
  engine: ENROLLMENT_ENGINE,
  minDetectionScore: 0.65,
  faceWidth: { min: 0.22, max: 0.78 },
  maxCenterOffset: 0.14,
  brightness: { min: 55, max: 225 },
  minLandmarks: 468,
  minSelfSimilarity: 50,
  stableFrames: 3,
} as const satisfies Partial<CaptureSettings>;

/** What the provider configures and a capture follows (anti-fraud 0..1). */
export interface CaptureParameters {
  readonly frontalUpToDegrees: number;
  readonly minRotationDegrees: number;
  readonly maxRotationDegrees: number;
  readonly antiFraud: number;
}

/** The provider's recommended values, for the demo. */
export const RECOMMENDED_CAPTURE: CaptureParameters = {
  frontalUpToDegrees: 8,
  minRotationDegrees: 12,
  maxRotationDegrees: 35,
  antiFraud: 0.3,
};

export function captureSettings(p: CaptureParameters, parametersVersion: number): CaptureSettings {
  return {
    ...FIXED_CAPTURE_RULES,
    parametersVersion,
    frontalUpToDegrees: p.frontalUpToDegrees,
    minRotationDegrees: p.minRotationDegrees,
    maxRotationDegrees: p.maxRotationDegrees,
    minReal: p.antiFraud,
    minLive: p.antiFraud,
  };
}
