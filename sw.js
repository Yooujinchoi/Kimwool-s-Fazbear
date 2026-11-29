/* 오프라인 실행용 서비스 워커
   - 게임 파일을 폰에 저장해 두고, 인터넷이 없어도 저장된 걸로 실행
   - 인터넷이 있으면 index.html 은 항상 새로 받아옴 → 깃허브에 올린 새 버전이 바로 적용
   - 다른 파일(사진/소리)은 저장된 걸 먼저 쓰고 뒤에서 몰래 새로 받아 둠 → 다음 실행 때 적용 */
const CACHE = 'nosbug-v8';
const FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'boss.webp', 'kimul.webp', 'seoho.webp', 'yunhyuk.webp', 'minjun.webp', 'seunghyun.webp', 'robot.glb',
  'flash_sting.mp3', 'win_song.mp3', 'door.mp3', 'lobby_music.mp3', 'vent_crawl.mp3', 'footstep.mp3',
  'icon-192.png', 'icon-512.png', 'icon-maskable.png', 'apple-touch-icon.png',
  'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(f => c.add(f).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// 페이지가 이미 불러온 파일 목록(three.js 부품, 글꼴 등)을 보내주면 전부 저장
self.addEventListener('message', e => {
  if(!e.data || e.data.type !== 'cache') return;
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(e.data.urls.map(u =>
    c.match(u).then(hit => hit || fetch(u, { mode: u.startsWith(self.location.origin) ? 'same-origin' : 'cors' })
      .catch(() => fetch(u, { mode: 'no-cors' }))
      .then(r => (r.ok || r.type === 'opaque') && c.put(u, r)).catch(() => {}))
  ))));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);
  const sameOrigin = url.origin === self.location.origin;
  // 페이지(index.html): 인터넷 먼저, 안 되면 저장본
  if(req.mode === 'navigate' || (sameOrigin && /\/(index\.html)?$/.test(url.pathname))){
    e.respondWith(fetch(req).then(r => {
      if(r.ok){ const cp = r.clone(); caches.open(CACHE).then(c => c.put('index.html', cp)); }
      return r;
    }).catch(() => caches.match('index.html').then(r => r || caches.match('./'))));
    return;
  }
  // 나머지: 저장본 먼저 (같은 사이트 파일은 뒤에서 새로 받아 둠)
  e.respondWith(caches.match(req, { ignoreSearch: sameOrigin }).then(hit => {
    const net = fetch(req).then(r => {
      if(r.ok || r.type === 'opaque'){ const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
      return r;
    });
    if(hit){ if(sameOrigin) net.catch(() => {}); return hit; }
    return net;
  }));
});
