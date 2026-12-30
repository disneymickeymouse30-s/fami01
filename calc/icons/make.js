// 使い方: node calc/icons/make.js
// アイコンの絵はここだけで直す。実行すると、このフォルダの SVG と PNG を全部書き出す（Playwright が必要）
//   icon.svg・icon-192・icon-512  角丸。パソコンや、切り抜きをしない場所用
//   apple-touch-icon.png          iPhoneのホーム画面用。角は iPhone が丸める
//   maskable-192・maskable-512    Androidのホーム画面用。丸く切り抜かれても、中央80%の円の中に絵が残る
//   favicon.svg・favicon-48.png   ブラウザのタブ用。小さくても読めるように顔だけ
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const FUR = '#f0c78f', SHADE = '#dda96a', FOLD = '#cf9a5c', MASK = '#46322f', DARK = '#1b1211', PINK = '#ff879d', BLUSH = '#f8978c', LIP = '#bb9287';

const shape = (d, c) => `<path fill="${c}" d="${d}"/>`, line = (d, c, w) => `<path fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
const ball = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`, oval = (x, y, a, b, c) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}"/>`;
const box = (x, y, w, h, r, c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const put = (x, y, z, s) => `<g transform="translate(${x} ${y}) scale(${z})">${s}</g>`, zoom = (x, y, z, ox, oy, s) => `<g transform="translate(${x} ${y}) scale(${z}) translate(${-ox} ${-oy})">${s}</g>`;
const twin = s => `${s}<g transform="matrix(-1 0 0 1 512 0)">${s}</g>`;   // 左右対称
const group = (...a) => a.join('\n');

// ---- さきちの顔 ----
const eye = (x, y, r) => ball(x, y, r + 8, FUR) + ball(x, y, r, DARK) + ball(x - 14.5, y - 18.7, 19.2, '#fff') + ball(x + 19.2, y + 20.8, 9.4, '#fff');
const head = group(
  shape('M256 40c126 0 196 66 202 172 7 122-76 184-202 184S47 334 54 212C60 106 130 40 256 40Z', FUR),
  shape('M56 246c12 86 86 122 200 122s188-36 200-122c4 98-74 150-200 150S52 344 56 246Z', SHADE),
  twin(shape('M172 46C112 22 32 48 16 130 4 192 14 244 44 243 76 241 78 170 172 106 200 86 198 56 172 46Z', MASK) + line('M48 212C58 164 92 126 144 92', '#5f4642', 9)),
  line('M213 92q43-24 86 0M229 127q27-15 54 0', FOLD, 11.5),
  shape('M256 182c70 0 112 36 120 94 8 64-42 104-120 104s-128-40-120-104c8-58 50-94 120-94Z', MASK),
  twin(oval(99, 303, 29, 19, BLUSH) + ball(178, 306, 5, '#7b5f58') + ball(166, 326, 5, '#7b5f58') + ball(190, 330, 5, '#7b5f58')),
  eye(156, 224, 52) + eye(356, 224, 52),
  put(256, 238, 1.2, shape('M-34-16C-18-30 18-30 34-16 40 4 24 22 0 28-24 22-40 4-34-16Z', '#140c0b') + '<ellipse cx="-12" cy="-13" rx="11" ry="5" fill="#fff" opacity=".6"/>'),
  shape('M227 306v28a29 29 0 0 0 58 0v-28Z', PINK) + line('M256 322v14', '#e86a83', 6) + line('M256 274v20q-28 28-66 9M256 294q28 28 66 9', LIP, 11.5));

// ---- 電卓。青・緑・黄は、10%・8%・1%のキーと同じ並び。台を白っぽくすると、白い画面でふちが消える ----
const SIGN = {
  '+': line('M-21 0H21M0-21V21', '#fff', 14), '=': line('M-20-10H20M-20 10H20', '#4a2c06', 13), '': '',
  '%': line('M17-22-17 22', '#fff', 8.5) + '<g fill="none" stroke="#fff" stroke-width="8.5"><circle cx="-19" cy="-12" r="10"/><circle cx="19" cy="12" r="10"/></g>',
};
const key = (x, y, face, side, sign) => box(x, y + 11, 114, 66, 25, side) + box(x, y, 114, 66, 25, face) + put(x + 57, y + 33, 1, SIGN[sign]);
const paw = x => box(x - 52, 338, 104, 76, 38, SHADE) + box(x - 52, 330, 104, 76, 38, FUR) + line(`M${x - 17} 378v14M${x + 17} 378v14`, FOLD, 9);
const scene = group(head,
  box(36, 372, 440, 500, 46, '#ffdde4') + box(36, 383, 440, 500, 46, '#ffb1c1'),
  key(66, 412, '#3b7ddd', '#1f55a3', '+') + key(199, 412, '#1fa36f', '#0e6b47', '%') + key(332, 412, '#ffb83f', '#d0830f', '='),
  [66, 199, 332].map(x => key(x, 516, '#fff4f0', '#ea8ba0', '')).join(''),   // 2段目は、余白の広い丸い切り抜き用だけに見える
  paw(112) + paw(400));

// ---- 書き出し ----
const back = '<rect width="512" height="512" fill="url(#g)"/>';
const svg = (body, round) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#38c4ab"/><stop offset="1" stop-color="#178b76"/></linearGradient>${round ? '<mask id="r"><rect width="512" height="512" rx="115" fill="#fff"/></mask>' : ''}</defs>
<g${round ? ' mask="url(#r)"' : ''}>
${back}
${body}
</g>
</svg>
`;
const ART = { app: scene, mask: zoom(256, 256, .715, 256, 265, scene), tab: zoom(256, 258, 1.04, 256, 214, head) };
const PNG = { 'icon-192': ['app', 192, 1], 'icon-512': ['app', 512, 1], 'apple-touch-icon': ['app', 180, 0], 'maskable-192': ['mask', 192, 0], 'maskable-512': ['mask', 512, 0], 'favicon-48': ['tab', 48, 1] };
(async () => {
  fs.writeFileSync(path.join(__dirname, 'icon.svg'), svg(ART.app, 1)); fs.writeFileSync(path.join(__dirname, 'favicon.svg'), svg(ART.tab, 1));
  const b = await chromium.launch(), p = await b.newPage();
  for (const [name, [art, size, round]] of Object.entries(PNG)) {
    await p.setViewportSize({ width: size, height: size });
    await p.setContent(`<style>body{margin:0}svg{display:block}</style>${svg(ART[art], round).replace('<svg ', `<svg width="${size}" height="${size}" `)}`);
    await p.screenshot({ path: path.join(__dirname, name + '.png'), omitBackground: true });
  }
  await b.close();
})();
