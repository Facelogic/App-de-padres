import { describe, expect, it } from 'vitest';
import { demoFaceEngine } from '@/adapters/driven/face/demo-face-engine';
import { faceRegistration } from '@/application/face/face-registration';
import type { FaceEngine, FaceGateway } from '@/application/ports';
import {
  assessFrame,
  discardPose,
  nextPose,
  NO_PROGRESS,
  recordFrame,
} from '@/domain/face/face-capture';
import type { CaptureSettings, FaceSample } from '@/domain/face/face-capture-model';
import { CAPTURE_QUALITY, qualityScore } from '@/domain/face/quality';
import { pinProblem } from '@/domain/security/credentials';

const settings: CaptureSettings = {
  engine: { name: 'human', version: '3.3.6' },
  parametersVersion: 1,
  minDetectionScore: 0.65,
  faceWidth: { min: 0.22, max: 0.78 },
  maxCenterOffset: 0.14,
  brightness: { min: 55, max: 225 },
  minLandmarks: 468,
  frontalUpToDegrees: 8,
  minRotationDegrees: 12,
  maxRotationDegrees: 35,
  minReal: 0.3,
  minLive: 0.3,
  minSelfSimilarity: 50,
  stableFrames: 3,
};
const face: FaceSample = {
  detectionScore: 0.93,
  box: { x: 0.3, y: 0.2, width: 0.4, height: 0.6 },
  yaw: 2,
  landmarks: 468,
  brightness: 130,
  real: 0.9,
  live: 0.9,
  descriptor: [1],
};
const score = (f: FaceSample) => qualityScore(assessFrame([f], settings), settings);

describe('quality', () => {
  it('reaches 82 exactly when every check passes', () => {
    expect(score({ ...face, detectionScore: 0.65 })).toBe(CAPTURE_QUALITY);
    expect(score(face)).toBeGreaterThan(CAPTURE_QUALITY);
    expect(score({ ...face, detectionScore: 1, brightness: 30 })).toBeLessThan(CAPTURE_QUALITY);
    expect(qualityScore(assessFrame([], settings), settings)).toBe(0);
  });
});

describe('capture', () => {
  it('goes through the 3 poses, and can repeat one', async () => {
    const engine = demoFaceEngine();
    const use = faceRegistration(engine, {} as FaceGateway, { now: () => 0 });
    let progress = NO_PROGRESS;
    for (let i = 0; i < 60 && nextPose(progress.poses); i++) {
      const r = await use.analyze({} as HTMLVideoElement, progress.poses, settings);
      progress = recordFrame(progress, r.candidate, settings.stableFrames);
    }
    expect(nextPose(progress.poses)).toBeNull();
    const again = discardPose(progress, 'RIGHT');
    expect(nextPose(again.poses)).toBe('RIGHT');
    expect(again.poses.LEFT).toBeDefined();
  }, 15_000);

  it('refuses another person when the front pose is repeated', async () => {
    const other: FaceEngine = {
      version: settings.engine,
      load: async () => {},
      detect: async () => [face],
      similarity: () => 20,
    };
    const use = faceRegistration(other, {} as FaceGateway, { now: () => 0 });
    const quality = {
      detectionScore: 0.9,
      yaw: 18,
      faceWidth: 0.4,
      brightness: 120,
      real: 1,
      live: 1,
    };
    const poses = { RIGHT: { pose: 'RIGHT' as const, descriptor: [0], quality } };
    const r = await use.analyze({} as HTMLVideoElement, poses, settings);
    expect(r.candidate).toBeNull();
    expect(r.pose?.cue).toBe('not-same-person');
  });
});

describe('PIN', () => {
  it('refuses the ones anybody would guess', () => {
    for (const pin of ['111111', '123456', '654321', '415287']) {
      expect(pinProblem(pin, '41528736')).toBe('TOO_EASY');
    }
    expect(pinProblem('12345', '41528736')).toBe('MALFORMED');
    expect(pinProblem('739152', '41528736')).toBeNull();
  });
});
