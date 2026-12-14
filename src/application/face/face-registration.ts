/**
 * Face registration from the parent's phone: the engine finds the face and computes its
 * descriptor, and the domain rules check image and pose. The server repeats the checks.
 */
import {
  assessFrame,
  checkPose,
  checkSamePerson,
  completePoses,
  nextPose,
  type CapturedPoses,
  type FrameAssessment,
  type Verdict,
} from '@/domain/face/face-capture';
import type {
  CaptureSettings,
  CapturedPose,
  FaceEngineVersion,
  FacePose,
  FaceSample,
} from '@/domain/face/face-capture-model';
import { qualityScore } from '@/domain/face/quality';
import type { AccountGateway, FaceEngine, FaceFrame, FaceGateway } from '../ports';

export interface FrameReport {
  readonly assessment: FrameAssessment;
  /** 0..100 */
  readonly quality: number;
  /** Whether the head fits the pose being captured. */
  readonly pose: Verdict | null;
  /** The pose this frame would capture, or null when it failed a check. */
  readonly candidate: CapturedPose | null;
}

const sameEngine = (a: FaceEngineVersion, b: FaceEngineVersion) =>
  a.name === b.name && a.version === b.version;

function candidateOf(face: FaceSample, pose: FacePose): CapturedPose | null {
  if (!face.descriptor || face.yaw === null) return null;
  return {
    pose,
    descriptor: face.descriptor,
    quality: {
      detectionScore: face.detectionScore,
      yaw: face.yaw,
      faceWidth: face.box.width,
      brightness: face.brightness,
      real: face.real,
      live: face.live,
    },
  };
}

export function faceRegistration(engine: FaceEngine, faces: FaceGateway, account: AccountGateway) {
  function poseVerdict(
    face: FaceSample,
    pose: FacePose,
    poses: CapturedPoses,
    s: CaptureSettings,
  ): Verdict {
    const turn = checkPose(face.yaw, pose, poses, s);
    if (!turn.ok) return turn;
    if (!face.descriptor) {
      return { ok: false, message: 'Busca un poco más de luz', cue: 'no-descriptor' };
    }
    // Any captured pose serves to compare, so repeating the front one is checked too.
    const reference = poses.FRONT ?? poses.RIGHT ?? poses.LEFT;
    if (!reference) return turn;
    const same = checkSamePerson(engine.similarity(face.descriptor, reference.descriptor), s);
    return same.ok ? turn : same;
  }

  return {
    async prepare(): Promise<CaptureSettings> {
      const settings = await faces.captureSettings();
      if (!sameEngine(settings.engine, engine.version)) {
        throw new Error('The server expects another face engine.');
      }
      await engine.load();
      return settings;
    },

    /** Analyzes one camera frame for the pose that is missing. */
    async analyze(
      frame: FaceFrame,
      poses: CapturedPoses,
      settings: CaptureSettings,
    ): Promise<FrameReport> {
      const assessment = assessFrame(await engine.detect(frame), settings);
      const quality = qualityScore(assessment, settings);
      const pose = nextPose(poses);
      const { face } = assessment;
      if (!face || !pose) return { assessment, quality, pose: null, candidate: null };
      const verdict = poseVerdict(face, pose, poses, settings);
      const candidate = assessment.ok && verdict.ok ? candidateOf(face, pose) : null;
      return { assessment, quality, pose: verdict, candidate };
    },

    /** The lowest similarity (0..100) of the side poses with the front one. */
    agreement({ FRONT, RIGHT, LEFT }: CapturedPoses): number | null {
      if (!FRONT || !RIGHT || !LEFT) return null;
      return Math.min(
        ...[RIGHT, LEFT].map((p) => engine.similarity(p.descriptor, FRONT.descriptor)),
      );
    },

    /** Saves the consents first: the backend needs the biometric one to take the face. */
    async submit(
      poses: CapturedPoses,
      imageUse: boolean,
      settings: CaptureSettings,
    ): Promise<void> {
      const complete = completePoses(poses);
      if (!complete) throw new Error('A pose is missing.');
      await account.updateConsents({ biometric: true, imageUse });
      await faces.submit({
        engine: engine.version,
        parametersVersion: settings.parametersVersion,
        poses: complete,
      });
    },

    /** Withdrawing the consent deletes the face and its templates. */
    erase: () => account.updateConsents({ biometric: false }),
  };
}
