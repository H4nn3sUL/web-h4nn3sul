/* h4nn3sul · service worker
 * Strategy:
 *  - App shell (HTML, CSS, JS, fonts, icons): stale-while-revalidate after precache.
 *  - Navigations: network-first, fall back to cached page, then cached 404/offline shell.
 *  - Cross-origin requests (weather, markets APIs, tradingview, CAS library): never cached here.
 * Bump VERSION to invalidate everything on deploy.
 */
const VERSION = 'v1.0.3';
const SHELL_CACHE = `hs-shell-${VERSION}`;
const RUNTIME_CACHE = `hs-runtime-${VERSION}`;

const SHELL = [
  './',
  './index.html',
  './news.html',
  './markets.html',
  './math.html',
  './chemistry.html',
  './ops.html',
  './404.html',
  './manifest.webmanifest',
  './favicon.svg',
  './assets/css/app.css',
  './assets/css/pages.css',
  './assets/js/core.js',
  './assets/js/home.js',
  './assets/js/news.js',
  './assets/js/markets.js',
  './assets/js/math.js',
  './assets/js/elements.js',
  './assets/js/chemistry.js',
  './assets/js/ops.js',
  './assets/fonts/instrument-serif-latin.woff2',
  './assets/fonts/instrument-serif-latin-italic.woff2',
  './assets/fonts/manrope-latin-var.woff2',
  './assets/fonts/dm-mono-latin-400.woff2',
  './assets/fonts/dm-mono-latin-500.woff2',
  './assets/img/icon-192.png',
  './assets/img/icon-512.png',
  './assets/img/apple-touch-icon.png',
  './assets/img/og-image.png'
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    // addAll is atomic; add individually so one missing optional file does not abort the install
    await Promise.all(SHELL.map(url => cache.add(new Request(url, { cache: 'reload' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== SHELL_CACHE && k !== RUNTIME_CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data === 'SKIP_WAITING') self.skipWaiting();
});

function isCacheable(response) {
  return response && response.ok && (response.type === 'basic' || response.type === 'default');
}

async function networkFirstPage(request) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const fresh = await fetch(request);
    if (isCacheable(fresh)) cache.put(request, fresh.clone()).catch(() => {});
    return fresh;
  } catch {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    const url = new URL(request.url);
    // If the page itself is unknown, try a matching precached page name, else 404 page.
    const direct = await cache.match('./' + url.pathname.split('/').pop());
    if (direct) return direct;
    const notFound = await cache.match('./404.html');
    return notFound || new Response('<h1>Offline</h1><p>Keine Verbindung und keine gespeicherte Seite verfügbar.</p>', {
      status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' }
    });
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(SHELL_CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  const network = fetch(request).then(response => {
    if (isCacheable(response)) cache.put(request, response.clone()).catch(() => {});
    return response;
  }).catch(() => null);
  if (cached) return cached;
  const fresh = await network;
  if (fresh) return fresh;
  return new Response('', { status: 504, statusText: 'Offline' });
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // never intercept cross-origin APIs or CDNs
  if (url.pathname.endsWith('/sw.js')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request));
    return;
  }
  // Static same-origin assets
  if (/\.(?:css|js|woff2?|png|svg|ico|webmanifest|json)$/i.test(url.pathname) || url.pathname.endsWith('/')) {
    event.respondWith(staleWhileRevalidate(request));
  }
});
