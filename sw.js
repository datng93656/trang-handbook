/* Zero-dependency Offline Service Worker for Do Trang Client Handbook PWA */
const STATIC_CACHE = 'dotrang-static-v1';
const PAGE_CACHE = 'dotrang-pages-v1';
const VALID_CACHES = [STATIC_CACHE, PAGE_CACHE];

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/guide_round_plate.png',
  './assets/guide_vn_bowls.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(PRECACHE_URLS))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => !VALID_CACHES.includes(name))
            .map((name) => caches.delete(name))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

function isHtmlRequest(request, url) {
  if (request.mode === 'navigate' || request.destination === 'document') {
    return true;
  }
  const path = url.pathname || '';
  return path.endsWith('/') || path.endsWith('.html');
}

async function networkFirstHtml(request) {
  const pageCache = await caches.open(PAGE_CACHE);
  try {
    const networkResp = await fetch(request);
    if (networkResp && networkResp.ok) {
      pageCache.put(request, networkResp.clone());
    }
    return networkResp;
  } catch (_err) {
    const cached = (await pageCache.match(request)) || (await caches.match(request)) || (await caches.match('./index.html'));
    if (cached) {
      return cached;
    }
    return new Response(
      '<!DOCTYPE html><html lang="vi"><meta charset="utf-8"><title>Ngoại tuyến</title><body style="font-family:sans-serif;padding:24px;"><h2>Đang ngoại tuyến</h2><p>Chưa có bản lưu cục bộ. Vui lòng kết nối mạng và tải lại trang.</p></body></html>',
      { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}

async function cacheFirstAsset(request) {
  const cached = await caches.match(request);
  if (cached) {
    return cached;
  }
  try {
    const networkResp = await fetch(request);
    if (networkResp && networkResp.ok) {
      const staticCache = await caches.open(STATIC_CACHE);
      staticCache.put(request, networkResp.clone());
    }
    return networkResp;
  } catch (_err) {
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') {
    return;
  }
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }
  if (isHtmlRequest(request, url)) {
    event.respondWith(networkFirstHtml(request));
    return;
  }
  if (url.pathname.includes('/assets/') || url.pathname.endsWith('manifest.json')) {
    event.respondWith(cacheFirstAsset(request));
  }
});
