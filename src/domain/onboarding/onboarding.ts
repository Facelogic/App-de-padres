/**
 * The first entry, step by step. Without a session: the invitation (first time) or the
 * sign-in. With one: install, notices and face, each answered once on this device.
 */
import { needsRegistration } from '../face/face-registration';
import type { Profile } from '../family/family';

export type Platform = 'ios' | 'android' | 'other';

export type Step = 'INVITATION' | 'SIGN_IN' | 'INSTALL' | 'NOTICES' | 'FACE' | 'HOME';

/** What this device remembers of the first entry, per guardian. */
export interface DeviceProgress {
  readonly installAnswered: boolean;
  readonly noticesAnswered: boolean;
  readonly faceAnswered: boolean;
}

export const NO_DEVICE_PROGRESS: DeviceProgress = {
  installAnswered: false,
  noticesAnswered: false,
  faceAnswered: false,
};

export interface Situation {
  readonly standalone: boolean;
  /** Someone already entered on this device, or the parent asked for the sign-in. */
  readonly signInFirst: boolean;
  readonly profile: Profile | null;
  readonly progress: DeviceProgress;
}

export function nextStep(s: Situation): Step {
  if (!s.profile) return s.signInFirst ? 'SIGN_IN' : 'INVITATION';
  if (!s.standalone && !s.progress.installAnswered) return 'INSTALL';
  if (!s.progress.noticesAnswered) return 'NOTICES';
  if (needsRegistration(s.profile.face) && !s.progress.faceAnswered) return 'FACE';
  return 'HOME';
}

/** The numbered steps of this device: "Paso 2 de 3". */
export function numberedSteps(standalone: boolean, withFace: boolean): readonly Step[] {
  return [
    ...(standalone ? [] : (['INSTALL'] as const)),
    'NOTICES',
    ...(withFace ? (['FACE'] as const) : []),
  ];
}
