importScripts("/shared.js");

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

// Push payloads are encrypted with the family key; decrypt them here so
// notification text never passes through any server in readable form.
self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let n = { title: "אבא-טקסי", body: "יש עדכון חדש", tag: "update" };
      try {
        const secret = await Shared.kvGet("secret");
        if (secret && event.data) {
          const { key } = await Shared.deriveKeys(secret);
          const msg = await Shared.open(key, event.data.json());
          if (msg && msg.title) n = msg;
        }
      } catch (e) {
        // fall back to the generic text
      }
      await self.registration.showNotification(n.title, {
        body: n.body,
        tag: n.tag || "update",
        renotify: true,
        icon: "/icons/icon-192.png",
        badge: "/icons/badge-96.png",
        dir: "rtl",
        lang: "he",
        data: { url: "/" },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const c of all) {
        if ("focus" in c) return c.focus();
      }
      return self.clients.openWindow("/");
    })(),
  );
});
