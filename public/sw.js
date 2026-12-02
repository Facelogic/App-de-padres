/*
 * The app's service worker.
 * - The page: network first, the saved copy without internet. Built files: from the cache.
 * - Notices: the ones the server pushes, and the demo's, which the page asks for.
 * In development ("?dev") it does not touch the requests.
 */
const CACHE = 'parents-app-v1';
const SHELL = ['/index.html', '/manifest.webmanifest', '/icons/icon-192.png'];
const DEV = new URL(self.location.href).searchParams.has('dev');

self.addEventListener('install', (event) => {
  const ready = DEV ? Promise.resolve() : caches.open(CACHE).then((cache) => cache.addAll(SHELL));
  event.waitUntil(ready.then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const save = (request, response) => {
  const copy = response.clone();
  return caches.open(CACHE).then((cache) => cache.put(request, copy));
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (DEV || request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) event.waitUntil(save('/index.html', response));
          return response;
        })
        .catch(() => caches.match('/index.html')),
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ??
        fetch(request).then((response) => {
          // A missing file answers with the page: that must not be saved as the file.
          const isPage = (response.headers.get('content-type') ?? '').includes('text/html');
          if (response.ok && !isPage) event.waitUntil(save(request, response));
          return response;
        }),
    ),
  );
});

/** Only paths of this app: a notice never opens another site. */
const safePath = (path) => {
  const url = new URL(typeof path === 'string' ? path : '/', self.location.origin);
  return url.origin === self.location.origin ? url.pathname + url.search : '/';
};

const showNotice = ({ title, body, url, tag }) =>
  self.registration.showNotification(title, {
    body,
    tag,
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    lang: 'es',
    data: { url: safePath(url) },
  });

self.addEventListener('push', (event) => {
  let notice = { title: 'Recojo Seguro', body: 'Tienes un aviso nuevo.', url: '/', tag: 'aviso' };
  try {
    notice = { ...notice, ...event.data.json() };
  } catch {
    // Without a readable body the generic notice is shown.
  }
  event.waitUntil(showNotice(notice));
});

self.addEventListener('message', (event) => {
  if (event.data?.type !== 'show-notice') return;
  const { notice, delayMs } = event.data;
  event.waitUntil(new Promise((done) => setTimeout(done, delayMs)).then(() => showNotice(notice)));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = safePath(event.notification.data?.url);
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windows) => {
      const [open] = windows;
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      open.postMessage({ type: 'open', url });
    }),
  );
});
