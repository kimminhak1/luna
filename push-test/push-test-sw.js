// Luna web push TEST service worker (separate from v19.11 console).
// Scope is this folder only (./). No fetch handler: never intercepts pages.
self.addEventListener("install", (e) => { self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(self.clients.claim()); });

const ALARM_ACK_PATH = "/luna/alarm/ack";

function lunaAlarmCred(data) {
  const task = String((data && data.task) || "");
  const token = String((data && data.token) || "");
  if (!/^LunaAlarm_[A-Za-z0-9_]{1,64}$/.test(task) || token.length < 16 || token.length > 128) return null;
  return { task: task, token: token };
}

async function lunaTunnelBase() {
  const r = await fetch("../tunnel.json?_=" + Date.now(), { cache: "no-store" });
  if (!r.ok) throw new Error("tunnel.json HTTP " + r.status);
  const d = await r.json();
  const u = String((d && d.url) || "").trim().replace(/\/+$/, "");
  const x = new URL(u);
  if (x.protocol !== "https:" || !(x.hostname.endsWith(".ts.net") || x.hostname.endsWith(".trycloudflare.com"))) {
    throw new Error("bad tunnel url");
  }
  return u;
}

// Tap on a luna-alarm notification: ack on the PC (one-time token), no browser tab.
async function ackAlarmOnPc(data) {
  const cred = lunaAlarmCred(data);
  if (!cred) return false;
  const base = await lunaTunnelBase();
  const r = await fetch(base + ALARM_ACK_PATH, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(cred),
    mode: "cors",
    cache: "no-store",
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j || j.ok !== true) return false;
  await self.registration.showNotification("✅ PC 알람 확인 완료", {
    body: j.already_acked ? "이미 확인된 알람이에요." : "PC 알람 창과 소리도 바로 꺼졌어요.",
    tag: "luna-alarm-acked-" + cred.task,
    icon: "../icon-192.png",
    badge: "../icon-192.png",
    requireInteraction: false,
  });
  return true;
}

self.addEventListener("push", (e) => {
  let data = {};
  try { data = e.data ? e.data.json() : {}; }
  catch (_) { data = { title: "🌙 루나 테스트 푸시", body: e.data ? e.data.text() : "" }; }
  const title = data.title || "🌙 루나 테스트 푸시";
  const isAlarm = data.kind === "luna-alarm";
  const opts = {
    body: data.body || "",
    icon: "../icon-192.png",
    badge: "../icon-192.png",
    tag: data.tag || "luna-push-test",
    renotify: true,
    vibrate: [200, 100, 200],
    data: isAlarm
      ? { url: data.url || "./", kind: "luna-alarm", task: data.task || "", token: data.token || "" }
      : { url: data.url || "./" },
  };
  if (isAlarm) {
    if (Array.isArray(data.actions) && data.actions.length) opts.actions = data.actions;
    opts.requireInteraction = true;
  }
  e.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const d = e.notification.data || {};
  const target = d.url || "./";
  e.waitUntil((async () => {
    if (d.kind === "luna-alarm" && d.task && d.token) {
      try {
        if (await ackAlarmOnPc(d)) return;
      } catch (_) { /* fall back to the page below */ }
      await clients.openWindow(target);
      return;
    }
    const wins = await clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of wins) {
      if (w.url.includes("/luna/push-test") && "focus" in w) return w.focus();
    }
    return clients.openWindow(target);
  })());
});
