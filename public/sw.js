const CACHE_PREFIX = "pausstik-shell-";
const CACHE_NAME = `${CACHE_PREFIX}v8`;
const SHELL_FILES = [
  "/offline.html",
  "/icons/pausstik-app-192.png",
  "/icons/pausstik-app-512.png",
  "/icons/pausstik-maskable-512.png",
  "/icons/pausstik-apple-touch-180.png",
];

const ARTWORK = ["/assets/asap-wordmark-transparent.webp", "/assets/home-thali.avif", "/assets/home-find-meal-v2.webp", "/assets/home-meal-plans-v2.webp", "/assets/home-homemade-v2.webp"];
self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(SHELL_FILES);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/") || url.pathname.startsWith("/_next/")) return;

  // Account pages always use the network. The cache contains only public shell files.
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(async () => {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match("/offline.html")) || Response.error();
    }));
    return;
  }

  if (request.destination === "image" && ARTWORK.includes(url.pathname) && !url.search) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      const hit = await cache.match(request);
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok && response.headers.get("content-type")?.startsWith("image/")) {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })());
    return;
  }
  if (SHELL_FILES.includes(url.pathname) && !url.search) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE_NAME);
      return (await cache.match(request)) || fetch(request);
    })());
  }
});

self.addEventListener("push", event => {
  let payload = {}; try { payload = event.data ? event.data.json() : {}; } catch {}
  event.waitUntil(self.registration.showNotification("Paustik update", {
    body: "Open Paustik to see your latest account update.",
    icon: "/icons/pausstik-app-192.png?v=4", badge: "/icons/pausstik-app-192.png?v=4",
    tag: typeof payload.tag === "string" ? payload.tag.slice(0,120) : "paustik-update",
    data: { url: "/notifications" }
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = self.location.origin + "/notifications";
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) if (new URL(client.url).origin === self.location.origin && "focus" in client) { await client.navigate(target); return client.focus(); }
    return self.clients.openWindow(target);
  })());
});
