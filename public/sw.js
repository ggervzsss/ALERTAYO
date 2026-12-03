/*
 * ALERTAYO service worker.
 *
 *  - Hashed build assets (/_next/static/…) and icons — cache first (they never change).
 *  - Navigations to the app's main screens — network first, falling back to the
 *    copy from the last visit. These pages are app shells: they hold no personal
 *    data (that is loaded after sign-in, and unsent reports live in IndexedDB).
 *  - Everything else — API calls to the ALERTAYO server, photos, map tiles and
 *    other origins — is never cached by this worker.
 */
const VERSION = "alertayo-v2";
const STATIC_CACHE = `${VERSION}-static`;
const PAGE_CACHE = `${VERSION}-pages`;
const OFFLINE_URL = "/offline.html";
const CACHEABLE_PAGES = [
  "/",
  "/login",
  "/signup",
  "/report",
  "/my-reports",
  "/advisories",
  "/centers",
  "/prepare",
  "/map",
  "/account",
  "/privacy",
  "/responder",
  "/admin",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((c) => c.addAll([OFFLINE_URL, "/icons/icon-192.png", "/icons/icon.svg"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) (await caches.open(STATIC_CACHE)).put(request, response.clone());
  return response;
}

async function pageNetworkFirst(request, path) {
  try {
    const response = await fetch(request);
    if (response.ok && response.type === "basic") (await caches.open(PAGE_CACHE)).put(path, response.clone());
    return response;
  } catch {
    const cached = await caches.match(path, { cacheName: PAGE_CACHE });
    return cached ?? (await caches.match(OFFLINE_URL)) ?? Response.error();
  }
}

// Store a page and the build assets it references, so it can open offline later.
async function warm(path) {
  try {
    const response = await fetch(path, { credentials: "same-origin" });
    if (!response.ok || response.type !== "basic") return;
    const html = await response.clone().text();
    await (await caches.open(PAGE_CACHE)).put(path, response);
    const assets = new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || []);
    const cache = await caches.open(STATIC_CACHE);
    await Promise.all(
      [...assets].map(async (url) => {
        if (await cache.match(url)) return;
        try {
          const r = await fetch(url);
          if (r.ok) await cache.put(url, r);
        } catch {
          // Skip assets that fail; they are fetched again next time.
        }
      }),
    );
  } catch {
    // Offline or blocked: nothing to warm now.
  }
}

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "warm" && Array.isArray(data.paths)) {
    const paths = data.paths.filter((p) => CACHEABLE_PAGES.includes(p));
    event.waitUntil(Promise.all(paths.map(warm)));
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // map tiles and other origins: never cached

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (request.mode === "navigate") {
    if (CACHEABLE_PAGES.includes(url.pathname)) {
      event.respondWith(pageNetworkFirst(request, url.pathname));
    } else {
      event.respondWith(fetch(request).catch(async () => (await caches.match(OFFLINE_URL)) ?? Response.error()));
    }
  }
});
