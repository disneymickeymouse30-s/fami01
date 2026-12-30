// 圏外の売り場でも開けるように、アプリ（index.html）と書体を端末に置いておく。
// 開くときは置いてある版をすぐ出し、裏で新しい版を取りに行く。中身が変わっていたら、開いているページに知らせる
const BOX = 'pug-dentaku', HOME = new URL('./', self.location).href, any = { ignoreVary: true };
const abs = u => new URL(u.replaceAll('&amp;', '&')).href;

async function keep(box, url) {
  const had = await box.match(url, any); if (had) return had;
  const res = await fetch(url); if (res.ok) await box.put(url, res.clone());
  return res;
}
async function refresh() {
  const box = await caches.open(BOX), res = await fetch(HOME, { cache: 'no-cache' });
  if (!res.ok || res.redirected) return false;
  const html = await res.clone().text(), old = await (await box.match(HOME, any))?.text(), use = new Set([HOME]);
  // 書体は、取れなくてもアプリは置く。次に開いたときに、足りない分だけ取りに行く
  await Promise.allSettled([...html.matchAll(/href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/g)].map(async ([, link]) => {
    const css = abs(link); use.add(css);
    for (const [, file] of (await (await keep(box, css)).text()).matchAll(/url\((https:[^)]+)\)/g)) { use.add(abs(file)); await keep(box, abs(file)); }
  }));
  await box.put(HOME, res);
  for (const r of await box.keys()) if (!use.has(r.url)) await box.delete(r);
  return old !== undefined && old !== html;
}

self.addEventListener('install', e => e.waitUntil(refresh().then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('message', e => e.waitUntil(refresh().then(changed => changed && e.source.postMessage('new'), () => { /* 圏外 */ })));

self.addEventListener('fetch', e => {
  const r = e.request, url = r.url.split(/[?#]/)[0];
  if (r.mode === 'navigate' && (url === HOME || url === HOME + 'index.html')) {
    e.respondWith(caches.match(HOME, any).then(hit => hit || fetch(r)));
    e.waitUntil(refresh().then(async changed => { if (changed) (await self.clients.get(e.resultingClientId))?.postMessage('new'); }, () => { /* 圏外 */ }));
  } else if (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(url)) {
    // 置いていない書体を待って、画面が白いままにならないようにする（2秒であきらめて、端末の書体で出す）
    const late = new Promise(ok => setTimeout(() => ok(new Response('', { headers: { 'content-type': 'text/css' } })), 2000));
    e.respondWith(caches.match(r.url, any).then(hit => hit || (r.destination === 'style' ? Promise.race([fetch(r), late]) : fetch(r))));
  }
});
