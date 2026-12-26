// Pack Monsters v5.2 — Asset Cache Service Worker
// Caches all 187 WebP graphics locally on device for instant (<0.2s) startup preloading,
// while using network-first for HTML/JS/CSS so game updates always apply immediately.
const WEBP_CACHE = "pm-webp-assets-v5.0.1";
const APP_CACHE = "pm-app-shell-v5.2.0";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith("pm-app-shell-") && k !== APP_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Cache-First for all .webp card & booster pack artworks
  if (url.pathname.endsWith(".webp")) {
    event.respondWith(
      caches.open(WEBP_CACHE).then(async (cache) => {
        const hit = await cache.match(req);
        if (hit) return hit;
        const resp = await fetch(req);
        if (resp && resp.ok) {
          cache.put(req, resp.clone());
        }
        return resp;
      })
    );
    return;
  }

  // Network-First for HTML / CSS / JS (offline fallback to cache)
  event.respondWith(
    fetch(req)
      .then((resp) => {
        if (resp && resp.ok) {
          const copy = resp.clone();
          caches.open(APP_CACHE).then((cache) => cache.put(req, copy));
        }
        return resp;
      })
      .catch(() => caches.match(req))
  );
});
