// Service Worker for PWA
const CACHE_NAME = '3slaw-v1';
const urlsToCache = [
  '/',
  '/index.html',
  '/chat.html',
  '/admin.html',
  '/document.html',
  '/search.html',
  '/css/style.css',
  '/js/app.js',
  '/js/db-service.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(urlsToCache))
  );
});

self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(response => response || fetch(event.request))
  );
});
