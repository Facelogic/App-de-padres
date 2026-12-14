import { describe, expect, it } from 'vitest';
import type { FaceStatus } from '@/domain/face/face-registration';
import type { Profile } from '@/domain/family/family';
import {
  NO_DEVICE_PROGRESS,
  nextStep,
  numberedSteps,
  type Situation,
} from '@/domain/onboarding/onboarding';

const profile = (status: FaceStatus) => ({ face: { status } }) as unknown as Profile;
const base: Situation = {
  standalone: false,
  signInFirst: false,
  profile: null,
  progress: NO_DEVICE_PROGRESS,
};
const all = { installAnswered: true, noticesAnswered: true, faceAnswered: false };

describe('first entry', () => {
  it('starts with the invitation, or the sign-in when asked or known', () => {
    expect(nextStep(base)).toBe('INVITATION');
    expect(nextStep({ ...base, signInFirst: true })).toBe('SIGN_IN');
  });
  it('goes install, notices, face, home', () => {
    const p = profile('NOT_REGISTERED');
    expect(nextStep({ ...base, profile: p })).toBe('INSTALL');
    expect(nextStep({ ...base, profile: p, progress: { ...all, noticesAnswered: false } })).toBe(
      'NOTICES',
    );
    expect(nextStep({ ...base, profile: p, progress: all })).toBe('FACE');
    expect(nextStep({ ...base, profile: p, progress: { ...all, faceAnswered: true } })).toBe(
      'HOME',
    );
  });
  it('skips installing in the installed app, and the face when it is registered', () => {
    expect(
      nextStep({
        ...base,
        standalone: true,
        profile: profile('ACTIVE'),
        progress: { ...all, installAnswered: false },
      }),
    ).toBe('HOME');
  });
  it('numbers only the steps of this device', () => {
    expect(numberedSteps(false, true)).toEqual(['INSTALL', 'NOTICES', 'FACE']);
    expect(numberedSteps(true, false)).toEqual(['NOTICES']);
  });
});
