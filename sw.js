// ============================================================
// Service Worker：App Shell 缓存（手机端离线可玩）
// 策略：导航网络优先（no-store 强制最新），资源缓存优先
// ============================================================
const CACHE = 'crystal-gomoku-v1.2.0';

const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(SHELL))
      .catch(() => {}),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  // file:// 协议（Electron）下不劫持任何请求
  if (location.protocol === 'file:') return;
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 只处理同源请求
  if (url.origin !== location.origin) return;

  // 资源文件（带 hash）与图标：缓存优先
  if (url.pathname.includes('/assets/') || url.pathname.includes('/icons/')) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
            return res;
          }),
      ),
    );
    return;
  }

  // 页面/导航：网络优先（禁用 HTTP 缓存，保证拿到最新版本），失败回退缓存
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req, { cache: 'no-store' })
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }

  // 其他：网络优先，失败回退
  e.respondWith(
    fetch(req).catch(() => caches.match(req).then((hit) => hit || caches.match('./index.html'))),
  );
});
