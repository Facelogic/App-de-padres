// Shared with Administrador: change both.
/**
 * Face enrollment capture (hybrid): the browser detects the face, checks the image quality and
 * the pose, and computes one descriptor per pose. The API receives only the descriptors and
 * their quality, checks them again, compares them with the other enrolled people and stores them.
 * The images never leave the browser.
 */

/** The 3 poses of an enrollment, in the order they are captured. */
export const FACE_POSES = ['FRONT', 'RIGHT', 'LEFT'] as const;
export type FacePose = (typeof FACE_POSES)[number];

/** Who is enrolled: a staff member (punches) or an authorized adult (picks up students). */
export type EnrolledPersonKind = 'STAFF' | 'GUARDIAN';

/** Face recognition library and version. Descriptors are only comparable within the same one. */
export interface FaceEngineVersion {
  readonly name: string;
  readonly version: string;
}

export interface NumberRange {
  readonly min: number;
  readonly max: number;
}

/** A box as fractions (0..1) of the frame width and height. */
export interface FaceBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** One face found in a camera frame, as the face engine reports it. */
export interface FaceSample {
  /** Detection confidence, 0..1. */
  readonly detectionScore: number;
  readonly box: FaceBox;
  /** Head turn in degrees; its sign depends on the camera, so only its size is used. */
  readonly yaw: number | null;
  /** Facial landmarks found (468 with a complete mesh). */
  readonly landmarks: number;
  /** Average luminance of the face, 0..255. */
  readonly brightness: number | null;
  /** Anti-fraud: looks like a real face (not printed or generated), 0..1. */
  readonly real: number | null;
  /** Anti-fraud: looks like a live image (not a recording), 0..1. */
  readonly live: number | null;
  readonly descriptor: readonly number[] | null;
}

/** Quality of a captured pose. The API checks it again before storing the descriptor. */
export interface PoseQuality {
  readonly detectionScore: number;
  readonly yaw: number;
  readonly faceWidth: number;
  readonly brightness: number | null;
  readonly real: number | null;
  readonly live: number | null;
}

export interface CapturedPose {
  readonly pose: FacePose;
  readonly descriptor: readonly number[];
  readonly quality: PoseQuality;
}

/**
 * Capture rules the API sends. They come from the provider's face parameters (the turn limits
 * are `frontalUpToDegrees`, `minRotationDegrees` and `maxRotationDegrees`) and the backend's own
 * enrollment values, so they can be tuned without a new frontend release.
 */
export interface CaptureSettings {
  /** The engine the stored descriptors were made with. Capture is blocked if it differs. */
  readonly engine: FaceEngineVersion;
  /** Version of the face parameters these rules come from; it is sent back with the enrollment. */
  readonly parametersVersion: number;
  /** Minimum detection confidence, 0..1. */
  readonly minDetectionScore: number;
  /** Face width as a fraction of the frame width: closer or farther. */
  readonly faceWidth: NumberRange;
  /** Maximum distance of the face center from the frame center, as a fraction of the frame. */
  readonly maxCenterOffset: number;
  /** Average face luminance, 0..255. */
  readonly brightness: NumberRange;
  readonly minLandmarks: number;
  readonly frontalUpToDegrees: number;
  readonly minRotationDegrees: number;
  readonly maxRotationDegrees: number;
  /** Anti-fraud minimums, 0..1. Zero turns the check off. */
  readonly minReal: number;
  readonly minLive: number;
  /** Minimum similarity (0..100) of a side pose with the front pose of the same capture. */
  readonly minSelfSimilarity: number;
  /** Consecutive good frames needed before a pose is captured on its own. */
  readonly stableFrames: number;
}
