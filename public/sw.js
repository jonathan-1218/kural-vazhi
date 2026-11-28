// Minimal offline cache so the app shell opens without a network connection.
// Speech recognition itself may still need a network in some browsers.
const CACHE = "kural-vazhi-v4";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg"];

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
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(event.request).then((hit) => hit || caches.match("./index.html")))
  );
});
