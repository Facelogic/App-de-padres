/**
 * The composition root: which adapter plays each port.
 * - With `VITE_API_URL`, the real API; without it, the demo backend inside the browser.
 * - With the API, allowing notices also subscribes the device to Web Push.
 */
import { browserInstaller } from '@/adapters/driven/device/browser-installer';
import { browserNotifier } from '@/adapters/driven/device/browser-notifier';
import { pushingNotifier } from '@/adapters/driven/device/web-push';
import { demoBackend, type DemoControls } from '@/adapters/driven/demo/demo-backend';
import { demoFaceEngine } from '@/adapters/driven/face/demo-face-engine';
import { humanFaceEngine } from '@/adapters/driven/face/human-face-engine';
import { fetchApiClient } from '@/adapters/driven/http/api-client';
import { httpGateways } from '@/adapters/driven/http/http-gateways';
import { localDeviceStore } from '@/adapters/driven/storage/local-device-store';
import { createParentsApp, type ParentsApp } from '@/application/parents-app';

const apiUrl = import.meta.env.VITE_API_URL?.trim() ?? '';
const storage = window.localStorage;
const clock = { now: () => Date.now() };
const deviceNotifier = browserNotifier();
const http = apiUrl ? httpGateways(fetchApiClient(apiUrl), storage) : null;
const backend = http ?? demoBackend(storage, clock, deviceNotifier);
const notifier = http ? pushingNotifier(deviceNotifier, http.push) : deviceNotifier;

export const app: ParentsApp = createParentsApp({
  account: backend.account,
  family: backend.family,
  faces: backend.faces,
  people: backend.people,
  codes: backend.codes,
  messages: backend.messages,
  history: backend.history,
  engine: import.meta.env.VITE_DEMO_FACE === 'true' ? demoFaceEngine() : humanFaceEngine(),
  notifier,
  installer: browserInstaller(window),
  device: localDeviceStore(storage),
  clock,
});

/** The demo panel's controls; null with the real API or when it is hidden. */
export const demo: DemoControls | null =
  'controls' in backend && import.meta.env.VITE_SIMULATOR !== 'false' ? backend.controls : null;
