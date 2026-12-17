// Guarda la página y las librerías para que abra sin internet.
// Los modelos los guarda cada librería por su cuenta (Cache API e IndexedDB).
const VERSION = 'monstruito-v3';
const BASICO = [
  './', './index.html', './app.js',
  './lib/transformers.min.js', './lib/diffusers.min.js',
  './lib/ort/ort-wasm-simd-threaded.asyncify.mjs', './lib/ort/ort.webgpu.min.mjs', './lib/pintorcito.onnx', './lib/ort/ort-wasm-simd-threaded.asyncify.wasm',
  './lib/fuentes/fredoka-latin-500-normal.woff2', './lib/fuentes/fredoka-latin-600-normal.woff2',
  './lib/fuentes/atkinson-hyperlegible-latin-400-normal.woff2', './lib/fuentes/atkinson-hyperlegible-latin-700-normal.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(BASICO)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('monstruito-') && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/models/') || e.request.headers.has('range')) return;
  // Red primero (para recibir cambios); si no hay red, lo guardado.
  e.respondWith(
    fetch(e.request).then((r) => {
      if (r.ok) { const copia = r.clone(); caches.open(VERSION).then((c) => c.put(e.request, copia)); }
      return r;
    }).catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
