const CACHE_NAME = "kubstart-shell-v2";
const APP_SHELL = [
  "/",
  "/settings",
  "/manifest.webmanifest",
  "/static/css/style.css",
  "/static/js/i18n-en.js",
  "/static/js/i18n.js",
  "/static/js/api.js",
  "/static/js/theme.js",
  "/static/js/calc-utils.js",
  "/static/js/dashboard.js",
  "/static/js/icon-theme.js",
  "/static/js/settings.js",
  "/static/img/kubware-logo-dark.svg",
  "/static/img/kubware-logo-light.svg",
  "/static/img/favicon-32.png",
  "/static/img/favicon-180.png",
  "/static/img/favicon-192.png",
  "/static/img/favicon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Live-Endpoints nie aus Cache bedienen (nur /api/dashboard als Offline-Fallback)
  if (url.pathname.startsWith("/api/")) {
    if (url.pathname === "/api/dashboard") {
      event.respondWith(
        fetch(req)
          .then((resp) => {
            if (resp.ok) {
              const copy = resp.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copy));
            }
            return resp;
          })
          .catch(() => caches.match(req))
      );
    }
    return;
  }

  // HTML-Seiten & statische Assets: Network-First mit schnellem Offline-Fallback
  if (req.mode === "navigate" || url.pathname === "/" || url.pathname === "/settings") {
    event.respondWith(
      fetch(req)
        .then((resp) => {
          if (resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return resp;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match("/")))
    );
    return;
  }

  // CSS & JS: Network-First, damit Updates beim ersten Reload sofort greifen (Offline-Fallback aus Cache)
  if (url.pathname.startsWith("/static/css/") || url.pathname.startsWith("/static/js/")) {
    event.respondWith(
      fetch(req)
        .then((resp) => {
          if (resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return resp;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Bilder & hochgeladene Icons: Stale-While-Revalidate
  if (url.pathname.startsWith("/static/") || url.pathname.startsWith("/uploads/")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const networkPromise = fetch(req)
          .then((resp) => {
            if (resp.ok) {
              const copy = resp.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copy));
            }
            return resp;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
  }
});
