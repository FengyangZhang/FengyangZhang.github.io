/* Offline cache for /escape/ only. Bump CACHE when assets change. */
const CACHE = 'xingzhu-escape-v72';

const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './sw.js',
  './css/game.css',
  './js/engine/audio.js',
  './js/td/layout.js',
  './js/td/levels.js',
  './js/td/sim.js',
  './js/td/progress.js',
  './js/td/render.js',
  './js/td/ui.js',
  './js/td/level2.js',
  './js/td/level3.js',
  './js/td/level4.js',
  './js/td/level5.js',
  './js/td/main.js',
  './js/td/spawn.js',
  './js/td/bgm.js',
  './audio/level1-childhood.mp3',
  './sprites/toddler.png',
  './sprites/toddler-portrait.png',
  './sprites/td/toddler-idle.png',
  './sprites/td/toddler-attack.png',
  './sprites/td/girl4-attack.png',
  './sprites/td/girl8-attack.png',
  './sprites/td/girl16-attack.png',
  './sprites/td/girl32-attack.png',
  './sprites/td/map.png',
  './sprites/td/cowboy.png',
  './sprites/td/dino.png',
  './sprites/td/slinky.png',
  './sprites/td/crab.png',
  './sprites/td/clown.png',
  './sprites/td/soldier.png',
  './sprites/td/bear.png',
  './sprites/td/map2.png',
  './sprites/td/girl4.png',
  './sprites/td/dora.png',
  './sprites/td/copter.png',
  './sprites/td/door.png',
  './sprites/td/cloth.png',
  './sprites/td/runner.png',
  './sprites/td/hug.png',
  './sprites/td/line.png',
  './sprites/td/teach.png',
  './sprites/td/map3.png',
  './sprites/td/girl8.png',
  './sprites/td/pupil.png',
  './sprites/td/owl.png',
  './sprites/td/broom.png',
  './sprites/td/pot.png',
  './sprites/td/glass.png',
  './sprites/td/robe.png',
  './sprites/td/troll.png',
  './sprites/td/ghost.png',
  './sprites/td/arch.png',
  './sprites/td/map4.png',
  './sprites/td/girl16.png',
  './sprites/td/pal.png',
  './sprites/td/bestie.png',
  './sprites/td/mom.png',
  './sprites/td/dad.png',
  './sprites/td/bully.png',
  './sprites/td/student.png',
  './sprites/td/thief.png',
  './sprites/td/cut.png',
  './sprites/td/exam.png',
  './sprites/td/map5.png',
  './sprites/td/landmark-google.png',
  './sprites/td/landmark-meta.png',
  './sprites/td/landmark-vmware.png',
  './sprites/td/landmark-asana.png',
  './sprites/td/girl32.png',
  './sprites/td/hubby.png',
  './sprites/td/doodle.png',
  './sprites/td/coffee.png',
  './sprites/td/gate.png',
  './sprites/td/lunch.png',
  './sprites/td/blame.png',
  './sprites/td/meet.png',
  './sprites/td/ticket.png',
  './sprites/td/deadline.png',
  './sprites/td/jam.png',
  './sprites/td/cake-0.png',
  './sprites/td/cake-1.png',
  './sprites/td/cake-2.png',
  './sprites/td/cake-3.png',
  './fonts/fusion-pixel-12px-zh_hans.woff2',
  './fonts/OFL.txt',
  './icons/apple-touch-icon.png',
  './icons/icon-32.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith('/escape')) return;
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.open(CACHE).then((cache) => cache.match(event.request, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response && response.ok) cache.put(event.request, response.clone());
        return response;
      }).catch(() => {
        if (event.request.mode === 'navigate') return cache.match('./index.html');
        return cache.match(event.request);
      });
    })),
  );
});
