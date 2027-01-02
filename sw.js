/* 2027 日志本 的 service worker
   策略：缓存优先 + 后台更新（stale-while-revalidate）
   - 核心文件（index.html、manifest）必须缓存成功才安装；图标、圆体字体逐个尽力缓存，缺一个不影响安装
   - 导航请求优先回缓存；断网时回退到缓存的 index.html，不会白屏
   改了页面内容不必动这里，下次打开自动换新；只有想强制所有设备立刻换新时，才把 CACHE 的 v9 改成 v10、v11…… */
const CACHE = 'riji-2027-v9';

const CORE = [
  './index.html',
  './manifest.json'
];

const EXTRAS = [
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './round-font.css',
  './fonts/round-1.woff2',
  './fonts/round-2.woff2',
  './fonts/round-3.woff2'
];

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE.map(u => new Request(u, { cache: 'reload' })));
    await Promise.all(EXTRAS.map(u =>
      cache.add(new Request(u, { cache: 'reload' })).catch(() => {})
    ));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  /* 页面导航：缓存优先，后台更新；缓存缺失时回退到 ./index.html */
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./index.html'));
      const fresh = fetch(req).then(async res => {
        if (res && res.ok) {
          try { await cache.put('./index.html', res.clone()); } catch (err) {}
        }
        return res;
      }).catch(() => null);
      if (cached) {
        e.waitUntil(fresh.catch(() => {}));
        return cached;
      }
      const res = await fresh;
      return res || new Response(
        '<!doctype html><meta charset="utf-8"><p style="font-family:sans-serif;padding:24px;line-height:1.8">离线中，暂时打不开这一页。请联网后再试。</p>',
        { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
      );
    })());
    return;
  }

  /* 其余静态资源：缓存优先，后台更新 */
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(req, { ignoreSearch: true });
    const fresh = fetch(req).then(async res => {
      if (res && res.ok) {
        try { await cache.put(req, res.clone()); } catch (err) {}
      }
      return res;
    }).catch(() => null);
    if (cached) {
      e.waitUntil(fresh.catch(() => {}));
      return cached;
    }
    const res = await fresh;
    return res || new Response('', { status: 504, statusText: 'Offline' });
  })());
});
