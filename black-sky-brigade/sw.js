// The game used to keep an offline copy of itself. This clears that copy (and only that), then removes itself.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => { await caches.delete('bsb-offline'); await self.registration.unregister(); })()));
