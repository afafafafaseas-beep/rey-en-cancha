// Service worker: guarda la app en el celular para que funcione sin internet.
// Al publicar una versión nueva, cambiá CACHE (y VERSION_APP en js/version.js).

const CACHE = 'rey-en-cancha-1.1.0';

const ARCHIVOS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'icons/icono.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
  'icons/apple-touch-icon.png',
  'js/main.js',
  'js/iconos.js',
  'js/version.js',
  'js/ui.js',
  'js/db.js',
  'js/datos.js',
  'js/acciones.js',
  'js/demo.js',
  'js/logica/config.js',
  'js/logica/partido.js',
  'js/logica/cola.js',
  'js/logica/planteles.js',
  'js/logica/nombres.js',
  'js/logica/fechas.js',
  'js/logica/estadisticas.js',
  'js/logica/tiempos.js',
  'js/logica/respaldo.js',
  'js/logica/historial.js',
  'js/pantallas/comunes.js',
  'js/pantallas/inicio.js',
  'js/pantallas/cancha.js',
  'js/pantallas/equipo.js',
  'js/pantallas/sueltos.js',
  'js/pantallas/marcador.js',
  'js/pantallas/resultado.js',
  'js/pantallas/estadisticas.js',
  'js/pantallas/tarjeta.js',
  'js/pantallas/ranking.js',
  'js/pantallas/jugadores.js',
  'js/pantallas/config.js',
  'js/pantallas/respaldo.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k.startsWith('rey-en-cancha-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'actualizar') self.skipWaiting();
});

// Primero lo guardado (funciona sin señal); si no está, lo busca en internet y lo guarda.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then(
      (r) =>
        r ||
        fetch(req).then((resp) => {
          if (resp.ok && resp.type === 'basic') {
            const copia = resp.clone();
            caches.open(CACHE).then((c) => c.put(req, copia));
          }
          return resp;
        }).catch(() => (req.mode === 'navigate' ? caches.match('index.html') : Response.error())),
    ),
  );
});
