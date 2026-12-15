// Only the connection-help screen is cached. Never store account data or OAuth responses here.
const offlineCache = "tabmates-offline-v1";
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(offlineCache)
      .then((cache) => cache.add("/offline.html"))
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("tabmates-offline-") && key !== offlineCache)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (
    req.mode !== "navigate" ||
    req.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname !== "/"
  )
    return;
  event.respondWith(fetch(req).catch(() => caches.match("/offline.html")));
});
