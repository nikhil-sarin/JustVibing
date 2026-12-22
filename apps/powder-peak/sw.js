// Network-first so updates show up straight away; cache is the offline fallback.
const CACHE = "powder-peak-v3";
const FILES = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./js/shared.js", "./js/world.js", "./js/terrain.js", "./js/game.js", "./js/main.js", "./js/avalanche.js", "../powder-rush/three.module.min.js"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request)
      .then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
