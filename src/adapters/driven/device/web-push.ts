/**
 * Web Push with the real API (backend docs/portal-padres.md §8): the device subscribes with the
 * server's VAPID key and sends the subscription, so the notices arrive with the app closed.
 * Each browser or phone is one subscription; signing out takes this one away.
 */
import type { Notifier } from '@/application/ports';

export interface PushServer {
  /** `enabled` is false when the server has no keys: then nothing is subscribed. */
  publicKey(): Promise<{ readonly enabled: boolean; readonly publicKey: string | null }>;
  save(subscription: {
    readonly endpoint: string;
    readonly keys: { readonly p256dh: string; readonly auth: string };
  }): Promise<unknown>;
  remove(endpoint: string): Promise<unknown>;
}

export interface WebPush {
  /** Subscribes this device if notices are allowed; true when the server has it. */
  enable(): Promise<boolean>;
  /** Takes this device away from the server and from the browser. */
  disable(): Promise<void>;
}

const supported = () =>
  typeof window !== 'undefined' &&
  'Notification' in window &&
  'PushManager' in window &&
  'serviceWorker' in navigator;

/** The VAPID key (base64url) as `applicationServerKey` wants it. */
function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const base64 = (base64url + '='.repeat((4 - (base64url.length % 4)) % 4))
    .replace(/-/g, '+')
    .replace(/_/g, '/');
  const raw = atob(base64);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}

export function webPush(server: PushServer): WebPush {
  return {
    async enable() {
      if (!supported() || Notification.permission !== 'granted') return false;
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) return false;
      const { enabled, publicKey } = await server.publicKey();
      if (!enabled || !publicKey) return false;
      const subscription =
        (await registration.pushManager.getSubscription()) ??
        (await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: keyBytes(publicKey),
        }));
      const { endpoint, keys } = subscription.toJSON();
      if (!endpoint || !keys?.['p256dh'] || !keys['auth']) return false;
      await server.save({ endpoint, keys: { p256dh: keys['p256dh'], auth: keys['auth'] } });
      return true;
    },
    async disable() {
      if (!supported()) return;
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (!subscription) return;
      try {
        await server.remove(subscription.endpoint);
      } finally {
        await subscription.unsubscribe();
      }
    },
  };
}

/** Allowing notices also subscribes the device: from then on the server sends them. */
export function pushingNotifier(notifier: Notifier, push: WebPush): Notifier {
  return {
    ...notifier,
    async request() {
      const answer = await notifier.request();
      if (answer === 'granted') {
        // Without push the device still shows the app's own notices: it is not an error.
        await push.enable().catch(() => false);
      }
      return answer;
    },
  };
}
