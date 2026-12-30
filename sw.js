// Luna PWA service worker (v18.93)
// Strategy: network-first for everything (console HTML must never go stale),
// cache only as offline fallback for static assets. Push + notification click.
const CACHE = "luna-pwa-v18.93";
const STATIC_RE = /\/(icon-192\.png|icon-512\.png|apple-touch-icon\.png|manifest\.json)$/;

self.addEventListener("install", (e) => {
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // API / tunnel / cross-origin: never intercept.
  if (url.origin !== self.location.origin) return;
  if (STATIC_RE.test(url.pathname)) {
    e.respondWith(
      caches.match(e.request).then((hit) => {
        const net = fetch(e.request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy));
          }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }
  // API GETs (/luna/status, /luna/job, ...): passthrough, never intercept.
  if (e.request.mode !== "navigate") return;
  // Console page navigation: network only, offline message fallback.
  e.respondWith(
    fetch(e.request).catch(() =>
      new Response(
        "<!DOCTYPE html><html lang='ko'><meta charset='utf-8'>" +
        "<meta name='viewport' content='width=device-width,initial-scale=1'>" +
        "<body style='font-family:sans-serif;background:#0b1220;color:#e2e8f0;padding:32px'>" +
        "<h2>🌙 루나에 연결할 수 없어요</h2><p>네트워크나 PC 전원을 확인한 뒤 다시 열어 주세요.</p></body></html>",
        { headers: { "Content-Type": "text/html; charset=utf-8" } }
      )
    )
  );
});

self.addEventListener("push", (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; } catch (_) {
    data = { title: "🌙 루나", body: e.data ? e.data.text() : "" };
  }
  const title = data.title || "🌙 루나";
  e.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/luna/icon-192.png",
      badge: "/luna/icon-192.png",
      tag: data.tag || "luna",
      renotify: true,
      vibrate: [200, 100, 200],
      data: { url: data.url || "/luna/" },
    })
  );
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || "/luna/";
  e.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if (w.url.includes("/luna") && "focus" in w) return w.focus();
      }
      return clients.openWindow(target);
    })
  );
});
