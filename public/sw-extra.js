// Loaded by the generated service worker. Forces open clients to reload when a
// new version activates, so an old cached shell cannot stay in control.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim();
      const clients = await self.clients.matchAll({ type: "window" });
      await Promise.allSettled(clients.map((client) => client.navigate(client.url)));
    })(),
  );
});
