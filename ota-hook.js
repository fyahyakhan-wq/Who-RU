/* Runtime delta-patch interceptor for Who RU (Web / PWA / Android APK) */
const WHO_RU_OTA_CACHE = 'whoru-ota-patch-v1';

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'CLEAR_OTA_PATCH') {
    event.waitUntil(caches.delete(WHO_RU_OTA_CACHE));
  }
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname === '/ota-hook.js' || url.pathname === '/sw.js') {
    return;
  }

  event.respondWith(
    (async () => {
      try {
        const otaCache = await caches.open(WHO_RU_OTA_CACHE);
        const lookupUrl =
          url.pathname === '/' || req.mode === 'navigate'
            ? new URL('/index.html', self.location.origin).toString()
            : url.origin + url.pathname;
        const otaHit = await otaCache.match(lookupUrl);
        if (otaHit) {
          return otaHit;
        }
      } catch {
        // ignore OTA cache lookup errors and fall back cleanly
      }

      const precached = await caches.match(req, { ignoreSearch: true });
      if (precached) {
        return precached;
      }

      return fetch(req);
    })(),
  );
});
