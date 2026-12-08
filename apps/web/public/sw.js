// Keeps the offline page and its logo. Games, pages and API answers are never cached here,
// so nobody sees old data. Change CACHE when offline.html or the logo files change.
const CACHE = "offline-v6";
const OFFLINE_URL = "/offline.html";
const ASSETS = ["/brand/wordmark-white.png", "/brand/wordmark-blue.png", "/icon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.all([OFFLINE_URL].map((url) => cache.add(new Request(url, { cache: "reload" })))),
      )
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;

  // Logo files used by the offline page: cache first, network as backup.
  const url = new URL(request.url);
  if (url.origin === self.location.origin && ASSETS.includes(url.pathname)) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
            return response;
          }),
      ),
    );
    return;
  }

  // Only whole-page visits. A game inside an iframe is left alone.
  if (request.mode !== "navigate" || request.destination !== "document") return;

  event.respondWith(
    fetch(request).catch(async () => {
      const cached = await caches.match(OFFLINE_URL);
      return cached ?? Response.error();
    }),
  );
});

// ---------- Web Push ----------
// The server sends { title, body, url, image?, tag? } as JSON.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }

  const title = typeof data.title === "string" && data.title ? data.title : "BerryBlue";
  const options = {
    body: typeof data.body === "string" ? data.body : "",
    icon: "/brand/pwa-192.png",
    badge: "/brand/pwa-192.png",
    tag: typeof data.tag === "string" ? data.tag : undefined,
    data: { url: typeof data.url === "string" ? data.url : "/" },
  };
  if (typeof data.image === "string" && data.image.startsWith("https://"))
    options.image = data.image;

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  // Only addresses on this site are opened, whatever the message says.
  let target = new URL("/", self.location.origin);
  try {
    const wanted = new URL(
      event.notification.data && event.notification.data.url,
      self.location.origin,
    );
    if (wanted.origin === self.location.origin) target = wanted;
  } catch {
    // keep the home page
  }

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      for (const client of windows) {
        if (new URL(client.url).origin === self.location.origin && "focus" in client) {
          return client
            .focus()
            .then((focused) => ("navigate" in focused ? focused.navigate(target.href) : focused));
        }
      }
      return self.clients.openWindow(target.href);
    }),
  );
});
