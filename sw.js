const CACHE_NAME = 'jeux-v35';
const FILES_TO_CACHE = [
  '/jeuxdesociete.html',
  '/categorie.js',
  '/categorie.css',
  '/fond.css',
  '/firebase-config.js',
  '/favicon-32.png',
  '/7wonders.html',
  '/qwirkle.html',
  '/tickettoride.html',
  '/tickettoride-rs.html',
  '/flip7.html',
  '/ladamepique.html',
  '/compteurgeneral.html',
  '/cg-tournoi.js',
  '/style.css',
  '/version.js',
  '/theme-toggle.js',
  '/page-controls.js',
  '/sw-register.js',
  '/shape-transfer.html',
  '/chips.html',
  '/circuit.html',
  '/circuit.js',
];

const CACHED_PATHS = new Set(FILES_TO_CACHE);

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(FILES_TO_CACHE))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  if (!CACHED_PATHS.has(url.pathname)) return;

  // Pages : le réseau d'abord (une mise à jour se voit tout de suite), le cache seulement hors ligne
  if (e.request.mode === 'navigate' || url.pathname.endsWith('.html')) {
    e.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        try {
          const res = await fetch(e.request, { cache: 'no-store' });
          if (res.ok && !res.redirected) cache.put(e.request, res.clone());
          return res;
        } catch (err) {
          return (await cache.match(e.request, { ignoreSearch: true })) || Response.error();
        }
      })
    );
    return;
  }

  e.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(e.request);

      const networkFetch = fetch(e.request)
        .then((res) => {
          // une page refusée par le serveur (api/page.php) revient redirigée : ne pas la garder à la place de la vraie
          if (res.ok && !res.redirected) cache.put(e.request, res.clone());
          return res;
        })
        .catch(() => null);

      // Sert le cache immédiatement si disponible, met à jour en arrière-plan
      return cached || networkFetch;
    })
  );
});
