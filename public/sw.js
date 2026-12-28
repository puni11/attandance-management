
const CACHE_NAME = "hrms-static-v1";

const STATIC_ASSETS = [
  "/",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

/* =========================================
   INSTALL
========================================= */

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );

  self.skipWaiting();
});

/* =========================================
   ACTIVATE
========================================= */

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

/* =========================================
   FETCH
   Only cache static assets.
========================================= */

self.addEventListener("fetch", (event) => {
  const request = event.request;

  if (
    request.method !== "GET" ||
    new URL(request.url).origin !== self.location.origin
  ) {
    return;
  }

  if (
    request.destination === "image" ||
    request.destination === "style" ||
    request.destination === "script" ||
    request.destination === "font"
  ) {
    event.respondWith(
      fetch(request).catch(() => caches.match(request))
    );
  }
});

/* =========================================
   PUSH NOTIFICATION
========================================= */

self.addEventListener("push", (event) => {
  let data = {
    title: "HRMS Notification",
    body: "You have a new notification.",
    url: "/dashboard",
  };

  if (event.data) {
    try {
      data = {
        ...data,
        ...event.data.json(),
      };
    } catch {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: data.icon || "/icons/icon-192.png",
    badge: data.badge || "/icons/icon-192.png",
    tag: data.tag || "hrms-notification",
    data: {
      url: data.url || "/dashboard",
    },
    vibrate: [200, 100, 200],
    renotify: true,
  };

  event.waitUntil(
    self.registration.showNotification(
      data.title,
      options
    )
  );
});

/* =========================================
   NOTIFICATION CLICK
========================================= */

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl = event.notification.data?.url || "/dashboard";

  event.waitUntil(
    (async () => {
      let destination;

      try {
        destination = new URL(targetUrl, self.location.origin);

        // Never navigate to another origin.
        if (destination.origin !== self.location.origin) {
          destination = new URL("/dashboard", self.location.origin);
        }
      } catch {
        destination = new URL("/dashboard", self.location.origin);
      }

      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of windows) {
        if (client.url.startsWith(self.location.origin)) {
          await client.navigate(destination.href);
          return client.focus();
        }
      }

      return self.clients.openWindow(destination.href);
    })()
  );
});
