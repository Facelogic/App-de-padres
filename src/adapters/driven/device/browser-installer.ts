/** Installing the app: the browser's dialog where it exists (Chrome), by hand on iPhone. */
import type { Installer } from '@/application/ports';
import type { Platform } from '@/domain/onboarding/onboarding';

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: 'accepted' | 'dismissed' }>;
}

/** Only to know which instructions apply: nothing else depends on the user agent. */
function platformOf(nav: Navigator): Platform {
  const ipad = /Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1;
  if (/iPhone|iPad|iPod/.test(nav.userAgent) || ipad) return 'ios';
  return /Android/.test(nav.userAgent) ? 'android' : 'other';
}

export function browserInstaller(win: Window): Installer {
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((l) => l());
  const display = win.matchMedia('(display-mode: standalone)');
  let offered: InstallPromptEvent | null = null;

  win.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    offered = event as InstallPromptEvent;
    notify();
  });
  win.addEventListener('appinstalled', () => {
    offered = null;
    notify();
  });
  display.addEventListener('change', notify);

  return {
    platform: platformOf(win.navigator),
    isStandalone: () =>
      display.matches || (win.navigator as { standalone?: boolean }).standalone === true,
    canPrompt: () => offered !== null,
    async prompt() {
      const event = offered;
      if (!event) return false;
      offered = null; // it can only be used once
      await event.prompt();
      const { outcome } = await event.userChoice;
      notify();
      return outcome === 'accepted';
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
