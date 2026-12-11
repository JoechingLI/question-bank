/* 笔试刷题 · 离线缓存 */
const CACHE = "tiku-cache-v4";
const SHELL = new URL("./index.html", self.location).href;

self.addEventListener("install", function () {
  self.skipWaiting();
});

self.addEventListener("activate", function (e) {
  e.waitUntil((async function () {
    const keys = await caches.keys();
    await Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    await self.clients.claim();
  })());
});

self.addEventListener("message", function (e) {
  const d = e.data || {};
  if (d.type === "cache" && d.url) {
    e.waitUntil((async function () {
      const c = await caches.open(CACHE);
      try { await c.add(new Request(d.url, { cache: "reload" })); } catch (err) { }
      try { await c.add(new Request(SHELL, { cache: "reload" })); } catch (err) { }
    })());
  }
});

self.addEventListener("fetch", function (e) {
  const req = e.request;
  if (req.method !== "GET") return;

  const isHTML = req.mode === "navigate" ||
    (req.headers.get("accept") || "").indexOf("text/html") >= 0 ||
    req.url.split("?")[0].endsWith("/index.html");

  e.respondWith((async function () {
    const c = await caches.open(CACHE);

    /* 页面本体：先走网络，拿到新版就顺手更新缓存；断网时回落到缓存 */
    if (isHTML) {
      try {
        const res = await fetch(req, { cache: "no-store" });
        if (res && res.ok) { try { await c.put(SHELL, res.clone()); } catch (err) { } }
        return res;
      } catch (err) {
        const shell = await c.match(SHELL, { ignoreSearch: true }) || await c.match(req, { ignoreSearch: true });
        if (shell) return shell;
        throw err;
      }
    }

    /* 其余静态资源：缓存优先 */
    const hit = await c.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res && res.ok && req.url.indexOf(self.location.origin) === 0) {
        c.put(req, res.clone());
      }
      return res;
    } catch (err) {
      throw err;
    }
  })());
});