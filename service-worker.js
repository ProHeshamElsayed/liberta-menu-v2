const CACHE_NAME = 'liberta-menu-v2-v1';
const APP_SHELL = ['./','./index.html','./css/style.css','./js/app.js','./js/data.js','./js/firebase-sync.js','./js/published-data.js','./assets/logo.png','./assets/icon-192.png','./assets/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE_NAME).then(c => c.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => { if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !e.request.url.startsWith(self.location.origin)) return;
  e.respondWith(fetch(e.request, { cache: 'no-store' }).then(res => {
    if (res && res.status === 200) { const copy = res.clone(); caches.open(CACHE_NAME).then(c => c.put(e.request, copy)); }
    return res;
  }).catch(() => caches.match(e.request).then(cached => cached || caches.match('./index.html'))));
});
