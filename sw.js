/* Superama — fonctionnement hors connexion.
   Les fichiers de l'app sont gardés en cache ; à chaque ouverture en ligne, ils sont mis à jour en arrière-plan. */
const CACHE = 'superama-v1-10';
const FILES = ['./', './index.html', './app.js', './runtime.js', './preact.min.js', './vendor-supabase.js', './sync.js', './manifest.webmanifest', './icons/apple-touch-icon-v3.png', './icons/icon-192-v3.png', './icons/icon-512-v3.png', './icons/logo-clair.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(caches.open(CACHE).then((cache) => cache.match(req).then((hit) => {
    const net = fetch(req).then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; }).catch(() => hit);
    return hit || net;
  })));
});
