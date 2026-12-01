const CACHE_NAME = "tournyx-cache-v12";

const PRECACHE_ASSETS = [
  "/404.html",
  "/offline.html",
  "/manifest.json",
  "/favicon.png",
  "/logo-transparent.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(PRECACHE_ASSETS.map((url) => cache.add(url)))
    )
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Never intercept video range streams or Supabase/API requests
  if (req.headers.has("range") || /\.(mp4|webm|m3u8|ts|mov)$/i.test(url.pathname)) {
    return;
  }

  // Always Network-First for HTML, JS, CSS, JSON so Android & Web never serve stale UI/banners
  const isCodeOrDoc =
    req.mode === "navigate" ||
    /\.(html|js|mjs|css|json)$/i.test(url.pathname) ||
    url.pathname === "/";

  if (isCodeOrDoc) {
    event.respondWith(
      fetch(req, { cache: "no-cache" })
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return networkRes;
        })
        .catch(async () => {
          const cached = await caches.match(req);
          if (cached) return cached;
          if (req.mode === "navigate") {
            return (
              (await caches.match("/offline.html")) ||
              (await caches.match("/404.html")) ||
              new Response("<h1>Offline</h1>", {
                status: 503,
                headers: { "Content-Type": "text/html" }
              })
            );
          }
          return new Response("", { status: 504 });
        })
    );
    return;
  }

  // Images / Icons: Stale-While-Revalidate
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetchPromise = fetch(req)
        .then((networkRes) => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return networkRes;
        })
        .catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
