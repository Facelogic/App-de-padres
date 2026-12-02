/** The app's state (session and first-entry progress) and its use cases, for the screens. */
import {
  NO_DEVICE_PROGRESS,
  nextStep,
  type DeviceProgress,
  type Step,
} from '@/domain/onboarding/onboarding';
import { faceRegistration } from './face/face-registration';
import type {
  AccountGateway,
  Clock,
  DeviceStore,
  EntryError,
  FaceEngine,
  FaceGateway,
  FamilyGateway,
  Installer,
  Notifier,
  SessionInfo,
} from './ports';
import type { Result } from './shared/result';

export interface Ports {
  readonly account: AccountGateway;
  readonly family: FamilyGateway;
  readonly faces: FaceGateway;
  readonly engine: FaceEngine;
  readonly notifier: Notifier;
  readonly installer: Installer;
  readonly device: DeviceStore;
  readonly clock: Clock;
}

export interface AppState {
  readonly loading: boolean;
  readonly failed: boolean;
  readonly session: SessionInfo | null;
  readonly step: Step;
}

export function createParentsApp(ports: Ports) {
  const { account, device, installer } = ports;
  let state: AppState = { loading: true, failed: false, session: null, step: 'INVITATION' };
  const listeners = new Set<() => void>();

  const progressOf = (s: SessionInfo | null) =>
    s ? device.progress(s.profile.guardianId) : NO_DEVICE_PROGRESS;

  function set(session: SessionInfo | null, failed = false) {
    const step = nextStep({
      platform: installer.platform,
      standalone: installer.isStandalone(),
      browserAccepted: device.browserAccepted(),
      knownDevice: device.lastDni() !== null,
      session,
      progress: progressOf(session),
    });
    state = { loading: false, failed, session, step };
    listeners.forEach((listener) => listener());
  }

  async function refresh() {
    try {
      set(await account.current());
    } catch {
      set(state.session, true);
    }
  }

  async function enter(attempt: Promise<Result<SessionInfo, EntryError>>) {
    const result = await attempt;
    if (!result.ok) return result.error;
    device.rememberDni(result.value.profile.dni);
    set(result.value);
    return null;
  }

  installer.subscribe(() => {
    if (!state.loading) set(state.session);
  });

  return {
    ports,
    face: faceRegistration(ports.engine, ports.faces, ports.clock),
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    refresh,
    redeemInvitation: (dni: string, code: string) => enter(account.redeemInvitation(dni, code)),
    signIn: (dni: string, pin: string) => enter(account.signIn(dni, pin)),
    async createPin(pin: string) {
      await account.createPin(pin);
      await refresh();
    },
    async signOut() {
      await account.signOut();
      set(null);
    },
    /** The invitation is used instead of the PIN, or another person uses this phone. */
    forgetDevice() {
      device.rememberDni(null);
      set(null);
    },
    /** The parent already has a PIN: another phone, or the app just installed on iPhone. */
    usePin(dni: string) {
      device.rememberDni(dni);
      set(null);
    },
    acceptBrowser() {
      device.acceptBrowser();
      set(state.session);
    },
    /** A step of the first entry was done or skipped on this device. */
    answer(change: Partial<DeviceProgress>) {
      const { session } = state;
      if (!session) return;
      device.saveProgress(session.profile.guardianId, { ...progressOf(session), ...change });
      set(session);
    },
  };
}

export type ParentsApp = ReturnType<typeof createParentsApp>;
