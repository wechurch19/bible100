importScripts('config.js');
var SHELL = 'bible100-shell';
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SHELL).then(function (c) { return c.addAll(['./', './index.html', './config.js', './manifest.json']); }).then(function () { return self.skipWaiting(); }));
});
/* 화면 파일은 저장본으로 바로 열고, 새 파일은 뒤에서 받아 다음에 적용 */
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  var cache = caches.open(SHELL);
  var fresh = cache.then(function (c) {
    return fetch(e.request, { cache: 'no-cache' }).then(function (r) { if (r.ok) c.put(e.request, r.clone()); return r; });
  });
  e.respondWith(cache.then(function (c) { return c.match(e.request, { ignoreSearch: true }); }).then(function (hit) { return hit || fresh; }));
  e.waitUntil(fresh.catch(function () {}));
});
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });

var KEY = self.registration.scope + '__badge';
function count(reset) {
  return caches.open('bible100-meta').then(function (c) {
    return c.match(KEY).then(function (r) { return r ? r.text() : '0'; }).then(function (t) {
      var n = reset ? 0 : (parseInt(t, 10) || 0) + 1;
      return c.put(KEY, new Response(String(n))).then(function () { return n; });
    });
  }).catch(function () { return reset ? 0 : 1; });
}
/* 앱이 꺼져 있어도 받는 알림. 신호를 받으면 서버에 문구를 물어봅니다 */
self.addEventListener('push', function (e) {
  var text = self.registration.pushManager.getSubscription().then(function (s) {
    return fetch(self.API_URL, { method: 'POST', body: JSON.stringify({ fn: 'apiPushLatest', args: [s.endpoint] }) });
  }).then(function (r) { return r.json(); }).then(function (r) { return r.data; }).catch(function () { return ''; });
  e.waitUntil(Promise.all([text, count()]).then(function (v) {
    if (self.navigator.setAppBadge) self.navigator.setAppBadge(v[1]).catch(function () {});
    return self.registration.showNotification('100일 성경통독', {
      body: v[0] || '새 소식이 있습니다. 눌러서 확인하세요.',
      icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'bible100', renotify: true, vibrate: [200, 100, 200]
    });
  }));
});
self.addEventListener('message', function (e) { if (e.data === 'clear') e.waitUntil(count(true)); });
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(count(true).then(function () { return self.clients.matchAll({ type: 'window', includeUncontrolled: true }); }).then(function (list) {
    for (var i = 0; i < list.length; i++) if (list[i].url.indexOf(self.registration.scope) === 0) return list[i].focus();
    return self.clients.openWindow('./');
  }));
});
