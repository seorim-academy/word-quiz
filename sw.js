/* 서림 영단어 스피드 퀴즈 — 오프라인 캐시 서비스 워커 */
const CACHE = 'seorim-word-quiz-v26';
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
  // <audio> 재생은 Range 요청을 보낼 수 있고, 206 부분 응답은 Cache API에 저장할 수 없다.
  // 캐시에 없을 때는 Range 헤더 없이 통째로 받아 캐시에 저장한 뒤 그 응답을 돌려준다.
  const wantsRange = req.headers.has('range');
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      const netReq = wantsRange ? new Request(url.href, { mode: 'same-origin', credentials: 'same-origin' }) : req;
      return fetch(netReq).then((res) => {
        if (res && res.ok && res.status === 200) {
          const copy = res.clone();
          const cacheKey = wantsRange ? new Request(url.href) : req;
          caches.open(CACHE).then((cache) => cache.put(cacheKey, copy)).catch(() => {});
        }
        return res;
      }).catch(() => {
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response('', { status: 504, statusText: 'offline' });
      });
    })
  );
});
