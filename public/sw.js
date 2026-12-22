// 홈 화면 앱(PWA)용. 페이지는 항상 인터넷에서 새로 받고, 연결이 끊겼을 때만 안내 화면을 보여 줌
// (Cloudflare가 /offline.html을 /offline으로 넘겨서 주소는 /offline으로 씀. 넘겨진 응답은 화면으로 못 씀)
// 사이트 내용을 저장하지 않으므로 옛 화면이 남지 않음
const C = "hanga-offline-v1";
self.addEventListener("install", e => { e.waitUntil(caches.open(C).then(c => c.add("/offline"))); self.skipWaiting(); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  if (e.request.mode !== "navigate") return;
  e.respondWith(fetch(e.request).catch(async () => (await caches.match("/offline")) || Response.error()));
});
