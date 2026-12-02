/**
 * The first entry, step by step. On iPhone the app is installed BEFORE using the invitation:
 * Safari and the installed app do not share their storage, so a session opened in Safari would
 * be missing when the app is opened from its icon.
 */
import { needsRegistration } from '../face/face-registration';
import type { Profile } from '../family/family';

export type Platform = 'ios' | 'android' | 'other';

export type Step =
  | 'INSTALL_FIRST'
  | 'INVITATION'
  | 'SIGN_IN'
  | 'CREATE_PIN'
  | 'INSTALL'
  | 'NOTICES'
  | 'FACE'
  | 'HOME';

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
  readonly platform: Platform;
  readonly standalone: boolean;
  /** iPhone only: the parent chose to go on in the browser. */
  readonly browserAccepted: boolean;
  /** Someone already entered on this device, so it asks for the PIN. */
  readonly knownDevice: boolean;
  readonly session: { readonly pinCreated: boolean; readonly profile: Profile } | null;
  readonly progress: DeviceProgress;
}

const installsAfterEntry = (s: Pick<Situation, 'platform' | 'standalone'>) =>
  s.platform !== 'ios' && !s.standalone;

export function nextStep(s: Situation): Step {
  if (!s.session) {
    if (s.platform === 'ios' && !s.standalone && !s.browserAccepted) return 'INSTALL_FIRST';
    return s.knownDevice ? 'SIGN_IN' : 'INVITATION';
  }
  if (!s.session.pinCreated) return 'CREATE_PIN';
  if (installsAfterEntry(s) && !s.progress.installAnswered) return 'INSTALL';
  if (!s.progress.noticesAnswered) return 'NOTICES';
  if (needsRegistration(s.session.profile.face) && !s.progress.faceAnswered) return 'FACE';
  return 'HOME';
}

/** The numbered steps of this device: "Paso 2 de 4". */
export function numberedSteps(
  s: Pick<Situation, 'platform' | 'standalone'>,
  withFace: boolean,
): readonly Step[] {
  return [
    'CREATE_PIN',
    ...(installsAfterEntry(s) ? (['INSTALL'] as const) : []),
    'NOTICES',
    ...(withFace ? (['FACE'] as const) : []),
  ];
}
