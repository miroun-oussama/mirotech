const CACHE_PREFIX = "mirotech-offline-";
const CACHE_NAME = CACHE_PREFIX + "v2";
const OFFLINE_PAGE = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const response = await fetch(OFFLINE_PAGE, { cache: "reload" });
    if (!response.ok) throw new Error("Page hors connexion indisponible.");
    const cache = await caches.open(CACHE_NAME);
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
  if (request.method !== "GET" || request.mode !== "navigate") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname !== "/" && !/^\/produit\/[^/]+\/?$/.test(url.pathname)) return;

  event.respondWith(fetch(request).catch(async () => {
    const cache = await caches.open(CACHE_NAME);
    return await cache.match(OFFLINE_PAGE) ?? Response.error();
  }));
});
