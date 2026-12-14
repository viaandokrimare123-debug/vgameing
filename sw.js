const VERSION = "vgameing-pwa-v5-iconic-ui";
const APP_CACHE = VERSION + "-app";
const DATA_CACHE = VERSION + "-verified-seeds";
const SCOPE_URL = self.registration.scope;
const APP_FILES = [
  "./",
  "./index.html",
  "./offline.html",
  "./manifest.webmanifest",
  "./python-lab.html",
  "./creator-tools/",
  "./minecraft-skin-maker/",
  "./minecraft-skin-maker/index.html",
  "./assets/favicon.png",
  "./assets/pwa-icon.svg",
  "./assets/vgameing-logo.svg",
  "./assets/vgameing-ui.css",
  "./boss-fight.js"
].map(path => new URL(path, SCOPE_URL).href);

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(APP_CACHE);
    await Promise.all(APP_FILES.map(async url => {
      try { await cache.add(url); } catch (error) { console.warn("[V-Gaming SW] Could not pre-cache:", url, error); }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("vgameing-pwa-") && key !== APP_CACHE && key !== DATA_CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

function isVerifiedSeedRequest(requestUrl) {
  return requestUrl.hostname.endsWith("supabase.co")
    && requestUrl.pathname.includes("/rest/v1/community_seeds")
    && requestUrl.searchParams.get("is_verified") === "eq.true"
    && requestUrl.searchParams.get("select") !== null;
}

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (isVerifiedSeedRequest(url)) {
    event.respondWith((async () => {
      const cache = await caches.open(DATA_CACHE);
      try {
        const response = await fetch(request);
        if (response && response.ok && response.type !== "opaque") {
          await cache.put(request, response.clone());
        }
        return response;
      } catch (error) {
        const cached = await cache.match(request);
        if (cached) return cached;
        throw error;
      }
    })());
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const cache = await caches.open(APP_CACHE);
      try {
        const response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone());
        return response;
      } catch (error) {
        return (await cache.match(request))
          || (await cache.match(new URL("./index.html", SCOPE_URL).href))
          || (await cache.match(new URL("./offline.html", SCOPE_URL).href));
      }
    })());
    return;
  }

  // Network-first keeps deployed HTML, CSS and JS fresh; cached copies are
  // used only when the device is offline.
  event.respondWith((async () => {
    const cache = await caches.open(APP_CACHE);
    try {
      const response = await fetch(request, { cache: "no-cache" });
      if (response && response.ok && response.type !== "opaque") {
        await cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      return (await cache.match(request)) || Response.error();
    }
  })());
});

self.addEventListener("message", event => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});
