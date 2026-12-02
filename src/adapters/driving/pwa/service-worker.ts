/** Installs the service worker and opens the screen a tapped notice points to. */
export function startServiceWorker(open: (path: string) => void): void {
  if (!('serviceWorker' in navigator)) return;
  const script = import.meta.env.DEV ? '/sw.js?dev' : '/sw.js';
  navigator.serviceWorker.register(script).catch(() => {
    // Without a service worker the app still works online, without notices.
  });
  navigator.serviceWorker.addEventListener('message', (event: MessageEvent<unknown>) => {
    const data = event.data as { type?: unknown; url?: unknown } | null;
    if (data?.type === 'open' && typeof data.url === 'string' && data.url.startsWith('/')) {
      open(data.url);
    }
  });
}
