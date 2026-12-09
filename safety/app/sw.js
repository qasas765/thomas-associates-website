/* Caches the Safety Management app shell so an inspection page can open
   again with no signal. API calls are not cached. */
var CACHE = "safety-management-shell-v1";
var SHELL = [
  "./",
  "./index.html",
  "./css/app.css",
  "./js/config.js",
  "./js/templates.js",
  "./js/sync.js",
  "./js/pdf.js",
  "./js/native.js",
  "./js/store.js",
  "./js/app.js",
  "./js/vendor/supabase.js",
  "./js/vendor/jspdf.umd.min.js",
  "/css/styles.css",
  "/js/main.js",
  "/favicon.svg",
  "/images/logo.jpg"
];

self.addEventListener("install", function (event) {
  event.waitUntil(caches.open(CACHE).then(function (cache) {
    return cache.addAll(SHELL).catch(function () { return cache.addAll(["./", "./index.html", "./js/app.js", "./js/templates.js"]); });
  }));
  self.skipWaiting();
});

self.addEventListener("activate", function (event) {
  event.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  var path = url.pathname;
  var app = path.indexOf("/safety/app/") === 0 || path === "/css/styles.css" || path === "/js/main.js" || path === "/favicon.svg" || path.indexOf("/images/") === 0;
  if (!app) return;
  event.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) {
      var copy = res.clone();
      caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
    }
    return res;
  }).catch(function () {
    return caches.match(req).then(function (hit) { return hit || caches.match("./index.html"); });
  }));
});
