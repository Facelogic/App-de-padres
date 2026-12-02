// Shared with Administrador: change both.
/**
 * Face enrollment capture: image quality, pose and progress through the 3 poses.
 * Rules taken from MKB (asistenciasMKB_avanzado.html, "Enrolamiento multipose"), which already
 * worked in production. The limits are not constants: the API sends them (CaptureSettings).
 *
 * These checks only guide the person in front of the camera. The API repeats them before
 * storing the descriptors, and it is the API that compares them with other enrolled people.
 */
import {
  FACE_POSES,
  type CaptureSettings,
  type CapturedPose,
  type FaceBox,
  type FacePose,
  type FaceSample,
  type NumberRange,
} from './face-capture-model';
import { percent, plural } from './format';

/** Why a pose was not accepted, so the voice can say what to do (see face-guidance.ts). */
export type PoseCue =
  | 'no-angle'
  | 'face-camera'
  | 'turn-more'
  | 'turn-less'
  | 'other-side'
  | 'not-same-person'
  | 'no-descriptor';

export interface Verdict {
  readonly ok: boolean;
  readonly message: string;
  /** Only when it failed. */
  readonly cue?: PoseCue;
}

const pass = (message: string): Verdict => ({ ok: true, message });
const fail = (message: string, cue?: PoseCue): Verdict =>
  cue ? { ok: false, message, cue } : { ok: false, message };

// ---------- Image quality ----------

export type QualityCheckKey =
  'face' | 'detection' | 'distance' | 'centered' | 'lighting' | 'landmarks' | 'antiFraud';

export interface QualityCheck {
  readonly key: QualityCheckKey;
  readonly label: string;
  /** null: there is nothing to measure yet (no face in front of the camera). */
  readonly ok: boolean | null;
  readonly detail: string;
}

export interface FrameAssessment {
  /** The face being assessed: the largest one in the frame. */
  readonly face: FaceSample | null;
  readonly checks: readonly QualityCheck[];
  /** Every check passed. */
  readonly ok: boolean;
}

const CHECK_LABELS: Readonly<Record<QualityCheckKey, string>> = {
  face: 'Rostro detectado',
  detection: 'Confianza de detección',
  distance: 'Distancia correcta',
  centered: 'Rostro centrado',
  lighting: 'Iluminación',
  landmarks: 'Puntos faciales completos',
  antiFraud: 'Rostro real y en vivo',
};

const check = (key: QualityCheckKey, ok: boolean | null, detail: string): QualityCheck => ({
  key,
  label: CHECK_LABELS[key],
  ok,
  detail,
});

/** The checks while there is no face in front of the camera: nothing measured yet. */
export const NO_FACE_CHECKS: readonly QualityCheck[] = (
  Object.keys(CHECK_LABELS) as QualityCheckKey[]
).map((key) => check(key, null, '—'));

const area = (box: FaceBox): number => box.width * box.height;

/** Distance of the face center from the frame center, as a fraction of the frame. */
function centerOffset(box: FaceBox): number {
  return Math.max(Math.abs(box.x + box.width / 2 - 0.5), Math.abs(box.y + box.height / 2 - 0.5));
}

function distanceCheck(width: number, limits: NumberRange): QualityCheck {
  if (width < limits.min) return check('distance', false, 'Acércate un poco');
  if (width > limits.max) return check('distance', false, 'Aléjate un poco');
  return check('distance', true, 'Buena');
}

function lightingCheck(brightness: number | null, limits: NumberRange): QualityCheck {
  // The API checks it again; a browser that cannot read the pixels does not block the capture.
  if (brightness === null) return check('lighting', true, 'Sin medir');
  if (brightness < limits.min) return check('lighting', false, 'Muy oscuro: busca más luz');
  if (brightness > limits.max)
    return check('lighting', false, 'Muy brillante: evita la luz directa');
  return check('lighting', true, 'Buena');
}

function antiFraudCheck(face: FaceSample, s: CaptureSettings): QualityCheck {
  if (s.minReal <= 0 && s.minLive <= 0) return check('antiFraud', true, 'No se exige');
  if (face.real === null || face.live === null) {
    return check('antiFraud', false, 'No se pudo verificar');
  }
  const ok = face.real >= s.minReal && face.live >= s.minLive;
  return check('antiFraud', ok, ok ? 'Aprobado' : 'Usa tu rostro, no una foto ni una pantalla');
}

/** Assesses the faces of one camera frame against the capture settings. */
export function assessFrame(faces: readonly FaceSample[], s: CaptureSettings): FrameAssessment {
  const face = faces.reduce<FaceSample | null>(
    (largest, f) => (!largest || area(f.box) > area(largest.box) ? f : largest),
    null,
  );
  if (!face) {
    return { face: null, checks: NO_FACE_CHECKS, ok: false };
  }
  const single = faces.length === 1;
  const centered = centerOffset(face.box) <= s.maxCenterOffset;
  const checks = [
    check(
      'face',
      single,
      single ? '1 rostro' : `${plural(faces.length, 'rostro')}: debe haber una sola persona`,
    ),
    check('detection', face.detectionScore >= s.minDetectionScore, percent(face.detectionScore)),
    distanceCheck(face.box.width, s.faceWidth),
    check('centered', centered, centered ? 'Bien centrado' : 'Centra tu rostro en el óvalo'),
    lightingCheck(face.brightness, s.brightness),
    check('landmarks', face.landmarks >= s.minLandmarks, plural(face.landmarks, 'punto')),
    antiFraudCheck(face, s),
  ];
  return { face, checks, ok: checks.every((c) => c.ok === true) };
}

