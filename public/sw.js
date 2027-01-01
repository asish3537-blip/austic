const CACHE_PREFIX = "pausstik-shell-";
const CACHE_NAME = `${CACHE_PREFIX}v9`;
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
    event.respondWith(fetch(request).catch(async (error) => {
      // Retry only plain page reads. Never replay a callback, mutation or API request.
      if (!url.search && !request.signal.aborted && ["/","/app","/sign-in","/delivery/dashboard","/customer/dashboard","/mother/dashboard"].includes(url.pathname)) {
        await new Promise(resolve => setTimeout(resolve, 900));
        if (request.signal.aborted) throw error;
        try { return await fetch(request, { cache: "no-store" }); }
        catch { /* Show the public recovery page below. */ }
      }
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

const noticeIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function noticePath(id) { return typeof id === "string" && noticeIdPattern.test(id) ? "/notifications/open/" + id : null; }

self.addEventListener("push", event => {
  let payload = {}; try { payload = event.data ? event.data.json() : {}; } catch {}
  event.waitUntil((async () => {
    let ready = false, upcoming = false, planned = false;
    const nearby = payload.event === "delivery-nearby";
    try {
      const windows = await self.clients.matchAll({ type: "window" });
      const type = nearby ? "paustik-delivery-nearby" : "paustik-notifications-changed";
      for (const client of windows) client.postMessage({ type });
    } catch { /* The system notification remains available. */ }
    if (payload.event === "pickup-ready" || payload.event === "upcoming-offer") {
      // Check the current signed-in rider and the live offer list before ringing.
      try {
        const response = await fetch("/api/delivery/jobs", {cache:"no-store", credentials:"same-origin", signal:AbortSignal.timeout(6000)});
        if (response.ok) {
          const jobs = await response.json();
          const offers = [...jobs.available, ...jobs.assigned.filter(job => job.deliveryStatus === "ASSIGNED")];
          upcoming = payload.event === "upcoming-offer" && jobs.area?.online && jobs.upcoming?.length > 0;
          planned = payload.event === "pickup-ready" && jobs.planned?.some(job=>job.orderStatus==="READY_FOR_PICKUP");
          ready = jobs.area?.online && jobs.area.pickupsOpen !== false &&
            offers.some(job => job.orderStatus === "READY_FOR_PICKUP" && !job.isUpcoming);
        }
      } catch { /* Keep the generic notification when availability is uncertain. */ }
    }
    // Fetch a curated update only for the authenticated recipient; never trust payload text or arbitrary URLs.
    let detail = null;
    const path = noticePath(payload.notificationId);
    if (path) try {
      const response = await fetch("/api/notifications/device?id="+encodeURIComponent(payload.notificationId), {cache:"no-store", credentials:"same-origin", signal:AbortSignal.timeout(4000)});
      if(response.ok){const value=await response.json();if(value.url===path&&typeof value.title==="string"&&typeof value.body==="string"&&value.title.length<=100&&value.body.length<=180)detail=value;}
    } catch { /* an offline or signed-out device gets the generic alert */ }
    return self.registration.showNotification(ready || planned ? "ASAP Delivery · Ready for pickup" : upcoming ? "ASAP Delivery · Upcoming delivery" : detail?.title || "Paustik update", {
      body: planned ? "Open your planned deliveries" : ready ? "Open to accept or decline" : upcoming ? "Open to check the agreed delivery time" : detail?.body || "Open Paustik to see your latest account update.",
      icon: "/icons/pausstik-app-192.png?v=4", badge: "/icons/pausstik-app-192.png?v=4",
      tag: ready ? "asap-ready" : typeof payload.tag === "string" ? payload.tag.slice(0,120) : "paustik-update",
      ...(ready ? {renotify:true,requireInteraction:true,vibrate:[350,180,350]} : nearby ? {vibrate:[220]} : {}),
      data: { url: detail?.url || (ready || planned || upcoming ? "/delivery/dashboard" : "/notifications") }
    });
  })());
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const url = event.notification.data?.url;
  const safe = typeof url === "string" && url.startsWith("/notifications/open/") && noticePath(url.slice("/notifications/open/".length)) === url;
  const target = self.location.origin + (url === "/delivery/dashboard" || safe ? url : "/notifications");
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) if (new URL(client.url).origin === self.location.origin && "focus" in client) { await client.navigate(target); return client.focus(); }
    return self.clients.openWindow(target);
  })());
});
