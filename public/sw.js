/*
 * ALERTAYO prototype service worker.
 *
 * Strategy (deliberately limited):
 *  - Hashed build assets (/_next/static/…) — cache first (they never change).
 *  - Navigations to a short allowlist of public/resident screens — network
 *    first, falling back to the copy from the last visit. These HTML shells
 *    contain no personal data: reports live in IndexedDB, not in pages.
 *  - Everything else, including staff screens, map tiles and other origins,
 *    is not cached. Map tiles are never stored for offline use.
 *
 * There is no promise of first-visit offline access or background delivery.
 */
const VERSION = "alertayo-v1";
const STATIC_CACHE = `${VERSION}-static`;
const PAGE_CACHE = `${VERSION}-pages`;
const OFFLINE_URL = "/offline.html";
const CACHEABLE_PAGES = ["/", "/report", "/my-reports", "/advisories", "/centers", "/prepare", "/map", "/demo"];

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
