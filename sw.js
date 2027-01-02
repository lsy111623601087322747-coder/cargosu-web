/* 카고수(CARGOSU) 서비스워커 — Network-first
 * 원칙: 온라인일 때는 HTML·JS·CSS·PDF·이미지 모두 항상 네트워크에서 최신 라이브 버전을 받는다.
 *      캐시는 '오프라인일 때만' 보여 주는 폴백 용도로만 쓴다. (구버전 캐시 고착 금지)
 * 배포: 사이트 루트 /sw.js — 내용을 바꾸면 CACHE_NAME 의 버전을 올린다.
 */
const CACHE_NAME = 'cargosu-nf-v1';
const OFFLINE_FALLBACK = '/';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.add(new Request(OFFLINE_FALLBACK, { cache: 'no-cache' })))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  // 외부 도메인(GA·폼·결제 등)은 서비스워커가 관여하지 않는다.
  if (url.origin !== self.location.origin) return;
  // 매니페스트·서비스워커 자체는 캐시하지 않고 항상 네트워크에서 읽는다.
  if (url.pathname === '/sw.js' || url.pathname === '/manifest.webmanifest') return;

  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.ok && res.status === 200 && res.type === 'basic' && !res.redirected) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req, { ignoreSearch: req.mode === 'navigate' });
        if (cached) return cached;
        if (req.mode === 'navigate') {
          const fallback = await caches.match(OFFLINE_FALLBACK);
          if (fallback) return fallback;
        }
        return new Response('오프라인 상태입니다. 인터넷에 연결한 뒤 다시 시도해 주세요.', {
          status: 503,
          statusText: 'Offline',
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      })
  );
});
