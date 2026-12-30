// 使い方: node calc/tests/layouts.js [食品の税率。書かなければ 8%、2027年4月からは 1%]
// 1) キー配置の案を、同じ買い物（例の10品）を打ったときのタップ数と親指の移動距離で比べる。
// 2) 右の列の並びを変えて、「税込」を何段目に置くと楽かを比べる。
// 端末は幅390px、1px=0.166mm（6.1型・460ppi・3倍表示）。どの案もテンキー部の高さは同じ。
// 距離はキーの中心から中心までの直線。実測ではなく、配置どうしを比べるための目安。
const MM = 25.4 / 460 * 3, W = 390, PAD = 8, GAP = 8, H = 352;

// rows: 各行のキー名と高さの比。w は列幅の比
function grid(rows) {
  const at = {}, flex = H - GAP * (rows.length - 1), sum = rows.reduce((a, r) => a + r.h, 0);
  let y = 0;
  for (const r of rows) {
    const h = flex * r.h / sum, w = r.w || r.k.map(() => 1), tw = w.reduce((a, b) => a + b, 0);
    let x = PAD; const fw = W - PAD * 2 - GAP * (r.k.length - 1);
    r.k.forEach((k, i) => { const kw = fw * w[i] / tw; at[k] = { x: x + kw / 2, y: y + h / 2, w: kw, h }; x += kw + GAP; });
    y += h + GAP;
  }
  return at;
}
const c4 = [1, 1, 1, 1.25];
const strip = { k: ['÷', '−', '割引', '×', '⌫'], h: .74 };

// 数字の右に税率キーを縦に並べる。o は上からの順
const column = o => ({
  at: grid([strip, { k: ['7', '8', '9', o[0]], w: c4, h: 1 }, { k: ['4', '5', '6', o[1]], w: c4, h: 1 },
    { k: ['1', '2', '3', o[2]], w: c4, h: 1 }, { k: ['00', '0', '.', o[3]], w: c4, h: 1 }]),
  item: (d, r) => [...d, r],
});
const plans = {
  'A 右列に税率キー（採用）': column(['10%', '8%', '税込', '1%']),
  'B 下段に税率キー': {
    at: grid([strip, { k: ['7', '8', '9'], h: 1 }, { k: ['4', '5', '6'], h: 1 }, { k: ['1', '2', '3'], h: 1 },
      { k: ['00', '0', '.'], h: 1 }, { k: ['10%', '8%', '1%', '税込'], h: 1 }]),
    item: (d, r) => [...d, r],
  },
  'C 税率を切り替えて「追加」': {
    at: grid([strip, { k: ['10%', '8%', '1%'], h: 1 }, { k: ['7', '8', '9', 'x1'], w: c4, h: 1 }, { k: ['4', '5', '6', 'x2'], w: c4, h: 1 },
      { k: ['1', '2', '3', '追加'], w: c4, h: 1 }, { k: ['00', '0', '.', 'x3'], w: c4, h: 1 }]),
    item: (d, r, st) => { const k = st.r === r ? [] : [r]; st.r = r; return [...k, ...d, '追加']; },
  },
  // 標準電卓は 198×1.08+ … と打つ。割引は ×.8、半額は ×.5
  '標準の電卓（×1.08＋…）': {
    at: grid([{ k: ['AC', '±', '%', '÷'], h: 1 }, { k: ['7', '8', '9', '×'], h: 1 }, { k: ['4', '5', '6', '−'], h: 1 },
      { k: ['1', '2', '3', '+'], h: 1 }, { k: ['i', '0', '.', '='], h: 1 }]),
    item: (d, r) => [...d.flatMap(k => k === '割引' ? ['×', '.'] : k === '20%引' ? ['8'] : k === '半額' ? ['5'] : [k]),
      '×', ...{ '8%': ['1', '.', '0', '8'], '10%': ['1', '.', '1'], '1%': ['1', '.', '0', '1'] }[r], '+'],
  },
};
// 割引の候補は数字キーの場所に重ねて出す（20%引=4の位置、半額=2の位置）
for (const p of Object.values(plans)) { p.at['20%引'] = p.at['4']; p.at['半額'] = p.at['2']; }

