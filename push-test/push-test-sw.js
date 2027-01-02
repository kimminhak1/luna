// Luna web push TEST service worker (separate from v19.11 console).
// Scope is this folder only (./). No fetch handler: never intercepts pages.
self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(self.clients.claim()); });

self.addEventListener("push", (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; }
  catch (_) { data = { title: "🌙 루나 테스트 푸시", body: e.data ? e.data.text() : "" }; }
  const title = data.title || "🌙 루나 테스트 푸시";
  e.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "../icon-192.png",
      badge: "../icon-192.png",
      tag: data.tag || "luna-push-test",
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url: data.url || "./" },
    })
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (w.url.includes("/luna/push-test") && "focus" in w) return w.focus();
      }
      return clients.openWindow(target);
    })
  );
});
