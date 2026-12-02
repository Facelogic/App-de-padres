import { describe, expect, it } from 'vitest';
import {
  nextStep,
  numberedSteps,
  NO_DEVICE_PROGRESS,
  type Situation,
} from '@/domain/onboarding/onboarding';
import type { FaceStatus } from '@/domain/face/face-registration';
import type { Profile } from '@/domain/family/family';

const session = (status: FaceStatus, pinCreated = true) => ({
  pinCreated,
  profile: { face: { status, submittedAt: null, rejectedReason: null } } as unknown as Profile,
});
const base: Situation = {
  platform: 'android',
  standalone: false,
  browserAccepted: false,
  knownDevice: false,
  session: null,
  progress: NO_DEVICE_PROGRESS,
};
const all = { installAnswered: true, noticesAnswered: true, faceAnswered: false };

describe('first entry', () => {
  it('installs before the code on iPhone, and only there', () => {
    expect(nextStep({ ...base, platform: 'ios' })).toBe('INSTALL_FIRST');
    expect(nextStep({ ...base, platform: 'ios', standalone: true })).toBe('INVITATION');
    expect(nextStep(base)).toBe('INVITATION');
  });
  it('asks for the PIN on a known device', () => {
    expect(nextStep({ ...base, knownDevice: true })).toBe('SIGN_IN');
  });
  it('goes PIN, install, notices, face, home', () => {
    const s = session('NOT_REGISTERED');
    expect(nextStep({ ...base, session: session('NOT_REGISTERED', false) })).toBe('CREATE_PIN');
    expect(nextStep({ ...base, session: s })).toBe('INSTALL');
    expect(nextStep({ ...base, session: s, progress: { ...all, noticesAnswered: false } })).toBe(
      'NOTICES',
    );
    expect(nextStep({ ...base, session: s, progress: all })).toBe('FACE');
    expect(nextStep({ ...base, session: s, progress: { ...all, faceAnswered: true } })).toBe(
      'HOME',
    );
  });
  it('skips the face when it is registered already', () => {
    expect(nextStep({ ...base, session: session('ACTIVE'), progress: all })).toBe('HOME');
    expect(nextStep({ ...base, session: session('IN_REVIEW'), progress: all })).toBe('HOME');
  });
  it('numbers only the steps of this device', () => {
    expect(numberedSteps(base, true)).toHaveLength(4);
    expect(numberedSteps({ ...base, standalone: true }, false)).toEqual(['CREATE_PIN', 'NOTICES']);
  });
});
