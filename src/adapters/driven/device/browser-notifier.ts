/**
 * System notifications through the service worker, as the server's will be. With the real
 * backend, `request` must also subscribe the device (`pushManager.subscribe`) and send it.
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
