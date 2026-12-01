/*
 * 专注森林 PWA 的 Service Worker。
 *
 * 预缓存 = 界面 + 3D 引擎 + 默认场景（树由 tree.js 按 Seed 现场生成，没有额外模型或贴图要下）。
 * vendor/forest3d.min.js 是版本锁定的 three(WebGPU)+ tree.js 摇树产物(约 1 MB),走缓存优先;
 * 它会随 scene.js 用到的类变化，重新生成或升级依赖时要同步升 CACHE 版本号;
 * 其余同源资源走网络优先，断网回退缓存，发版即自动更新。
 */
const CACHE = 'forest-v5';
const SHELL = [
  '/tools/focus-forest/',
  '/tools/focus-forest/?source=pwa',
  '/tools/focus-forest/css/style.css',
  '/tools/focus-forest/js/app.js',
  '/tools/focus-forest/js/core.js',
  '/tools/focus-forest/js/scene.js',
  '/tools/focus-forest/vendor/forest3d.min.js',
  '/tools/focus-forest/manifest.webmanifest',
  '/tools/focus-forest/icon-192.png',
  '/tools/focus-forest/icon.svg',
  '/tools/focus-forest/icon-512.png',
  // 树种 sheet 的缩略图(约 11 KB/张):离线第一次打开 sheet 也要有图。与 core.js 的 SPECIES 同步，测试会核对
  ...[
    'classic',
    'apple',
    'maple',
    'birch',
    'pine',
    'juniper',
    'cherry',
    'peach',
    'plum',
    'pear',
    'almond',
    'olive',
    'oak',
    'red-oak',
    'white-oak',
    'beech',
    'ash',
    'elm',
    'chestnut',
    'walnut',
    'hickory',
    'mahogany',
    'teak',
    'cedar',
    'spruce',
    'douglas-fir',
    'hemlock',
    'redwood',
    'sequoia',
  ].map((id) => `/tools/focus-forest/img/species/${id}.webp`),
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('forest-') && key !== CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// 完成通知(app.js 经 registration.showNotification 发出)被点开:聚焦已有窗口,没有就开一个
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const SCOPE = '/tools/focus-forest/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const open = list.find((client) => client.url.includes(SCOPE));
      return open ? open.focus() : self.clients.openWindow(SCOPE);
    })
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.location.origin)) return;

  // 版本锁定的 three 构建产物：缓存优先
  if (request.url.includes('/tools/focus-forest/vendor/')) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ??
          fetch(request).then((res) => {
            if (res.ok) caches.open(CACHE).then((cache) => cache.put(request, res.clone()));
            return res;
          })
      )
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const hit = await caches.match(request);
        if (hit) return hit;
        if (request.mode === 'navigate') return caches.match('/tools/focus-forest/');
        return Response.error();
      })
  );
});
