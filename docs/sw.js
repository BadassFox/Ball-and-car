// Keeps a full copy on the device. Change VERSION with every release.
const VERSION = 'v6';
const FILES = ['index.html', 'style.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable.png',
  'js/main.js', 'js/words.js', 'js/turns.js', 'js/quality.js', 'js/stage.js', 'js/balls3.js', 'js/letters.js', 'js/toss.js', 'js/models.js', 'js/naming.js', 'js/scenes/common.js', 'js/scenes/machine.js', 'js/scenes/tower.js', 'js/scenes/garage.js', 'js/scenes/bowling.js', 'js/scenes/houses.js', 'js/scenes/train.js', 'vendor/three.js', 'js/audio-math.js', 'js/backup.js', 'js/clock.js', 'js/store.js', 'js/sound.js', 'js/art.js', 'js/fx.js', 'js/flat/balls.js', 'js/show.js', 'js/flat/machine.js', 'js/flat/garage.js', 'js/flat/train.js', 'js/flat/bigword.js', 'js/music.js', 'js/effects.js', 'js/gate.js', 'js/grownup.js'];
const NAME = `car-app-${VERSION}`;
self.addEventListener('install', (e) => {
  self.skipWaiting(); // the page decides when it is safe to reload
  e.waitUntil(caches.open(NAME).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('car-app-') && k !== NAME) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(NAME);
    return (await c.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true })) || fetch(e.request);
  })());
});
