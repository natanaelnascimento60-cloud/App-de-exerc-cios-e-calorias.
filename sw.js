// Mude a versão sempre que alterar qualquer arquivo
const CACHE = 'fitcontrol-v11';
const LOCAIS = ['./','index.html','app.js','manifest.webmanifest','icon-192.png','icon-512.png'];
const EXTERNOS = ['https://cdn.tailwindcss.com/3.4.17','https://cdn.jsdelivr.net/npm/lucide@0.468.0/dist/umd/lucide.min.js','https://cdn.jsdelivr.net/npm/chart.js@4.4.7/dist/chart.umd.js','https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(async c => {
  await c.addAll(LOCAIS.map(u => new Request(u, { cache: 'reload' })));
  await Promise.all(EXTERNOS.map(async u => c.put(u, await fetch(u, { mode: 'no-cors' }))));
  await self.skipWaiting();
})));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('fitcontrol-') && k !== CACHE).map(k => caches.delete(k))))
  .then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'atualizar') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Fotos dos exercícios: cache próprio, mantido entre versões
  if (/^https:\/\/(raw\.githubusercontent\.com|cdn\.jsdelivr\.net\/gh)\/.*\.(jpg|gif)$/.test(e.request.url)) {
    return e.respondWith(caches.open('fotos-v1').then(async c => (await c.match(e.request.url)) || fetch(e.request.url).then(r => { if (r.ok || r.type === 'opaque') c.put(e.request.url, r.clone()); return r; })));
  }
  e.respondWith(caches.open(CACHE).then(async c => (await c.match(e.request)) || fetch(e.request)));
});
