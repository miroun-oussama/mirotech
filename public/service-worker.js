const CACHE_PREFIX = "mirotech-offline-";
const CACHE_VERSION = "dev";
const CACHE_NAME = CACHE_PREFIX + CACHE_VERSION;
const OFFLINE_PAGE = "/offline.html";
const OFFLINE_IMAGES = [];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const response = await fetch(OFFLINE_PAGE, { cache: "reload" });
    if (!response.ok) throw new Error("Page hors connexion indisponible.");
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(OFFLINE_IMAGES);
    // Cloudflare peut rediriger /offline.html vers /offline.
    // La réponse de repli doit rester utilisable pour une navigation en mode redirect: manual.
    await cache.put(OFFLINE_PAGE, new Response(response.body, { headers: response.headers }));
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.destination === "image" && OFFLINE_IMAGES.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE_NAME).then(async (cache) => {
      return await cache.match(url.pathname) ?? fetch(request);
    }));
    return;
  }
  if (request.mode !== "navigate") return;
  if (url.pathname !== "/" && !/^\/produit\/[^/]+\/?$/.test(url.pathname)) return;

  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(CACHE_NAME);
    return await cache.match(OFFLINE_PAGE) ?? Response.error();
  }));
});
