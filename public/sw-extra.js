// Loaded by the generated service worker. Forces open clients to reload when a
// new version activates, so an old cached shell cannot stay in control. Every
// step is best-effort so a missing API cannot abort activation on mobile.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      await self.clients.claim().catch(() => {});
      const clients = await self.clients.matchAll({ type: "window" }).catch(() => []);
      for (const client of clients) {
        if (typeof client.navigate !== "function") continue;
        await client.navigate(client.url).catch(() => {});
      }
    })(),
  );
});
