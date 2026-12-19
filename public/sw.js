/**
 * 离线缓存:第一次联网打开后,把页面、脚本、样式、字体和教学样板数据留在本机。
 * 更新时让用户点一次「刷新」,避免一直用旧版。
 */

const CACHE = 'bimxray-shell-2026-12-19';
const scope = self.registration.scope;
const core = [
  scope,
  new URL('index.html', scope).href,
  new URL('manifest.webmanifest', scope).href,
  new URL('icon.svg', scope).href,
  new URL('pet/pet.svg?v=20261217', scope).href,
  new URL('pet/idle.gif?v=20261217', scope).href,
  new URL('pet/happy.gif?v=20261217', scope).href,
  new URL('pet/sleeping.gif?v=20261217', scope).href,
  new URL('pet/thinking.gif?v=20261217', scope).href,
  new URL('pet/walk.gif?v=20261217', scope).href,
  new URL('pet/working.gif?v=20261217', scope).href,
  new URL('pet/idle.png?v=20261217', scope).href,
  new URL('pet/happy.png?v=20261217', scope).href,
  new URL('pet/sleeping.png?v=20261217', scope).href,
  new URL('pet/thinking.png?v=20261217', scope).href,
  new URL('pet/walk.png?v=20261217', scope).href,
  new URL('pet/working.png?v=20261217', scope).href,
  new URL('data/zones.json', scope).href,
  new URL('data/cost-rules.json', scope).href,
  new URL('data/pet-faq.json', scope).href,
  new URL('data/anchors.json', scope).href,
  new URL('fonts/chiron/chiron.css', scope).href,
  new URL('fonts/chiron/chiron.woff2', scope).href,
  new URL('fonts/trw/trw.css', scope).href,
  new URL('fonts/trw/trw-ud-mincho.woff2', scope).href,
];

async function cacheIndexAssets(cache) {
  // index.html 里带哈希的 JS / CSS 名字每次构建都会变,安装时跟着页面抓一遍
  try {
    const response = await fetch(new URL('index.html', scope).href, { cache: 'reload' });
    if (!response.ok) return;
    const html = await response.text();
    const urls = new Set();
    const pattern = /(?:src|href)="([^"]+)"/g;
    let match = pattern.exec(html);
    while (match) {
      try {
        const url = new URL(match[1], scope);
        if (url.origin === self.location.origin) urls.add(url.href);
      } catch (error) {}
      match = pattern.exec(html);
    }
    await Promise.all(
      Array.from(urls).map((url) => cache.add(url).catch(() => {})),
    );

    // 扫码组件是点开扫码页才加载的分块,第一次在线打开时顺手存下来,
    // 这样只联网打开过一次,之后飞行模式也能扫码。
    await Promise.all(Array.from(urls).filter((url) => /\.js(\?|$)/.test(url)).map(async (url) => {
      try {
        const script = await fetch(url);
        if (!script.ok) return;
        const text = await script.text();
        const match = text.match(/jsQR-[A-Za-z0-9_-]+\.js/);
        if (match) await cache.add(new URL(match[0], url).href);
      } catch (error) {}
    }));
  } catch (error) {}
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await Promise.all(core.map((url) => cache.add(url).catch(() => {})));
    await cacheIndexAssets(cache);
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});

function putInCache(request, response) {
  if (!response || !response.ok) return;
  caches.open(CACHE).then((cache) => cache.put(request, response)).catch(() => {});
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  if (request.cache === 'no-store') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (error) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  // 页面本身走网络优先,并绕过浏览器 HTTP 缓存:新版本发布后刷新就能拿到新页面和新脚本
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: 'no-store' });
        putInCache(request, response.clone());
        return response;
      } catch (error) {
        const cached = await caches.match(request);
        if (cached) return cached;
        const shell = await caches.match(new URL('index.html', scope).href);
        if (shell) return shell;
        return new Response('离线了，没有找到缓存页面。', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        });
      }
    })());
    return;
  }

  // 数据文件要求重新验证时,先联网,失败再退回缓存
  if (request.cache === 'no-cache') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        putInCache(request, response.clone());
        return response;
      } catch (error) {
        const cached = await caches.match(request);
        if (cached) return cached;
        return new Response('', { status: 504, statusText: 'Offline' });
      }
    })());
    return;
  }

  // 同一网站的脚本、样式、字体、数据:缓存优先,没缓存再联网并补进缓存
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      putInCache(request, response.clone());
      return response;
    } catch (error) {
      return new Response('', { status: 504, statusText: 'Offline' });
    }
  })());
});
