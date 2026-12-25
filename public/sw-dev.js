// One-off rescue for clients still registered to a removed sw-<commit>.js URL:
// fetch this update, drop cached shells, unregister, then reload when supported.
// Every step is best-effort so a failure cannot abort activation and keep the
// old Workbox worker alive.
self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim().catch(() => {});
      const keys = await caches.keys().catch(() => []);
      await Promise.all(keys.map((key) => caches.delete(key))).catch(() => {});
      await self.registration.unregister().catch(() => {});
      const clients = await self.clients
        .matchAll({ type: "window", includeUncontrolled: true })
        .catch(() => []);
      for (const client of clients) {
        if (typeof client.navigate !== "function") continue;
        await client.navigate(client.url).catch(() => {});
      }
    })(),
  );
});
