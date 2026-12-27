const CACHE_NAME = '3d-2048-v8.1.3';
const CACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './favicon.svg',
  './src/styles/base.css',
  './src/styles/hud.css',
  './src/styles/modals.css',
  './src/styles/themes.css',
  './src/aiBot.js',
  './src/arenaStage.js',
  './src/board.js',
  './src/boss3D.js',
  './src/bossManager.js',
  './src/bossShaders.js',
  './src/bossVfx.js',
  './src/celestialTextures.js',
  './src/dailyStreak.js',
  './src/dpadController.js',
  './src/gameLogic.js',
  './src/ghostPreview.js',
  './src/hudEffects.js',
  './src/i18n.js',
  './src/inputManager.js',
  './src/main.js',
  './src/minecraftBlocks.js',
  './src/moveEngine.js',
  './src/particles.js',
  './src/persistence.js',
  './src/planetaryBlocks.js',
  './src/questConfig.js',
  './src/questEffects.js',
  './src/questManager.js',
  './src/sceneManager.js',
  './src/shareManager.js',
  './src/sound.js',
  './src/soundBgm.js',
  './src/soundFanfares.js',
  './src/soundProfiles.js',
  './src/spellController.js',
  './src/telemetry.js',
  './src/textureManager.js',
  './src/tile.js',
  './src/tileGeometries.js',
  './src/tilePalettes.js',
  './src/tilepediaExhibit.js',
  './src/tilePrestige.js',
  './src/tilePrestigeArt.js',
  './src/trophy.js',
  './src/trophyBossMesh.js',
  './src/trophyChampionsMesh.js',
  './src/trophyTextures.js',
  './src/uiBinder.js',
  './src/uiConfig.js',
  './src/locales/en.js',
  './src/locales/ja.js',
  './src/locales/ko.js',
  './src/locales/vi.js',
  './libs/three.module.js',
  './libs/gsap.module.js',
  './libs/controls/OrbitControls.js',
  './libs/geometries/RoundedBoxGeometry.js',
  './assets/backgrounds/cat_moon.webp',
  './assets/backgrounds/elmo_fire.webp',
  './assets/backgrounds/patrick_space.webp',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/memes/cat_crying.png',
  './assets/memes/cheems_crying.png',
  './assets/memes/clown_makeup.jpg',
  './assets/memes/disaster_girl.jpg',
  './assets/memes/elmo_burn.png',
  './assets/memes/patrick_lost.png',
  './assets/memes/pikachu_shocked.jpg',
  './assets/memes/sad_escobar.jpg'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CACHE_URLS)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// Network-First caching strategy: Always attempt fresh fetch from network and update cache;
// fallback to cache only when offline or network fails.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (event.request.url.startsWith(self.location.origin) && networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          const canonicalUrl = new URL(event.request.url);
          canonicalUrl.search = '';
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(canonicalUrl.href, responseClone);
          }).catch(() => {});
        }
        return networkResponse;
      })
      .catch(async () => {
        const cached = await caches.match(event.request, { ignoreSearch: true });
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          return (await caches.match('./index.html')) || (await caches.match('./'));
        }
        return new Response('', { status: 408, statusText: 'Offline' });
      })
  );
});
