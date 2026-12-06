// Minimal offline cache so the app shell opens without a network connection.
// Speech recognition itself may still need a network in some browsers.
const CACHE = "kural-vazhi-v6";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./logo-192.png", "./icon-192.png", "./favicon-32.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then(async (cache) => {
      await cache.addAll(SHELL);
      // The page that registered us already loaded its JS/CSS before we existed, so those
      // requests never passed through fetch. Precache them from index.html or offline = blank page.
      const html = await (await fetch("./index.html", { cache: "no-store" })).text();
      const assets = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1]);
      await cache.addAll(assets);
      // Fonts are referenced from inside the CSS, so they are not in index.html either. Cache the woff2 files.
      for (const css of assets.filter((a) => a.endsWith(".css"))) {
        const abs = new URL(css, self.registration.scope).href;
        const text = await (await fetch(abs)).text();
        const fonts = [...text.matchAll(/url\(([^)]+\.woff2)\)/g)].map((m) => new URL(m[1].replace(/["']/g, ""), abs).href);
        await Promise.all([...new Set(fonts)].map((f) => cache.add(f).catch(() => {})));
      }
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const u = new URL(event.request.url);
  if (u.origin !== self.location.origin || u.pathname.startsWith("/api/")) return; // never cache or touch API or cross-origin responses
  event.respondWith(
    // Network-first, but a stalled connection falls back to the cache after 3 s instead of hanging.
    new Promise((resolve, reject) => {
      const t = setTimeout(() => caches.match(event.request).then((hit) => (hit ? resolve(hit) : undefined)), 3000);
      fetch(event.request).then((r) => { clearTimeout(t); resolve(r); }, (e) => { clearTimeout(t); reject(e); });
    })
      .then((res) => {
        if (res.ok && res.type === "basic") { const copy = res.clone(); caches.open(CACHE).then((cache) => cache.put(event.request, copy)).catch(() => {}); }
        return res;
      })
      .catch(() => caches.match(event.request).then((hit) => hit || caches.match("./index.html")))
  );
});
