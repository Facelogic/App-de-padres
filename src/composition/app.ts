/** The composition root: which adapter plays each port. */
import { browserInstaller } from '@/adapters/driven/device/browser-installer';
import { browserNotifier } from '@/adapters/driven/device/browser-notifier';
import { demoBackend, type DemoControls } from '@/adapters/driven/demo/demo-backend';
import { demoFaceEngine } from '@/adapters/driven/face/demo-face-engine';
import { humanFaceEngine } from '@/adapters/driven/face/human-face-engine';
import { localDeviceStore } from '@/adapters/driven/storage/local-device-store';
import { createParentsApp, type ParentsApp } from '@/application/parents-app';

const clock = { now: () => Date.now() };
const notifier = browserNotifier();
const backend = demoBackend(window.localStorage, clock, notifier);

export const app: ParentsApp = createParentsApp({
  account: backend.account,
  family: backend.family,
  faces: backend.faces,
  engine: import.meta.env.VITE_DEMO_FACE === 'true' ? demoFaceEngine() : humanFaceEngine(),
  notifier,
  installer: browserInstaller(window),
  device: localDeviceStore(window.localStorage),
  clock,
});

/** The demo panel's controls; null when it is hidden. */
export const demo: DemoControls | null =
  import.meta.env.VITE_SIMULATOR === 'false' ? null : backend.controls;
