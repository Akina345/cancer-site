/* Service Worker：让站点能装到主屏幕、断网也能打开。
   注意：file:// 打开时不会注册（浏览器限制），用 start-server.ps1 起本地服务即可。 */
const VERSION = "v7";
const CORE = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/main.js",
  "./js/extra.js",
  "./js/extra2.js",
  "./js/extra3.js",
  "./js/extra4.js",
  "./js/case.js",
  "./js/health.js",
  "./assets/ct-ggo-8mm.svg",
  "./assets/ct-solid-11mm.svg",
  "./js/refs.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(`cancer-site-${VERSION}`)
      .then((cache) => cache.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== `cancer-site-${VERSION}`).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  // 导航请求：先网络，断网回落缓存
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(() => caches.match("./index.html").then((r) => r || caches.match("./")))
    );
    return;
  }

  // 静态资源：缓存优先，后台补上
  event.respondWith(
    caches.match(req).then((hit) => {
      if (hit) return hit;
      return fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(`cancer-site-${VERSION}`).then((cache) => cache.put(req, copy));
          return res;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
