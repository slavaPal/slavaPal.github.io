// Console Play RU — сервис-воркер: сайт открывается как приложение и показывает последнюю версию даже без сети.
// Данные игроков (Google Apps Script) никогда не кэшируются здесь — их сайт берёт свежими.
// Страница каждый раз сверяется с сервером, поэтому обновления видны сразу после загрузки на GitHub.
// Если страница не менялась, сервер отвечает коротким «не изменилось» (304), и её не нужно скачивать заново (~140 КБ).
const CACHE = 'cpr-v3';
const SHELL = ['/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => {}).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;          // API, шрифты и прочее — мимо
  if (req.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('.html')) {   // страница: всегда сверяется с сервером, без сети — копия
    e.respondWith(fetch(url.href, { cache: 'no-cache', credentials: 'same-origin' }).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put('/', cp)); } return r; })
      .catch(() => caches.match('/')));
    return;
  }
  // картинки и иконки: сразу из кэша, а в фоне — свежая копия (замена картинки на GitHub дойдёт со следующего захода)
  e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => {
    const net = fetch(req).then(r => { if (r.status === 200) c.put(req, r.clone()).catch(() => {}); return r; }).catch(() => hit || Response.error());
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })));
});
