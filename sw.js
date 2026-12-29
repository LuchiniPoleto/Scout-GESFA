/* Scout GESFA v2.0 — Service Worker (PWA leve e gratuito)
 * Estratégia:
 * - Nunca faz cache de requisições do Supabase / APIs externas autenticadas.
 * - HTML: Network-first (garante sempre a versão mais recente; offline usa cache).
 * - Assets estáticos (CSS/JS/imagens locais): Stale-while-revalidate.
 */
const CACHE_NAME = 'scout-gesfa-v2.1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './js/config.js',
  './js/auth.js',
  './js/core.js',
  './assets/logo-gesfa.png',
  './assets/fundo.jpg',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/favicon.png',
  './pages/painel.html',
  './pages/avisos.html',
  './pages/jovens.html',
  './pages/presenca.html',
  './pages/financeiro.html',
  './pages/filhos.html',
  './pages/perfil.html',
  './pages/usuarios.html',
  './pages/chefes.html',
  './pages/calendario.html',
  './pages/documentos.html'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(CORE_ASSETS).catch(() => {}))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Ignora chamadas externas (Supabase, CDN, YouTube, etc.)
  if (url.origin !== self.location.origin) return;

  const isHtml = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');

  if (isHtml) {
    event.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then(c => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then(m => m || caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(cached => {
      const fetchPromise = fetch(req).then(res => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy));
        }
        return res;
      }).catch(() => cached);
      return cached || fetchPromise;
    })
  );
});
