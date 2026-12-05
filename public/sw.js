/**
 * HangUp Service Worker (v1.0.0)
 * - Caches static assets ONLY (/_next/static/, /fonts/, /icons/, /manifest.webmanifest)
 * - NEVER caches /api/* requests (network-only)
 * - Uses skipWaiting() + clients.claim() + versioned cache pruning on deploy
 * - Supports a remote kill switch via /sw-kill.json ({ "kill": true })
 */

const CACHE_VERSION = "hangup-static-v1.0.0";
const STATIC_PRECACHE = [
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
];

function isCacheableStaticPath(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    pathname.startsWith("/fonts/") ||
    pathname.startsWith("/icons/") ||
    pathname === "/manifest.webmanifest"
  );
}

async function checkKillSwitch() {
  try {
    const res = await fetch(`/sw-kill.json?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return false;
    const data = await res.json();
    if (data && data.kill === true) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
      await self.registration.unregister();
      return true;
    }
  } catch {
    // Ignore transient offline errors checking kill switch
  }
  return false;
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) => Promise.allSettled(STATIC_PRECACHE.map((url) => cache.add(url))))
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const killed = await checkKillSwitch();
      if (killed) return;
      const existing = await caches.keys();
      await Promise.all(
        existing.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  if (event?.data?.type === "CHECK_KILL_SWITCH") {
    event.waitUntil(checkKillSwitch());
  } else if (event?.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // CRITICAL: Never intercept or cache /api/* or kill switch fetches
  if (url.pathname.startsWith("/api/") || url.pathname === "/sw-kill.json") {
    return;
  }

  // Static immutable assets: cache-first with background refresh
  if (isCacheableStaticPath(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_VERSION).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const networkRes = await fetch(request);
        if (networkRes && networkRes.ok) {
          cache.put(request, networkRes.clone()).catch(() => {});
        }
        return networkRes;
      })
    );
  }
});
