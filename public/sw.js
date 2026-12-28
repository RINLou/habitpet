// sw.js — PWA 离线缓存（v13.2：齐备 30 张透明底立绘 + 愿望球，共 46 项 ~1.56 MB，较旧版 11.02 MB 瘦身 86%）
// 策略：/api/ 与 /apk/ 一律不拦；页面入口 network-first；
// 预缓存仅包含核心 Shell + 愿望球 + 全部 30 张新版 512×512 透明底立绘；
// 其他静态资源运行时按需缓存且严格校验 res.ok，防 403/500 HTML 污染缓存。
const CACHE = 'hp-v35';
const ASSETS = [
  '/',
  '/index.html',
  '/app.js?v=35',
  '/audio.js?v=35',
  '/style.css?v=35',
  '/anim/player.js?v=35',
  '/runtime-config.js?v=35',
  '/manifest.json',
  '/lib/species.umd.js?v=35',
  '/lib/localstore.js?v=35',
  '/lib/engine.umd.js?v=35',
  '/lib/battle.umd.js?v=35',
  '/lib/adventure.umd.js?v=35',
  '/lib/local.js?v=35',
  '/img/icon-192.png',
  '/img/wishball.webp',
  '/img/species/firam/adult.webp',
  '/img/species/volt/adult.webp',
  '/img/species/tidal/adult.webp',
  '/img/species/night/adult.webp',
  '/img/species/luna/adult.webp',
  '/img/species/mount/adult.webp',
  '/img/species/thorn/adult.webp',
  '/img/species/rime/adult.webp',
  '/img/species/kirin/adult.webp',
  '/img/species/dragon/adult.webp',
  '/img/species/firam/baby.webp',
  '/img/species/volt/baby.webp',
  '/img/species/tidal/baby.webp',
  '/img/species/night/baby.webp',
  '/img/species/luna/baby.webp',
  '/img/species/mount/baby.webp',
  '/img/species/thorn/baby.webp',
  '/img/species/rime/baby.webp',
  '/img/species/kirin/baby.webp',
  '/img/species/dragon/baby.webp',
  '/img/species/firam/awaken.webp',
  '/img/species/volt/awaken.webp',
  '/img/species/tidal/awaken.webp',
  '/img/species/night/awaken.webp',
  '/img/species/luna/awaken.webp',
  '/img/species/mount/awaken.webp',
  '/img/species/thorn/awaken.webp',
  '/img/species/rime/awaken.webp',
  '/img/species/kirin/awaken.webp',
  '/img/species/dragon/awaken.webp'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.pathname.startsWith('/api/') || url.pathname.startsWith('/apk/')) return;
  if (e.request.mode === 'navigate' || url.pathname === '/' || url.pathname.endsWith('/index.html')) {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy));
          }
          return res;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }
  e.respondWith(
    caches.match(e.request).then((hit) => {
      const fresh = fetch(e.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy));
          }
          return res;
        })
        .catch(() => hit);
      return hit || fresh;
    })
  );
});
