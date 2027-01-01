/* MoneyLens service worker: cache the app shell so it opens offline.
   Bump CACHE when you change files so users get the update. */
const CACHE = "moneylens-v25";
self.addEventListener("install", e => {
  e.waitUntil(
    fetch("index.html")
      .then(r => r.text())
      .then(html => {
        const files = ["./", "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/favicon.svg"];
        for (const m of html.matchAll(/(?:src|href)="((?:js|css)\/[^"]+)"/g)) files.push(m[1]);
        return caches.open(CACHE).then(c => c.addAll(files));
      })
      .then(() => self.skipWaiting())
  );
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return; // never cache Supabase calls
  e.respondWith(
    fetch(e.request)
      .then(r => {
        const copy = r.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy));
        return r;
      })
      .catch(() => caches.match(e.request).then(r => r || caches.match("index.html")))
  );
});
