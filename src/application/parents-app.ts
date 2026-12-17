/** The app's state (session and first-entry progress) and its use cases, for the screens. */
import {
  NO_DEVICE_PROGRESS,
  nextStep,
  type DeviceProgress,
  type Step,
} from '@/domain/onboarding/onboarding';
import type { Profile } from '@/domain/family/family';
import { faceRegistration } from './face/face-registration';
import type {
  AccountError,
  AccountGateway,
  Clock,
  CodesGateway,
  DeviceStore,
  FaceEngine,
  FaceGateway,
  FamilyGateway,
  HistoryGateway,
  Installer,
  Invitation,
  MessagesGateway,
  Notifier,
  PeopleGateway,
  PersonalDetails,
  ResetError,
  ResetLink,
  SignInError,
} from './ports';
import { SessionExpiredError } from './shared/errors';

export interface Ports {
  readonly account: AccountGateway;
  readonly family: FamilyGateway;
  readonly faces: FaceGateway;
  readonly people: PeopleGateway;
  readonly codes: CodesGateway;
  readonly messages: MessagesGateway;
  readonly history: HistoryGateway;
  readonly engine: FaceEngine;
  readonly notifier: Notifier;
  readonly installer: Installer;
  readonly device: DeviceStore;
  readonly clock: Clock;
}

export interface AppState {
  readonly loading: boolean;
  readonly failed: boolean;
  readonly profile: Profile | null;
  readonly step: Step;
}

export function createParentsApp(ports: Ports) {
  const { account, device, installer } = ports;
  let state: AppState = { loading: true, failed: false, profile: null, step: 'INVITATION' };
  let signInAsked = false;
  const listeners = new Set<() => void>();

  const progressOf = (p: Profile | null) =>
    p ? device.progress(p.guardianId) : NO_DEVICE_PROGRESS;

  function set(profile: Profile | null, failed = false) {
    const step = nextStep({
      standalone: installer.isStandalone(),
      signInFirst: signInAsked || device.lastEmail() !== null,
      profile,
      progress: progressOf(profile),
    });
    state = { loading: false, failed, profile, step };
    listeners.forEach((listener) => listener());
  }

  async function refresh() {
    try {
      set(await account.current());
    } catch (e) {
      if (e instanceof SessionExpiredError) set(null);
      else set(state.profile, true);
    }
  }

  async function signIn(email: string, password: string): Promise<SignInError | null> {
    const result = await account.signIn(email.trim(), password);
    if (!result.ok) return result.error;
    device.rememberEmail(result.value.email);
    set(result.value);
    return null;
  }

  installer.subscribe(() => {
    if (!state.loading) set(state.profile);
  });

  return {
    ports,
    face: faceRegistration(ports.engine, ports.faces, account),
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    refresh,
    validateInvitation: (document: string, code: string) =>
      account.validateInvitation(document, code),
    /** Creates the account and enters with it at once. */
    async createAccount(invitation: Invitation, password: string): Promise<AccountError | null> {
      const created = await account.createAccount(invitation, password);
      if (!created.ok) return created.error;
      const failure = await signIn(invitation.email, password);
      return failure ? 'WRONG' : null;
    },
    signIn,
    forgotPassword: (email: string) => account.forgotPassword(email),
    validateResetLink: (token: string) => account.validateResetLink(token),
    /**
     * Changes the password and enters with it. The change closes every session of the account
     * (this one too); if entering fails, the sign-in waits with the email filled.
     */
    async resetPassword(link: ResetLink, password: string): Promise<ResetError | null> {
      const changed = await account.resetPassword(link, password);
      if (!changed.ok) return changed.error;
      device.rememberEmail(link.email);
      signInAsked = true;
      const failure = await signIn(link.email, password).catch(() => 'WRONG' as const);
      if (failure) set(null);
      return null;
    },
    async signOut() {
      await account.signOut();
      set(null);
    },
    /** Changing the email changes the sign-in too: this device remembers the new one. */
    async updateDetails(details: PersonalDetails) {
      const result = await account.updateDetails(details);
      if (result.ok) {
        device.rememberEmail(result.value.email);
        set(result.value);
      }
      return result;
    },
    /** "Ya tengo cuenta" / "Tengo un código". */
    showSignIn(show: boolean) {
      signInAsked = show;
      if (!show) device.rememberEmail(null);
      set(null);
    },
    /** A step of the first entry was done or skipped on this device. */
    answer(change: Partial<DeviceProgress>) {
      const { profile } = state;
      if (!profile) return;
      device.saveProgress(profile.guardianId, { ...progressOf(profile), ...change });
      set(profile);
    },
  };
}

export type ParentsApp = ReturnType<typeof createParentsApp>;
