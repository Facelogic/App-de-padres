// Shared with Administrador: change both.
/**
 * Spoken guidance for the face enrollment: what the voice says for each pose and how it
 * corrects the person in front of the camera.
 *
 * Right and left: the image may come mirrored, so the angle alone does not tell the sides
 * apart (see `checkPose`). The voice asks for the right side first, and the side the person
 * turns to then is their right; from there "the other side" is their left. So the voice is
 * always right about the sides, whatever the camera does.
 */
import type { FacePose } from './face-capture-model';
import type { FrameAssessment, QualityCheckKey, Verdict } from './face-capture';

export interface Guidance {
  /** Identifies the instruction, so the voice does not repeat it on every frame. */
  readonly key: string;
  readonly text: string;
  /** Said again after a while if the person still has not done it. */
  readonly repeat: boolean;
}

const SIDE: Readonly<Record<FacePose, string>> = { FRONT: '', RIGHT: 'derecha', LEFT: 'izquierda' };
/** "Tu lado derecho": the side as a noun. */
const SIDE_NOUN: Readonly<Record<FacePose, string>> = {
  FRONT: '',
  RIGHT: 'derecho',
  LEFT: 'izquierdo',
};

/** What the voice says when a pose starts, or when the 3 are captured (`pose` null). */
export function poseInstruction(pose: FacePose | null): Guidance {
  if (!pose) return { key: 'done', text: 'Listo. Las tres poses están capturadas.', repeat: false };
  if (pose === 'FRONT')
    return { key: 'pose:FRONT', text: 'Mira de frente a la cámara.', repeat: false };
  return {
    key: `pose:${pose}`,
    text: `Ahora gira la cabeza un poco hacia tu ${SIDE[pose]}, sin mover los hombros.`,
    repeat: false,
  };
}

/** Quality problems the person can fix, in the order they are corrected. */
const FIXABLE: readonly QualityCheckKey[] = [
  'face',
  'distance',
  'centered',
  'lighting',
  'antiFraud',
];

const QUALITY_TEXT: Readonly<Partial<Record<QualityCheckKey, string>>> = {
  face: 'Debe haber una sola persona frente a la cámara.',
  centered: 'Centra tu rostro en el óvalo.',
  antiFraud: 'Usa tu rostro, no una foto ni una pantalla.',
};

function poseCorrection(verdict: Verdict, pose: FacePose): string | null {
  const side = SIDE[pose];
  const other = pose === 'LEFT' ? SIDE_NOUN.RIGHT : SIDE_NOUN.LEFT;
  switch (verdict.cue) {
    case 'face-camera':
      return 'Mira de frente a la cámara.';
    case 'turn-more':
      return pose === 'FRONT' ? null : `Gira un poco más hacia tu ${side}.`;
    case 'turn-less':
      return 'Gira un poco menos, vuelve un poco hacia el frente.';
    case 'other-side':
      return `Ese es tu lado ${other}. Gira hacia tu ${side}.`;
    case 'not-same-person':
      return 'Frente a la cámara debe estar solo la persona que se enrola.';
    case 'no-descriptor':
      return 'Busca un poco más de luz.';
    case 'no-angle':
    case undefined:
      return null;
  }
}

/**
 * What the voice says about the last analyzed frame: the first thing to fix, or "hold still"
 * when everything is fine and the pose is about to be captured. Null when there is nothing to say.
 */
export function frameGuidance(
  assessment: FrameAssessment,
  verdict: Verdict | null,
  pose: FacePose | null,
): Guidance | null {
  if (!pose) return null;
  if (!assessment.face) {
    return { key: 'no-face', text: 'Colócate frente a la cámara.', repeat: true };
  }
  const problem = FIXABLE.map((k) =>
    assessment.checks.find((c) => c.key === k && c.ok === false),
  ).find(Boolean);
  if (problem) {
    const text = QUALITY_TEXT[problem.key] ?? `${problem.detail}.`;
    return { key: `${problem.key}:${problem.detail}`, text, repeat: true };
  }
  if (verdict && !verdict.ok) {
    const text = poseCorrection(verdict, pose);
    return text ? { key: `${pose}:${verdict.cue ?? ''}`, text, repeat: true } : null;
  }
  if (assessment.ok && verdict?.ok)
    return { key: 'hold', text: 'Muy bien, quédate así.', repeat: false };
  return null;
}
