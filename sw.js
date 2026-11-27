// Live Journey - Service Worker Offline Cache
const CACHE_NAME = 'live-journey-v1.0.5';
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './overlay.html',
  './manifest.json',
  './icons/icon.svg',
  './js/pix.js',
  './js/storage.js',
  './js/telemetry.js',
  './js/weather.js',
  './js/camera.js',
  './js/youtube.js',
  './js/hub.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[Live Journey SW] Pré-armazenando assets essenciais no cache offline');
      return cache.addAll(ASSETS_TO_CACHE).catch((err) => {
        console.warn('[Live Journey SW] Alguns assets não puderam ser pré-cacheados imediatamente:', err);
      });
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('[Live Journey SW] Removendo cache antigo:', key);
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Ignora requisições não GET ou requisições de stream/api externas pesadas
  if (event.request.method !== 'GET') return;
  
  const url = new URL(event.request.url);

  // Não cacheia chamadas diretas de tile map pesadas ou APIs meteorológicas dinâmicas para evitar estourar quota
  if (url.hostname.includes('tile.openstreetmap.org') || 
      url.hostname.includes('open-meteo.com') ||
      url.hostname.includes('googleapis.com')) {
    event.respondWith(
      fetch(event.request).catch(() => {
        return new Response(JSON.stringify({ offline: true }), {
          headers: { 'Content-Type': 'application/json' }
        });
      })
    );
    return;
  }

  // Estratégia Stale-While-Revalidate para UI e assets locais
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      }).catch(() => {
        // Fallback offline se a rede falhar
        return cachedResponse;
      });

      return cachedResponse || fetchPromise;
    })
  );
});