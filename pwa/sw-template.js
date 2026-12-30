"use strict";
const VERSION = "__VERSION__";
const PREFIX = "glintile:" + self.registration.scope + ":";
const CACHE = PREFIX + VERSION;
const PRECACHE = __PRECACHE__;
const absolute = (p) => new URL(p, self.registration.scope).href;
const known = new Set(PRECACHE.map((p) => absolute(p.url)));
self.addEventListener("install", (event) =>
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      cache.addAll(
        PRECACHE.map(
          (p) =>
            new Request(absolute(p.url), {
              cache: "reload",
              integrity: p.integrity,
            }),
        ),
      ),
    ),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((n) => n.startsWith(PREFIX) && n !== CACHE)
          .map((n) => caches.delete(n)),
      );
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (
    req.method !== "GET" ||
    url.origin !== self.location.origin ||
    !url.href.startsWith(self.registration.scope)
  )
    return;
  const relative = url.pathname.slice(new URL(self.registration.scope).pathname.length);
  const entry = ["", "index.html"].includes(relative) ? "./"
    : ["en/", "en/index.html"].includes(relative) ? "./en/" : null;
  if (req.mode === "navigate" && relative === "en") {
    event.respondWith(Response.redirect(absolute("./en/") + url.search, 308));
    return;
  }
  if (req.mode === "navigate" && entry) {
    event.respondWith(
      (async () => {
        // Hosts such as Cloudflare Pages redirect index.html to the scope root.
        // A redirected Response cannot satisfy a navigation request in manual mode.
        const cached = await caches.match(absolute(entry), {
          cacheName: CACHE,
        });
        if (cached) return cached;
        try {
          const response = await fetch(req);
          if (response.ok) return response;
        } catch {}
        return Response.error();
      })(),
    );
    return;
  }
  if (req.mode === "navigate" && /^(?:en\/)?(?:privacy|legal)(?:\.html)?$/.test(relative)) {
    // Production Pages serves these notices on extensionless URLs. A
    // redirected cached response cannot directly satisfy navigation.
    const path = relative.replace(/\.html$/, "") + ".html";
    event.respondWith((async () => {
      const doc = await caches.match(absolute(path), { cacheName: CACHE });
      if (!doc) return fetch(req);
      return doc.redirected ? new Response(doc.body, {
        status: doc.status, statusText: doc.statusText, headers: doc.headers,
      }) : doc;
    })());
    return;
  }
  if (!known.has(url.href)) return;
  event.respondWith(
    caches
      .open(CACHE)
      .then(async (cache) => (await cache.match(req)) || fetch(req)),
  );
});