const food = process.argv[2] || '8%';
const d = s => [...String(s)];
const basket = [
  ['牛乳', d(238), food], ['食パン', d(148), food], ['洗剤', d(328), '10%'], ['卵', d(268), food],
  ['ビール2本', [...d(218), '×', '2'], '10%'], ['豚肉 20%引', [...d(498), '割引', '20%引'], food], ['玉ねぎ', d(198), food],
  ['ティッシュ', d(298), '10%'], ['ヨーグルト3個', [...d(138), '×', '3'], food], ['惣菜 半額', [...d(398), '割引', '半額'], food],
];

function run(p, list) {
  const st = {}, keys = list.flatMap(([, k, r]) => p.item(k, r, st));
  let mm = 0;
  for (let i = 1; i < keys.length; i++) {
    const a = p.at[keys[i - 1]], b = p.at[keys[i]];
    if (!a || !b) throw Error('キーがない: ' + keys[i - 1] + ' → ' + keys[i]);
    mm += Math.hypot(a.x - b.x, a.y - b.y) * MM;
  }
  return { taps: keys.length, cm: mm / 10, keys };
}
// 例の10品に偏らないかを見るため、乱数の買い物かごでも比べる
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const randomBasket = () => Array.from({ length: 10 }, () => {
  const n = rnd() < .75 ? 3 : rnd() < .6 ? 2 : 4, k = Array.from({ length: n }, (_, i) => String(i ? Math.floor(rnd() * 10) : 1 + Math.floor(rnd() * 9)));
  return ['', k, rnd() < .7 ? food : '10%'];
});
const many = Array.from({ length: 2000 }, randomBasket);

const out = {};
for (const [name, p] of Object.entries(plans)) {
  const r = run(p, basket), key = p.at['5'], tax = p.at[food] || p.at['+'];
  const avg = many.reduce((a, b) => { const q = run(p, b); a.t += q.taps; a.c += q.cm; return a; }, { t: 0, c: 0 });
  out[name] = { タップ: r.taps, '移動cm': +r.cm.toFixed(0), '乱数タップ': +(avg.t / many.length).toFixed(1), '乱数cm': +(avg.c / many.length).toFixed(0),
    '数字キーmm': `${(key.w * MM).toFixed(1)}×${(key.h * MM).toFixed(1)}`, '税率キーmm': `${(tax.w * MM).toFixed(1)}×${(tax.h * MM).toFixed(1)}` };
}
console.table(out);

// ---- 「税込」を右の列の何段目に置くか ----
// 98円・198円のような値札を、食品7割・日用品3割で打つ。数字は10品あたりの親指の移動cm
const tags = [68, 78, 88, 98, 98, 108, 118, 128, 138, 148, 158, 168, 178, 188, 198, 198, 198, 218, 228, 238, 248, 258, 268, 278, 298, 298, 328, 348, 358, 378, 398, 398, 448, 498, 498, 598, 698, 798, 980, 1280];
const shop = share => Array.from({ length: 20000 }, () => {
  const r = rnd() < .7 ? food : '10%', n = tags[Math.floor(rnd() * tags.length)];
  return rnd() < share ? ['', String(Math.floor(n * (100 + parseInt(r)) / 100)).match(/00|./g), '税込'] : ['', String(n).match(/00|./g), r];
});
const shops = { 全部税込の値札: shop(1), '税込8割': shop(.8), 半々: shop(.5), 全部税抜の値札: shop(0) }, where = {};
for (const o of ['10% 8% 1% 税込', '10% 8% 税込 1%', '10% 税込 8% 1%', '税込 10% 8% 1%', '10% 1% 税込 8%'])
  where[o] = Object.fromEntries(Object.entries(shops).map(([name, list]) => [name, +(run(column(o.split(' ')), list).cm / list.length * 10).toFixed(0)]));
console.log(`「税込」を何段目に置くか（右の列、上から。食品は${food}）`); console.table(where);
module.exports = { plans, basket, run };
