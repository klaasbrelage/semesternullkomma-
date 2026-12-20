/* Offline-Cache. Bei Änderungen die Versionsnummer erhöhen. */
var CACHE = "semesternull-v5";
var FILES = ["./", "index.html", "styles.css", "app.js", "faecher.js", "episodes/psychologie.js", "episodes/psychologie-audio.js", "episodes/bwl.js", "episodes/bwl-audio.js", "episodes/informatik.js", "episodes/informatik-audio.js", "episodes/medizin.js", "episodes/medizin-audio.js", "omat.js",
  "manifest.webmanifest", "icons/icon.svg", "icons/icon-192.png", "icons/icon-512.png"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }));
  self.skipWaiting();
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || e.request.headers.has("range") || /\.mp3$/.test(e.request.url)) return;
  e.respondWith(fetch(e.request).then(function (res) {
    if (res.status !== 200) return res;
    var copy = res.clone();
    caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
    return res;
  }).catch(function () { return caches.match(e.request); }));
});
