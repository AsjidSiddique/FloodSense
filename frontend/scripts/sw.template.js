/* FloodSense service worker. public/sw.js is GENERATED from this file by next.config.js on every build,
   with the build-id placeholder (two underscores, BUILD_ID, two underscores) replaced by the deploy id. A new deploy therefore changes sw.js, phones install it by themselves,
   and the app reloads onto the newest version (see lib/pwa/pwa.tsx). Edit THIS file, not public/sw.js.

   Offline strategy:
   - pages and app code are saved after the first visit, and the main pages are saved in advance (WARM message)
   - on a weak connection a page waits 4 s for the network, then the saved copy is shown
   - public data answers use the same rule; personal data is kept by the app itself (lib/api/offline.ts), never here */
try { importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js"); } catch (e) { /* offline or blocked: PWA still works */ }

const BUILD = "__BUILD_ID__";
const VERSION = "fs-" + BUILD;
const SHELL = `${VERSION}-shell`;
const PAGES = `${VERSION}-pages`;
const DATA = `${VERSION}-data`;
const TILES = "fs-tiles";                       // map tiles survive updates
const PRECACHE = ["/offline.html", "/icons/icon-192.png", "/icons/icon-512.png", "/manifest.webmanifest"];
const SLOW_MS = 4000;

// public, non-personal GET answers that are safe to keep in this cache
const FAST_API = [/\/api\/meta$/, /\/api\/cities/, /\/api\/twin\/terrain$/, /\/api\/shelters$/, /\/api\/factors/, /\/api\/records/, /\/api\/sources/];          // change rarely: answer from cache, refresh behind
const LIVE_API = [/\/api\/rank/, /\/api\/alerts\/banners$/, /\/api\/forecast7\//, /\/api\/iot\/devices/, /\/api\/live-feed/, /\/api\/live/, /\/api\/outlook/, /\/api\/weather/];  // change often: network first, cache when weak/offline

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith("fs-") && !k.startsWith(VERSION) && k !== TILES).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(() => self.clients.matchAll({ type: "window" }))
      .then((cs) => cs.forEach((c) => c.postMessage({ type: "SW_ACTIVE", build: BUILD })))
  );
});
self.addEventListener("message", (e) => {
  const d = e.data;
  if (d === "SKIP_WAITING") self.skipWaiting();
  else if (d && d.type === "WARM") e.waitUntil(warm(d.urls || []));
});

/** fetch with a time limit: used so a weak connection falls back to the saved copy quickly */
function timed(req, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("slow")), ms);
    fetch(req).then((r) => { clearTimeout(t); resolve(r); }, (err) => { clearTimeout(t); reject(err); });
  });
}
async function networkFirst(req, cacheName, fallbackUrl) {
  const c = await caches.open(cacheName);
  try {
    const res = await timed(req, SLOW_MS);
    if (res && res.ok) c.put(req, res.clone());
    return res;
  } catch {
    const hit = (await c.match(req)) || (await c.match(req, { ignoreSearch: true }));
    if (hit) return hit;
    // slow but not dead: let the real request finish instead of failing early
    if (self.navigator.onLine !== false) { try { const res = await fetch(req); if (res && res.ok) c.put(req, res.clone()); return res; } catch {} }
    return fallbackUrl ? (await caches.match(fallbackUrl)) || Response.error() : Response.error();
  }
}
async function cacheFirstRefresh(req, cacheName) {
  const c = await caches.open(cacheName);
  const hit = await c.match(req);
  const net = fetch(req).then((res) => { if (res && res.ok) c.put(req, res.clone()); return res; }).catch(() => hit || Response.error());
  return hit || net;
}

/** save the main pages (and the code they need) while online, so they open with no connection */
async function warm(urls) {
  const pages = await caches.open(PAGES), shell = await caches.open(SHELL);
  for (const u of urls) {
    try {
      const res = await fetch(u, { credentials: "same-origin" });
      if (!res.ok) continue;
      const html = await res.clone().text();
      await pages.put(u, res);
      const assets = new Set(html.match(/\/_next\/static\/[^"'\\\s)]+\.(?:js|css)/g) || []);
      for (const a of assets) { if (!(await shell.match(a))) { try { const r = await fetch(a); if (r.ok) await shell.put(a, r); } catch {} } }
    } catch {}
  }
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (!/^https?:$/.test(url.protocol)) return;
  const same = url.origin === self.location.origin;

  if (same && req.mode === "navigate") { e.respondWith(networkFirst(req, PAGES, "/offline.html")); return; }
  // Next.js page data used for in-app navigation
  if (same && (req.headers.get("RSC") || url.searchParams.has("_rsc"))) { e.respondWith(networkFirst(req, PAGES)); return; }
  if (same && (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || /\.(png|svg|jpg|jpeg|webp|woff2?|css|js)$/.test(url.pathname))) {
    e.respondWith(cacheFirstRefresh(req, SHELL)); return;
  }
  if (url.hostname.endsWith("tile.openstreetmap.org")) {
    e.respondWith(caches.open(TILES).then(async (c) => {
      const hit = await c.match(req); if (hit) return hit;
      try { const res = await fetch(req); if (res.ok) { c.put(req, res.clone()); const ks = await c.keys(); if (ks.length > 600) c.delete(ks[0]); } return res; } catch { return Response.error(); }
    })); return;
  }
  // API: only public answers; anything with a sign-in header is never stored here
  if (url.pathname.startsWith("/api/")) {
    if (req.headers.has("authorization") || req.headers.has("x-user-id")) return;
    if (FAST_API.some((r) => r.test(url.pathname))) { e.respondWith(cacheFirstRefresh(req, DATA)); return; }
    if (LIVE_API.some((r) => r.test(url.pathname))) { e.respondWith(networkFirst(req, DATA)); return; }
  }
});

self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { title: "FloodSense", body: e.data && e.data.text() }; }
  d = d.data || d.notification || d;     // Firebase Cloud Messaging wraps the payload in "data"
  e.waitUntil(self.registration.showNotification(d.title || "FloodSense alert", {
    body: d.body || "A new flood alert was approved for your area.", icon: "/icons/icon-192.png", badge: "/icons/icon-192.png",
    tag: d.tag || "floodsense-alert", data: { url: d.url || "/inbox" }, requireInteraction: d.severity === "Severe", vibrate: [200, 100, 200],
  }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/inbox";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
    for (const c of cs) { if ("focus" in c) { c.navigate(url); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
