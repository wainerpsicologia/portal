/* Portal Wainer · service worker: app instalável e notificações push.
   Não guarda páginas em cache (o portal sempre carrega a versão nova); só mostra uma página
   simples quando não há internet. O push vem da Edge Function portal-push. */
const OFFLINE = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Portal Wainer</title>'
  + '<body style="font-family:system-ui;background:#f3ede2;color:#073f3e;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px">'
  + '<div><h1 style="font-size:22px">Sem internet</h1><p>O Portal Wainer precisa de conexão. Assim que voltar, toque abaixo.</p>'
  + '<button onclick="location.reload()" style="font:inherit;font-weight:700;padding:10px 18px;border-radius:12px;border:0;background:#21776a;color:#fff">Tentar de novo</button></div>';

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", e => {
  if(e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(() => new Response(OFFLINE, {headers: {"Content-Type": "text/html; charset=utf-8"}})));
});

self.addEventListener("push", e => {
  let d = {};
  try{ d = e.data ? e.data.json() : {}; }catch(_){ d = {title: "Portal Wainer", body: e.data ? e.data.text() : ""}; }
  e.waitUntil((async () => {
    if(typeof d.badge === "number" && self.navigator.setAppBadge) try{ d.badge ? await self.navigator.setAppBadge(d.badge) : await self.navigator.clearAppBadge(); }catch(_){}
    const janelas = await self.clients.matchAll({type: "window", includeUncontrolled: true});
    janelas.forEach(c => c.postMessage({portalPush: d}));
    // com o portal aberto e na frente, a própria página mostra o aviso e toca o som
    if(janelas.some(c => c.focused && c.visibilityState === "visible")) return;
    await self.registration.showNotification(d.title || "Portal Wainer", {
      body: d.body || "", tag: d.tag, renotify: true, icon: "icon-192.png", badge: "icon-badge-96.png",
      data: {url: d.url || "./", conversa: d.conversa || null, notif: d.notif || null}, vibrate: [120, 60, 120]
    });
  })());
});

self.addEventListener("notificationclick", e => {
  e.notification.close();
  const d = e.notification.data || {};
  e.waitUntil((async () => {
    const janelas = await self.clients.matchAll({type: "window", includeUncontrolled: true});
    const mesmo = janelas.find(c => new URL(c.url).origin === self.location.origin);
    if(mesmo && (d.conversa || d.notif)){
      await mesmo.focus();
      mesmo.postMessage({portalAbrir: d});
      return;
    }
    await self.clients.openWindow(d.url || "./");
  })());
});
