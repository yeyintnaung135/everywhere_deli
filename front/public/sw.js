/* Minimal service worker for installability. Same-origin only — do not intercept API host. */
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Leave cross-origin requests (separate API host + Bearer) out of the SW.
  if (url.origin !== self.location.origin) {
    return;
  }

  event.respondWith(fetch(event.request));
});
