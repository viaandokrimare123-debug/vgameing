const VERSION = "vgameing-pwa-v16-premium";
const APP_CACHE = VERSION + "-app";
const DATA_CACHE = VERSION + "-verified-seeds";
const SCOPE_URL = self.registration.scope;
const APP_FILES = [
  "./",
  "./index.html",
  "./friends.html",
  "./friends-avatars.html",
  "./offline.html",
  "./manifest.webmanifest",
  "./python-lab.html",
  "./creator-tools/",
  "./minecraft-skin-maker/",
  "./minecraft-skin-maker/index.html",
  "./assets/favicon.png",
  "./assets/pwa-icon.svg",
  "./assets/vgameing-logo.svg",
  "./boss-fight.js",
  "./avatars.js",
  "./presence.js",
  "./vg-sounds.js",
  "./calls.js",
  "./premium.css",
  "./premium.js",
  "./assets/drive-banner.jpg"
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


/* V-GAMEING social + call push notifications */
self.addEventListener("push", event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (_) {}
  const expired = data.kind === "call" && data.expiresAt && Date.now() > data.expiresAt;
  const isCall = !expired && (data.kind === "call" || !!data.callId);
  const title = (expired ? "Missed V-GAMEING call" : data.title) || (isCall ? "Incoming V-GAMEING call" : "V-GAMEING alert");
  const tag = data.callId
    ? "vg-call-" + data.callId
    : (data.kind && data.eventId ? "vg-" + (data.kind === "missed-call" ? "call" : data.kind) + "-" + data.eventId : "vg-social-alert");
  const options = {
    body: data.body || (isCall ? "A friend is calling you." : "You have new Friends Hub activity."),
    icon: data.icon || "./assets/vgameing-logo.svg",
    badge: "./assets/vgameing-logo.svg",
    tag,
    renotify: true,
    silent: false,
    vibrate: isCall ? [350, 120, 350, 120, 550] : [160, 80, 160],
    requireInteraction: isCall,
    data: { url: data.url || "./friends.html?social=notifications" },
    actions: isCall
      ? [{ action: "answer", title: "Accept" }, { action: "decline", title: "Decline" }]
      : [{ action: "open", title: "Open Friends" }]
  };
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const focused = windows.some(client => client.visibilityState === "visible" && client.focused);
    // Calls must ring even while a Friends tab is focused. The page also
    // shows its in-app ring indicator; the OS notification is the safety net.
    if (isCall || !focused) await self.registration.showNotification(title, options);
  })());
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "./friends.html?social=notifications", self.registration.scope);
  if (event.action === "answer" || event.action === "decline") url.searchParams.set("act", event.action);
  const target = url.href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.registration.scope + "friends.html")) {
        await client.focus();
        if (event.action) client.postMessage({ type: "vg-call-action", action: event.action });
        else if (!url.searchParams.has("incomingCall") && client.navigate) await client.navigate(target);
        return;
      }
    }
    await self.clients.openWindow(target);
  })());
});
