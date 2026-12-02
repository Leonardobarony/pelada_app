// A cada deploy, incremente a versão (pelada-v1 → pelada-v2), senão os celulares continuam com o app antigo.
const VERSAO = 'pelada-v13';
const ARQUIVOS = [
  './',
  './index.html',
  './ao-vivo.html',
  './manifest.json',
  './config.js',
  './vendor/firebase/firebase-app.js',
  './vendor/firebase/firebase-auth.js',
  './vendor/firebase/firebase-firestore.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

// cache: 'reload' busca da rede e ignora o cache HTTP do navegador (o GitHub Pages manda guardar
// por 10 min). Sem isso, a versão nova do cache podia nascer com o index.html antigo dentro.
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSAO)
      .then(c => c.addAll(ARQUIVOS.map(url => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(chaves => Promise.all(chaves.filter(k => k !== VERSAO).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache-first só para os arquivos do próprio site. Firestore, Auth e Google (outras origens)
// passam direto: o cache do elenco é feito pelo próprio Firestore.
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req).catch(() =>
      req.mode === 'navigate' ? caches.match('./index.html') : Response.error()
    ))
  );
});
