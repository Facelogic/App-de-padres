/** What the app needs from the outside. The demo implements the gateways; later, the real API. */
import type {
  CaptureSettings,
  CapturedPose,
  FaceEngineVersion,
  FacePose,
  FaceSample,
} from '@/domain/face/face-capture-model';
import type { FaceConsent } from '@/domain/face/face-registration';
import type { FamilyDay, Profile } from '@/domain/family/family';
import type { DeviceProgress, Platform } from '@/domain/onboarding/onboarding';
import type { Instant } from '@/domain/time/time';
import type { Result } from '../shared/result';

export interface Clock {
  now(): Instant;
}

export type EntryError =
  { readonly kind: 'WRONG' } | { readonly kind: 'LOCKED'; readonly minutes: number };

export interface SessionInfo {
  readonly pinCreated: boolean;
  readonly profile: Profile;
}

export interface AccountGateway {
  /** The open session, or null. */
  current(): Promise<SessionInfo | null>;
  /** The invitation works once. */
  redeemInvitation(dni: string, code: string): Promise<Result<SessionInfo, EntryError>>;
  createPin(pin: string): Promise<void>;
  signIn(dni: string, pin: string): Promise<Result<SessionInfo, EntryError>>;
  signOut(): Promise<void>;
}

export interface FamilyGateway {
  today(): Promise<FamilyDay>;
  /** "Todo bien", or "Sí conozco a esta persona" after a report. */
  confirmPickup(id: string): Promise<void>;
  /** "No reconozco a esta persona": the school gets an urgent alert. */
  reportPickup(id: string): Promise<void>;
  markAttemptSeen(id: string): Promise<void>;
  /** "Ya voy en camino" */
  answerReminder(id: string): Promise<void>;
  /** Something changed (a notice arrived). Returns how to stop listening. */
  subscribe(listener: () => void): () => void;
}

/** JPEG data URLs, only in memory. */
export type PosePhotos = Readonly<Partial<Record<FacePose, string>>>;

export interface FaceSubmission {
  readonly consent: FaceConsent;
  readonly engine: FaceEngineVersion;
  readonly parametersVersion: number;
  readonly poses: readonly CapturedPose[];
  readonly photos: PosePhotos;
}

export interface FaceGateway {
  captureSettings(): Promise<CaptureSettings>;
  submit(submission: FaceSubmission): Promise<void>;
  /** The photos sent, while they are available. */
  photos(): Promise<PosePhotos>;
  erase(): Promise<void>;
}

export type FaceFrame = HTMLVideoElement;

export interface FaceEngine {
  readonly version: FaceEngineVersion;
  load(): Promise<void>;
  detect(frame: FaceFrame): Promise<readonly FaceSample[]>;
  /** 0..100 */
  similarity(a: readonly number[], b: readonly number[]): number;
}

export type NoticePermission = 'granted' | 'denied' | 'default' | 'unsupported';

export interface DeviceNotice {
  readonly title: string;
  readonly body: string;
  /** Path inside the app. */
  readonly url: string;
  readonly tag: string;
}

export interface Notifier {
  permission(): NoticePermission;
  request(): Promise<NoticePermission>;
  /** With a delay the service worker shows it, so the phone can be locked meanwhile. */
  show(notice: DeviceNotice, delaySeconds?: number): Promise<void>;
}

export interface Installer {
  readonly platform: Platform;
  isStandalone(): boolean;
  /** The browser offers its own install dialog. */
  canPrompt(): boolean;
  prompt(): Promise<boolean>;
  subscribe(listener: () => void): () => void;
}

export interface DeviceStore {
  /** DNI of the last person who entered on this device. */
  lastDni(): string | null;
  rememberDni(dni: string | null): void;
  progress(guardianId: string): DeviceProgress;
  saveProgress(guardianId: string, progress: DeviceProgress): void;
  browserAccepted(): boolean;
  acceptBrowser(): void;
}
