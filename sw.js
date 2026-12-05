// Console Play RU — сервис-воркер: сайт открывается как приложение и показывает последнюю версию даже без сети.
// Данные игроков (Google Apps Script) никогда не кэшируются здесь — их сайт берёт свежими.
// Страница всегда берётся из сети мимо кэша браузера, поэтому обновления видны сразу после загрузки на GitHub.
const CACHE = 'cpr-v2';
const SHELL = ['/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;          // API, шрифты и прочее — мимо
  if (req.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('.html')) {   // страница: всегда свежая из сети, без сети — копия
    e.respondWith(fetch(url.href, { cache: 'no-store', credentials: 'same-origin' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put('/', cp)); } return r; })
      .catch(() => caches.match('/')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; })));
});
