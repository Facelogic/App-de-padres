/**
 * System notifications through the service worker, as the server's are. With the real backend,
 * `pushingNotifier` (web-push.ts) also subscribes the device when notices are allowed.
 */
import type { Notifier } from '@/application/ports';

export function browserNotifier(): Notifier {
  const supported = () => 'Notification' in window && 'serviceWorker' in navigator;
  const permission = () => (supported() ? Notification.permission : 'unsupported');
  return {
    permission,
    async request() {
      return supported() ? Notification.requestPermission() : 'unsupported';
    },
    async show(notice, delaySeconds = 0) {
      if (permission() !== 'granted') return;
      const registration = await navigator.serviceWorker.ready;
      registration.active?.postMessage({
        type: 'show-notice',
        notice,
        delayMs: delaySeconds * 1000,
      });
    },
  };
}
