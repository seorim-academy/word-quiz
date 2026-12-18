/* 서림 영단어 스피드 퀴즈 — 오프라인 캐시 서비스 워커 */
const CACHE = 'seorim-word-quiz-v7';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './robots.txt',
  './bgm.mp3',
  './seorim-logo.png',
  './icon-192.png',
  './icon-512.png',
  './fonts/Pretendard-Regular.woff',
  './fonts/Pretendard-Bold.woff',
  './fonts/Jua-Regular.woff',
  './fonts/Gaegu-Regular.woff',
  './fonts/Gaegu-Bold.woff'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.all(ASSETS.map((url) =>
        // Always precache from the network so a bumped CACHE never fills with stale HTTP-cached files.
        fetch(new Request(url, { cache: 'reload' })).then((res) => {
          if (!res || !res.ok) throw new Error('precache failed: ' + url);
          return cache.put(url, res);
        })
      )))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // 같은 출처의 앱 파일만 캐시한다. Firebase(gstatic.com, googleapis.com) 요청은 그대로 네트워크로 보낸다.
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((cache) => cache.put(req, copy));
        }
        return res;
      }).catch(() => {
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response('', { status: 504, statusText: 'offline' });
      });
    })
  );
});
