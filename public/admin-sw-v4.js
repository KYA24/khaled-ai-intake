// Keep the existing registration URL so installed consoles receive the fix.
// Admin needs live authentication and Firestore; do not substitute cached HTML
// for scripts, API responses, or routes when the network is unavailable.
self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", (event) =>
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("khaled-admin-")).map((key) => caches.delete(key)));
    await self.clients.claim();
  })()),
);
