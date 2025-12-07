const CACHE_NAME = 'surge-fitness-v1';

// We need to cache something to be "valid"
const URLS_TO_CACHE = [
    '/',
    '/index.html',
    '/manifest.json',
    '/app-icon.png'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(URLS_TO_CACHE))
    );
});

self.addEventListener('fetch', event => {
    // A fetch handler is required for WebAPK generation.
    // We use a simple network-first strategy here to ensure fresh data for the app.
    event.respondWith(
        fetch(event.request).catch(() => caches.match(event.request))
    );
});
