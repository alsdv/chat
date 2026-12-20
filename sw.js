(() => {
const APP_CACHE_NAME = "chat-cache-v22";
const APP_SHELL_URL = new URL("./index.html", self.registration.scope).href;
const APP_SCOPE_PATH = new URL(self.registration.scope).pathname;
const APP_SHELL_PATH = new URL(APP_SHELL_URL).pathname;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const response = await fetch(APP_SHELL_URL, { cache: "no-store" });
    if (!response.ok) throw new Error(`Could not precache app shell: ${response.status}`);
    const cache = await caches.open(APP_CACHE_NAME);
    await cache.put(APP_SHELL_URL, response);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const cacheNames = await caches.keys();
    await Promise.all(cacheNames
      .filter(name => name.startsWith("chat-cache-") && name !== APP_CACHE_NAME)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  const isAppShell = request.method === "GET"
    && url.origin === self.location.origin
    && (request.mode === "navigate"
      ? url.pathname === APP_SCOPE_PATH || url.pathname === APP_SHELL_PATH
      : url.href === APP_SHELL_URL);
  if (!isAppShell) return;

  event.respondWith((async () => {
    try {
      const response = await fetch(request, { cache: "no-store" });
      if (response.ok) {
        try {
          const cache = await caches.open(APP_CACHE_NAME);
          await cache.put(request, response.clone());
        } catch (error) {
          console.warn("Could not cache the latest app shell", error);
        }
      }
      return response;
    } catch (error) {
      const cache = await caches.open(APP_CACHE_NAME);
      const cachedResponse = await cache.match(request) || await cache.match(APP_SHELL_URL);
      if (cachedResponse) return cachedResponse;
      throw error;
    }
  })());
});
self.addEventListener("push", event => {
  try {
    const data = event.data ? event.data.json() : {};
    const rawSession = localStorage?.getItem("cached_user_session");
    if (rawSession && data.senderId) {
      const session = JSON.parse(rawSession);
      if (session && session.uid === data.senderId) {
        event.waitUntil(Promise.resolve());
        return;
      }
    }
  } catch (error) {
      console.error("Push notification error", error);
    }
});
})();