// ---------- Pose ----------

export type CapturedPoses = Readonly<Partial<Record<FacePose, CapturedPose>>>;

const degrees = (n: number): string => `${String(Math.round(n))}°`;

const OTHER_SIDE: Readonly<Record<'RIGHT' | 'LEFT', FacePose>> = { RIGHT: 'LEFT', LEFT: 'RIGHT' };

/**
 * Whether the head turn fits the pose being captured. Side poses do not depend on the sign of
 * the angle: depending on the camera the image may come mirrored, which would swap right and
 * left. Instead, the second side pose must be turned to the opposite side of the first one.
 */
export function checkPose(
  yaw: number | null,
  pose: FacePose,
  captured: CapturedPoses,
  s: CaptureSettings,
): Verdict {
  if (yaw === null) return fail('No se detecta la orientación del rostro', 'no-angle');
  const turn = Math.abs(yaw);
  if (pose === 'FRONT') {
    return turn <= s.frontalUpToDegrees
      ? pass(`De frente (${degrees(turn)})`)
      : fail(`Mira de frente a la cámara (giro de ${degrees(turn)})`, 'face-camera');
  }
  if (turn < s.minRotationDegrees) {
    return fail(
      `Gira un poco más la cabeza (${degrees(turn)} de ${degrees(s.minRotationDegrees)})`,
      'turn-more',
    );
  }
  if (turn > s.maxRotationDegrees) {
    return fail(`Demasiado de perfil (${degrees(turn)}): gira un poco menos`, 'turn-less');
  }
  const other = captured[OTHER_SIDE[pose]];
  if (other && Math.sign(other.quality.yaw) === Math.sign(yaw)) {
    return fail(
      'Giraste al mismo lado que en la otra pose: gira hacia el lado contrario',
      'other-side',
    );
  }
  return pass(`Giro correcto (${degrees(turn)})`);
}

/**
 * Whether a side pose belongs to the same person as the front pose of this capture
 * (`similarity` 0..100). It stops a capture where someone else stepped in front of the camera.
 */
export function checkSamePerson(similarity: number, s: CaptureSettings): Verdict {
  return similarity >= s.minSelfSimilarity
    ? pass('Coincide con la pose de frente')
    : fail(
        'No se parece a la pose de frente: frente a la cámara debe estar solo la persona que se enrola',
        'not-same-person',
      );
}

// ---------- Progress through the 3 poses ----------

export interface CaptureProgress {
  readonly poses: CapturedPoses;
  /** Good frames in a row for the current pose. */
  readonly streak: number;
  /** The best of those frames: it is the one kept when the streak is complete. */
  readonly best: CapturedPose | null;
}

export const NO_PROGRESS: CaptureProgress = { poses: {}, streak: 0, best: null };

/** The first pose still missing, or null when the 3 are captured. */
export const nextPose = (poses: CapturedPoses): FacePose | null =>
  FACE_POSES.find((p) => !poses[p]) ?? null;

export const capturedCount = (poses: CapturedPoses): number =>
  FACE_POSES.filter((p) => poses[p]).length;

/** The 3 poses in order, or null while one is missing. */
export function completePoses(poses: CapturedPoses): readonly CapturedPose[] | null {
  const list = FACE_POSES.map((p) => poses[p]).filter((p) => p !== undefined);
  return list.length === FACE_POSES.length ? list : null;
}

/**
 * Adds one analyzed frame. `candidate` is the pose the frame would capture, or null when it
 * failed a check. After `stableFrames` good frames in a row, the best of them is kept.
 */
export function recordFrame(
  progress: CaptureProgress,
  candidate: CapturedPose | null,
  stableFrames: number,
): CaptureProgress {
  if (!candidate || candidate.pose !== nextPose(progress.poses)) {
    return progress.streak === 0 ? progress : { ...progress, streak: 0, best: null };
  }
  const best =
    progress.best && progress.best.quality.detectionScore >= candidate.quality.detectionScore
      ? progress.best
      : candidate;
  const streak = progress.streak + 1;
  if (streak < stableFrames) return { ...progress, streak, best };
  return { poses: { ...progress.poses, [best.pose]: best }, streak: 0, best: null };
}

/** Discards the last captured pose so it is captured again. */
export function undoLastPose(progress: CaptureProgress): CaptureProgress {
  const last = FACE_POSES.findLast((p) => progress.poses[p]);
  if (!last) return NO_PROGRESS;
  const poses = Object.fromEntries(
    FACE_POSES.filter((p) => p !== last && progress.poses[p]).map((p) => [p, progress.poses[p]]),
  ) as CapturedPoses;
  return { poses, streak: 0, best: null };
}

/** Discards one captured pose so only that one is taken again. */
export function discardPose(progress: CaptureProgress, pose: FacePose): CaptureProgress {
  return { poses: { ...progress.poses, [pose]: undefined }, streak: 0, best: null };
}
