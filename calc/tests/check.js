// 使い方: node calc/tests/check.js [スクショ保存先]
//   書体が読めない場所（圏外など）の見え方で調べる。FONTS=1 を付けると、本物の書体を読みこんで調べる
//   ONLY=大きさ で名前にその字がある組だけ、ONLY='^(?!大きさ)' でその残りを調べる（2つに分けて同時に動かすと速い）。TIME=1 で組ごとの秒数も出す
// 1) 計算: 端数処理・割引・税率の日付を、整数だけで書いた別の計算と突き合わせる
// 2) 操作: 指の操作（2本指の重ね打ち、キーのすき間、長押し）で、買い物の流れと「選んで消す」を一通り打つ
// 3) 見た目: 5つのデザイン全部で、はみ出し・キーの大きさと場所・文字の読みやすさを調べる
// 4) 圏外: 一度開いたあとサーバーを止めて、開き直せるかを調べる
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http');
const FILE = path.resolve(__dirname, '../index.html'), out = process.argv[2];
const SKINS = ['maru', 'ichigo', 'sanpo', 'dot', 'yoru'];
let bad = 0, n = 0;
const ok = (c, m) => { n++; console.log((c ? 'OK  ' : 'NG  ') + m); if (!c) bad++; };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : `  結果=${JSON.stringify(a)} 期待=${JSON.stringify(b)}`));

// ---- 1) 計算 ----
const core = /<script id="calc-core">([\s\S]*?)<\/script>/.exec(fs.readFileSync(FILE, 'utf8'))[1];
const calc = new Function(core + ';return calc')();
for (const [s, v] of [['198×3−50', 544], ['100−20×3', 40], ['100−20−30', 50], ['−500', -500], ['1000÷3×3', 1000], ['12.5×4', 50], ['198×', 198], ['5÷0', null], ['', null], ['−', null]]) eq(calc.value(s), v, `式 ${s || '（空）'} = ${v}`);
{
  const it = (e, r, q = 1, ds = []) => ({ e: String(e), q, ds, r }), sum = (a, m = 'floor') => calc.totals(a, m).sum;
  eq(sum([it(98, 8, 3)]), 317, '98円×3 食品8% = 317円（1品ずつ丸めると315円になり、レシートとずれる）');
  eq(sum([it(98, 8), it(98, 8), it(98, 8)]), 317, '1個ずつ3回足しても同じ317円');
  eq([sum([it(70, 10)], 'ceil'), sum([it(1150, 8)], 'ceil')], [77, 1242], '小数の誤差で1円ふえない（70円の10%、1150円の8%を切り上げ）');
  eq(sum([it(1980, 8), it('−500', 0)]), 1638, '税込500円のクーポンを引く');
  const D = (...a) => calc.foodRate(new Date(...a));
  eq([D(2027, 2, 31, 23, 59), D(2027, 3, 1), D(2029, 2, 31, 23, 59), D(2029, 3, 1)], [8, 1, 1, 8], '食品の税率は 2027-04-01 に1%、2029-04-01 に8%へ切り替わる');

  // 整数だけの別計算と、乱数のかご3万個で突き合わせる
  let seed = 11; const R = n => (seed = seed * 48271 % 2147483647) % n;
  const cuts = [5, 10, 15, 20, 25, 30, 40, 50, 70], div = { floor: (a, b) => a / b, ceil: (a, b) => (a + b - 1n) / b, round: (a, b) => (2n * a + b) / (2n * b) };
  let miss = 0, ex = '';
  for (let n = 0; n < 30000; n++) {
    const mode = ['floor', 'round', 'ceil'][n % 3], f = div[mode], base = { 10: 0n, 8: 0n, 1: 0n, 0: 0n };
    const items = Array.from({ length: 1 + R(12) }, () => it(1 + R(R(4) ? 999 : 99999), [10, 8, 1, 0][R(4)], 1 + R(4), Array.from({ length: R(3) }, () => cuts[R(9)])));
    for (const i of items) base[i.r] += f(i.ds.reduce((x, d) => x * BigInt(100 - d), BigInt(i.e) * BigInt(i.q)), 100n ** BigInt(i.ds.length));
    const want = Number([10, 8, 1, 0].reduce((a, r) => a + base[r] + f(base[r] * BigInt(r), 100n), 0n)), got = sum(items, mode);
    if (want !== got) { miss++; ex ||= JSON.stringify({ mode, want, got, items }); }
  }
  ok(!miss, `乱数のかご30000個で、整数だけの計算と一致（不一致${miss}）${ex}`);
}

// 書体は使う字だけを読みこむ（リンクの text=）。文章を足したのに書体に入れ忘れると、その字だけ別の書体になる
{
  const html = fs.readFileSync(FILE, 'utf8'), has = new Set(decodeURIComponent(/M\+PLUS\+Rounded[^"]*text=([^"]*)/.exec(html)[1]));
  const said = html.slice(html.indexOf('<body')).replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/ .*$/gm, '$1');
  const lack = [...new Set(said.match(/[^\x00-\x7f]/g))].filter(c => !has.has(c)).join('');
  ok(!lack && require('../tools/fonts.js').put(html) === html, '画面に出る字は、すべて書体の読みこみに入っている' + (lack && `  足りない字=「${lack}」（node calc/tools/fonts.js を動かす）`));
}

// 声の波形。無音・音割れ・同じ声の入れ間違いがなく、頭と終わりが小さい（プツッと鳴らない）
const VOICE = [...fs.readFileSync(FILE, 'utf8').matchAll(/data-voice="(\w+)">([^<]+)</g)].map(([, id, b]) => { const d = Buffer.from(b, 'base64'), x = Array.from({ length: d.length / 2 }, (_, i) => Math.abs(d.readInt16LE(2 * i)) / 32768); return { id, ms: Math.round(x.length / 24), top: x.reduce((a, v) => Math.max(a, v), 0), ends: Math.max(x[0], x.at(-1)) }; });
ok(VOICE.length === 10 && new Set(VOICE.map(v => v.ms)).size === 10 && VOICE.every(v => v.ms > 120 && v.ms < 520 && v.top > .25 && v.top < .6 && v.ends < .01), `声は10種類とも違い、無音も音割れもない ${VOICE.map(v => v.id + v.ms).join(' ')}`);
ok(/HTS Voice "Mei".*MMDAgent Project Team.*名古屋工業大学.*creativecommons\.org\/licenses\/by\/3\.0.*加工/.test(fs.readFileSync(FILE, 'utf8')), '声の出どころを、設定に書いてある（使う条件）');

// ---- 2) 操作 3) 見た目 ----
(async () => {
  // file: で開くと、試験用の初期スクリプトと重なったときに保存の読み書きがずれるので、手元のサーバーから開く
  const TYPE = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.js': 'text/javascript' };
  const serve = (q, r) => {
    const f = q.url === '/' ? FILE : path.join(path.dirname(FILE), path.normalize(q.url.split('?')[0]));
    if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', TYPE[path.extname(f)] || 'text/plain'); r.end(fs.readFileSync(f));
  }, srv = http.createServer(serve).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const b = await chromium.launch(), errs = [], PAGE = `http://127.0.0.1:${srv.address().port}/`;
  const got = new Map(), font = async r => {   // 書体は1回だけ取りに行き、あとは使い回す
    if (!process.env.FONTS) return r.abort();
    const u = r.request().url(); if (!got.has(u)) got.set(u, r.fetch().then(async x => ({ status: x.status(), headers: x.headers(), body: await x.body() })));
    try { await r.fulfill(await got.get(u)); } catch { got.delete(u); await r.abort().catch(() => {}); }
  };
  // ふだんは、買い物の途中（5点で1,064円、198円を打ちかけ）から始める。look が null なら、はじめて開いた人と同じ
  const it = (e, r, q = 1, ds = []) => ({ e, q, ds, r }), CART = { items: [it('238', 8), it('328', 10), it('138', 8, 3)], s: '198', ds: [], q: 1, budget: 2000 };
  async function open(o = {}, look = { skin: 'maru' }, before) {
    const c = await b.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, serviceWorkers: 'block', ...o }), p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('確認画面が出た: ' + d.message()); d.dismiss(); });
    await p.route(/fonts\.g/, font); if (before) await before(p);
    if (look) await p.addInitScript(([l, k]) => { if (!localStorage.getItem('kaimono-dentaku-look')) { localStorage.setItem('kaimono-dentaku-look', l); localStorage.setItem('kaimono-dentaku-1', k); } }, [JSON.stringify(look), JSON.stringify(CART)]);
    await p.goto(PAGE);
    p.setDefaultTimeout(5000); if (process.env.FONTS) await p.evaluate(() => document.fonts.ready);
    p.key = k => p.tap(`#calc .pad [data-k="${k}"]`);
    p.keys = async s => { for (const k of s.split(' ')) await p.key(k); };
    p.row = i => p.tap(`#calc .list li:nth-child(${i}) button`);
    p.act = s => p.tap('#calc ' + s);
    p.fresh = async () => { if (await p.evaluate(() => document.querySelector('#calc .total').textContent !== '0円' || document.querySelector('#calc .in').textContent)) await p.act('.clear'); };
    p.rates = () => p.evaluate(() => [...document.querySelectorAll('#calc .rates small')].map(e => e.textContent));
    p.txt = s => p.evaluate(s => document.querySelector('#calc ' + s).textContent, s);
    p.see = () => p.evaluate(() => { const q = s => document.querySelector('#calc ' + s); return { total: q('.total').textContent, in: q('.in').textContent, note: q('.note').textContent,
      list: [...document.querySelectorAll('#calc .list button')].map(e => [...e.children].map(x => x.textContent.trim()).filter(Boolean).join(' ')) }; });
    p.sel = () => p.evaluate(() => [...document.querySelectorAll('#calc .list [aria-pressed=true]')].map(e => +e.dataset.i + 1));
    p.shot = async n => { if (out) await p.screenshot({ path: path.join(out, n + '.png') }); };
    return p;
  }
  // ドット絵はふちの3pxをキーの外に描くので、デザインどうしは中心の場所で比べる
  const mid = ([x, y, w, h]) => [x + w / 2, y + h / 2], same = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every(k => Math.hypot(mid(a[k])[0] - mid(b[k])[0], mid(a[k])[1] - mid(b[k])[1]) < 1.5);
  const rows = (at, side) => side.map(n => Object.keys(at).find(k => /^r\d/.test(k) && Math.abs(mid(at[k])[1] - mid(at[n])[1]) < 1.5));   // 数字の横にある税率キー
  const keyAt = async p => { await p.waitForFunction(() => !document.querySelector('#calc .pad .on')); return p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#calc .pad button')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [e.dataset.k, [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]]; }))); };

  const parts = {
    async 基本() {
      const p = await open({}, null);
      eq([await p.see(), await p.txt('.budget'), await p.txt('.empty')], [{ total: '0円', in: '', note: '', list: [] }, '予算を決める', '値札の金額を打って、\n税率を押すと合計に足されます'], 'はじめて開くと、かごは空で、使い方が出る');
      ok(await p.isVisible('#calc .wear') && await p.isVisible('#calc [data-k="5"]'), 'はじめて開いたときは、5つのデザインを選ぶ所が開いている'); await p.shot('first');
      await p.keys('1 9 8'); eq([await p.isVisible('#calc .wear'), (await p.see()).in], [false, '198'], '選ばずに打ち始めても、そのまま使える');
      eq(await p.rates(), ['＋217円', '＋213円', '＋198円', '＋199円'], '198を打つと、各キーに足される税込額が出る');
      await p.key('r8'); await p.reload(); eq([await p.isVisible('#calc .wear'), (await p.see()).list], [false, ['8% 198']], '2回目からはすぐに電卓が出て、かごも残っている');
      const q = await open(); eq([(await q.see()).total, await q.txt('.count'), await q.txt('.budget b')], ['1,064円', '税込・5点', 'あと 936円'], '合計と、点数と、予算の残り');
      await q.act('.clear'); eq([(await q.see()).total, await q.txt('.budget b')], ['0円', 'あと 2,000円'], '空にしても、予算は残る'); await q.act('.act'); eq((await q.see()).total, '1,064円', '元に戻すと、かごが戻る');
    },

    async 買い物の流れ() {
      const p = await open(), flows = [
        ['食品を1つ', '1 9 8 r8', '213円', ['8% 198']],
        ['税率を混ぜる', '1 9 8 r8 2 9 8 r10 1 2 0 r1', '661円', ['8% 198', '10% 298', '1% 120']],
        ['同じ税率キーで＋1個', '1 3 8 r8', '149円', ['8% 138'], async () => { for (let i = 0; i < 2; i++) { await p.waitForTimeout(130); await p.key('r8'); } }, '447円', ['8% 138 × 3 414']],
        ['×で個数', '1 3 8 × 3 r8', '447円', ['8% 138 × 3 414']],
        ['割引シール', '4 9 8 割引 d20 r8', '429円', ['8% 498 20%引 398']],
        ['割引の重ねがけ', '1 0 00 割引 d30 割引 d10 r8', '680円', ['8% 1,000 30%引 10%引 630']],
        ['足したあとで割引', '4 9 8 r8 割引 d50', '268円', ['8% 498 半額 249']],
        ['円引き', '4 9 8 割引 dyen 1 00 r8', '429円', ['8% 498−100 398']],
        ['20%引からさらに50円引き', '4 9 8 割引 d20 割引 dyen 5 0 r8', '375円', ['8% 398.4−50 348']],
        ['割引してから3個', '4 9 8 割引 d20 × 3 r8', '1,290円', ['8% 398.4 × 3 1,195']],
        ['税込の値札', '2 1 3 r0', '213円', ['税込 213']],
        ['税率の押し間違い', '3 2 8 r8 r10', '360円', ['10% 328']],
        ['金額の打ち間違い', '1 8 9 r8 ⌫ ⌫ ⌫ 9 8 r8', '213円', ['8% 198']],
        ['クーポン', '1 9 8 0 r8 − 5 00 r0', '1,638円', ['8% 1,980', '税込 −500']],
      ];
      for (const [name, keys, total, list, more, total2, list2] of flows) {
        await p.fresh(); await p.keys(keys); let v = await p.see();
        eq([v.total, v.list], [total, list], `${name} → ${total}`);
        if (more) { await more(); v = await p.see(); eq([v.total, v.list], [total2, list2], `${name} → ${total2}`); }
      }
      await p.fresh(); let v = await p.see();
      eq([v.total, v.list, v.note], ['0円', [], '2行を消しました'], '空にする（確認画面なし）');
      await p.act('.act'); eq((await p.see()).total, '1,638円', '空にしたのを元に戻す');
    },

    async 選んで消す() {
      const p = await open(); await p.fresh(); await p.keys('1 9 8 r8 3 2 8 r10 5 4 0 r8 9 8 r1'); let v = await p.see();
      eq([v.total, v.note], ['1,255円', '明細の行を押すと、選んで消せます'], '行が2つ以上になると、選んで消せることを知らせる');
      await p.row(2); eq([await p.sel(), await p.txt('.picked p')], [[2], '1つ選び中消すと合計 895円'], '行を押すと選ばれ、消したあとの合計が先にわかる'); await p.shot('pick');
      await p.act('.eat'); v = await p.see(); eq([v.list, v.total, v.note], [['8% 198', '8% 540', '1% 98'], '895円', '328円を消しました'], '「消す」で、選んだ行だけが消える。合計は予告どおり');
      await p.waitForTimeout(450); await p.act('.act'); v = await p.see(); eq([v.list, v.total], [['8% 198', '10% 328', '8% 540', '1% 98'], '1,255円'], '元に戻すと、もとの場所に戻る');
      await p.row(1); await p.row(4); await p.row(3); eq([await p.sel(), await p.txt('.picked p b, .picked p')], [[1, 3, 4], '3つ選び中消すと合計 360円'], 'いくつでも選べる');
      await p.row(3); eq(await p.sel(), [1, 4], 'もう一度押すと、選ぶのをやめる'); await p.act('.eat'); v = await p.see(); eq([v.list, v.note], [['10% 328', '8% 540'], '2つ消しました'], '選んだ2つをまとめて消す');
      await p.waitForTimeout(450); await p.act('.act'); eq((await p.see()).list.length, 4, 'まとめて消したのも、1回で元に戻る');
      await p.row(2); await p.act('.quit'); eq([await p.sel(), (await p.see()).list.length], [[], 4], '「やめる」で、何も消さずに戻る');
      await p.row(2); await p.key('⌫'); eq((await p.see()).list, ['8% 198', '8% 540', '1% 98'], '⌫キーでも、選んだ行を消せる'); await p.act('.quit, #calc .act'); 
    },

    async 選んだまま続けて打つ() {
      const p = await open(); await p.fresh(); await p.keys('1 9 8 r8 3 2 8 r10'); const at = await keyAt(p), tall = () => p.evaluate(() => document.querySelector('#calc .list').clientHeight), h0 = await tall();
      await p.row(1); const at2 = await keyAt(p); eq(await tall(), h0, '行を選んでも、明細の高さは変わらない（行がずれない）'); for (const k of ['7', '0', 'r10', 'r8', 'r1', 'r0', '割引', '⌫']) eq(at2[k], at[k], `行を選んでも「${k}」のキーは動かない`);
      await p.keys('5 4 0'); let v = await p.see(); eq([await p.sel(), v.list, v.in], [[], ['8% 198', '10% 328'], '540'], '選んだまま次の値段を打っても、行は消えず、金額はそのまま入る');
      await p.row(1); await p.act('.eat'); v = await p.see(); eq([v.list, v.in], [['10% 328'], '540'], '打ちかけの金額があっても、行を消せて、金額は残る');
      const box = await p.evaluate(() => { const r = document.querySelector('#calc .act').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      await p.waitForTimeout(450); await p.act('.act'); await p.row(1); await p.act('.eat'); await p.touchscreen.tap(...box); eq((await p.see()).list, ['10% 328'], '「消す」を二度押ししても、すぐ元に戻ってしまわない');
    },

    async 選んで直す() {
      const p = await open(); await p.fresh(); await p.keys('1 9 8 r8 3 2 8 r10 5 00 r8');
      await p.row(1); ok(await p.isDisabled('#calc [data-k="e-"]'), '1個の商品は、これ以上へらせない'); await p.keys('e+ e+'); eq((await p.see()).list[0], '8% 198 × 3 594', '選んだ行の個数をふやす');
      await p.key('e-'); await p.key('r10'); eq([(await p.see()).list[0], await p.sel()], ['10% 198 × 2 396', [1]], '個数をへらし、税率を変える。選んだまま続けて直せる');
      await p.row(2); await p.row(3); await p.key('r1'); eq((await p.see()).list, ['1% 198 × 2 396', '1% 328', '1% 500'], '選んだ3つの税率をまとめて変える');
      ok(await p.isDisabled('#calc [data-k=eback]'), '2つ以上選んだときは「打ち直す」を押せない');
      await p.key('割引'); ok(await p.isDisabled('#calc [data-k=dyen]'), '2つ以上選んだときは「円引き」を押せない'); await p.key('d20'); let v = await p.see(); eq([v.list, v.note], [['1% 198 × 2 20%引 316', '1% 328 20%引 262', '1% 500 20%引 400'], '20%引にしました'], '選んだ3つに、まとめて割引をつける');
      await p.act('.act'); eq((await p.see()).list[2], '1% 500', '割引も元に戻せる');
      await p.keys('割引 d50'); eq((await p.see()).list[2], '1% 500 半額 250', '選ばずに割引を押すと、直前の商品につく');
      await p.keys('割引'); eq(await p.txt('[data-k=dno]'), '割引をはずす', '割引がついた商品では「割引をはずす」が出る'); await p.key('dno'); eq((await p.see()).list[2], '1% 500', '割引をはずす');
      await p.row(2); await p.key('eback'); v = await p.see(); eq([v.list, v.in], [['1% 198 × 2 396', '1% 500'], '328'], '「打ち直す」で、選んだ行が入力に戻る');
      await p.row(1); await p.key('eback'); v = await p.see(); eq([v.list.length, v.in, v.note], [2, '328', '入力中の金額を先に足してください'], '打ちかけの金額があるときは、上書きしない');
      await p.fresh(); await p.keys('1 9 8 r8 3 2 8 r10 5 00 r8'); await p.row(1); await p.keys('割引 r10'); eq((await p.see()).list[0], '10% 198', '割引を選ぶ途中の税率キーは、その商品の税率を変える（個数は増えない）');
      await p.key('d20'); eq((await p.see()).list[0], '10% 198 20%引 158', '続けて割引も選べる');
      await p.row(1); await p.keys('割引 dyen 5 0'); v = await p.see(); eq([v.list, v.in], [['10% 328', '8% 500'], '158.4−50＝108.4'], '足したあとの20%引きの商品を、さらに50円引きする');
    },

    async 長い明細() {
      const p = await open(); await p.fresh(); for (let i = 1; i <= 14; i++) await p.keys(`${i % 9 + 1} 0 0 r8`);
      const y = i => p.evaluate(i => { const r = document.querySelector(`#calc .list [data-i="${i}"]`).getBoundingClientRect(), l = document.querySelector('#calc .list').getBoundingClientRect(); return [Math.round(r.top), r.top >= l.top - 1 && r.bottom <= l.bottom + 1]; }, i);
      ok((await y(13))[1], '足した行が見えている');
      await p.key('5'); await p.evaluate(() => { document.querySelector('#calc .list li').id = 'same'; }); await p.keys('4 0 ⌫'); await p.row(13); await p.act('.quit');
      ok(await p.evaluate(() => !!document.getElementById('same')), '金額を打つ・行を選ぶだけなら、明細を作り直さない（行が多くても速い）'); await p.keys('⌫ ⌫');
      await p.evaluate(() => { document.querySelector('#calc .list').scrollTop = 220; }); const a = await y(6); await p.evaluate(() => document.querySelector('#calc .list [data-i="6"]').click()); const c = await y(6); eq(c, a, '途中の行を選んでも、行が動かない'); ok(a[1], '（調べた行は画面の中にある）');
      await p.act('.eat'); const d = await y(6); eq(d[0], a[0], '消したあと、次の行が同じ場所に上がってくる（一覧が飛ばない）');
      await p.act('[data-sheet=detail]'); await p.act('.detail .done'); eq((await y(6))[0], a[0], '内訳を開いて閉じても、見ていた場所のまま');
      for (let i = 1; i <= 12; i++) await p.evaluate(i => document.querySelector(`#calc .list [data-i="${i}"]`).click(), i - 1); ok((await p.txt('.picked p')).startsWith('12行選び中'), '10以上は「12行選び中」と数える');
      await p.act('.eat'); eq((await p.see()).list.length, 1, '12行をまとめて消す');
    },

    async 予算と内訳() {
      const p = await open(); await p.fresh(); await p.keys('5 00'); await p.act('.budget span');
      eq(await p.txt('.budget'), '予算 500円あと 500円', '金額を打って「予算」を押す');
      await p.keys('4 9 8 r8'); eq(await p.txt('.budget b'), '37円オーバー', '予算を超えた額を出す'); await p.waitForTimeout(750); eq(await p.getAttribute('#calc', 'data-mood'), 'oops', '予算を超えると、さきちがあせる'); await p.shot('over');
      await p.row(1); await p.act('.eat'); await p.waitForTimeout(1500); eq(await p.getAttribute('#calc', 'data-mood'), '', '消して予算に収まると、いつもの顔に戻る');
      await p.act('.clear'); await p.keys('2 3 8 r8 1 3 8 × 3 r8 3 2 8 r10'); await p.act('[data-sheet=detail]'); await p.shot('detail');
      const rows = () => p.evaluate(() => [...document.querySelectorAll('#calc tbody tr')].map(r => [...r.children].map(c => c.textContent).join('|')));
      eq(await rows(), ['10%対象|328|32|360', '8%対象|652|52|704', '合計||84|1,064'], '内訳は税率ごとに1回だけ端数処理');
      await p.act('[data-set=round] [data-v=round]'); eq((await p.see()).total, '1,065円', '四捨五入に変えると1,065円');
      await p.act('[data-set=round] [data-v=ceil]'); eq((await p.see()).total, '1,066円', '切り上げに変えると1,066円');
      await p.act('.detail .done'); ok(await p.isHidden('#calc .detail'), '内訳を閉じる');
    },

    async 押し間違いの守り() {
      const p = await open(); await p.fresh();
      await p.key('r8'); eq((await p.see()).note, '先に値札の金額を打ってください', '空のかごで税率キー → 何をすればよいか出る');
      await p.keys('5 ÷ 0 r8'); let v = await p.see(); eq([v.list, v.note], [[], '0では割れません'], '0で割る');
      await p.fresh(); await p.keys('0 0 5 . . 5'); eq((await p.see()).in, '5.5', '先頭の0と、2つ目の小数点は無視');
      await p.fresh(); for (let i = 0; i < 9; i++) await p.key('9'); eq((await p.see()).in, '9,999,999', '7桁まで');
      await p.fresh(); await p.keys('1 9 8 × ÷ 2'); eq((await p.see()).in, '198÷2＝99', '演算キーは、あとから押したほうに替わる');
      await p.fresh(); await p.keys('1 0 0 割引 d50'); await p.key('5'); v = await p.see(); eq([v.in, v.note], ['100 半額＝50', '割引のあとは、税率キーで足します'], '割引のあとに数字を打っても、金額は変わらない');
      await p.fresh(); await p.keys('1 9 8 r8 ⌫'); eq((await p.see()).in, '198', '⌫で商品が入力に戻る');
      await p.keys('⌫ ⌫ ⌫'); eq((await p.see()).list, [], '3回で消える');
      await p.keys('1 9 8 r8 3 2 8 r10 5 5 5'); const s = await p.evaluate(() => { const r = document.querySelector('#calc [data-k="⌫"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      await p.dispatchEvent('#calc [data-k="⌫"]', 'pointerdown', { pointerId: 9, button: 0, clientX: s[0], clientY: s[1], bubbles: true }); await p.waitForTimeout(620);
      eq((await p.see()).in, '', '⌫の長押しで、入力をまとめて消す'); await p.dispatchEvent('#calc [data-k="⌫"]', 'pointerup', { pointerId: 9, bubbles: true });
      eq((await p.see()).list.length, 2, '長押しで、足した商品までは消えない');
    },

    async 指の動き() {
      const p = await open(); await p.fresh(); const cdp = await p.context().newCDPSession(p);
      const at = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#calc .pad button')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [e.dataset.k, { x: r.x + r.width / 2, y: r.y + r.height / 2 }]; })));
      const T = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([k, id]) => ({ ...at[k], id })) });
      // 前の指を離す前に次の指を置く。clickを待つ作りだと抜ける
      await T('touchStart', ['1', 0]); await T('touchStart', ['1', 0], ['9', 1]); await T('touchEnd', ['1', 0]); await T('touchStart', ['9', 1], ['8', 2]); await T('touchEnd', ['9', 1]); await T('touchStart', ['8', 2], ['r8', 3]); await T('touchEnd', ['8', 2]); await T('touchEnd', ['r8', 3]);
      eq((await p.see()).list, ['8% 198'], '指を重ねて速く打っても、1つも抜けず、2度入らない');
      await p.fresh(); await T('touchStart', ['5', 0]);
      for (let i = 1; i < 5; i++) { await p.waitForTimeout(16); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at['5'].x + i * 3.5, y: at['5'].y + i * 3, id: 0 }] }); }
      await T('touchEnd'); await p.waitForTimeout(200);
      eq((await p.see()).in, '5', '指がすべっても1回だけ入る');
      for (const id of SKINS) {
        await p.evaluate(id => document.querySelector(`#calc .faces [data-id=${id}]`).click(), id);
        const hole = await p.evaluate(() => { const r = document.querySelector('#calc .pad').getBoundingClientRect(); let n = 0, miss = 0; for (let y = r.top + 1; y < r.bottom - 5; y += 3) for (let x = r.left + 5; x < r.right - 5; x += 3) { n++; if (!document.elementFromPoint(x, y)?.closest('button')) miss++; } return [n, miss]; });
        eq(hole[1], 0, `${id}: キーのすき間も反応する（${hole[0]}点を調べた）`);
      }
      eq(await p.evaluate(() => [...document.querySelectorAll('#calc .pad,#calc .pad button')].filter(e => getComputedStyle(e).touchAction !== 'none').length), 0, 'キーの上では拡大もスクロールもしない');
      await p.fresh(); await p.waitForTimeout(650); await p.focus('#calc [data-k="7"]'); await p.keyboard.press('Space'); eq((await p.see()).in, '7', '読み上げ機能やキーボードの決定でも、1回だけ入る');
    },

    async 色の見分け() {
      // 右の列で上下に並ぶ2つの色を、赤と緑が見分けにくい人の見え方に直して比べる（OKLabの差×100。8以上なら見分けられる）
      const p = await open(), SEE = { ふつう: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], P型: [[.152, 1.053, -.205], [.115, .786, .099], [-.004, -.048, 1.052]], D型: [[.367, .861, -.228], [.280, .673, .047], [-.012, .043, .969]] };
      const lab = (c, m) => { const v = c.map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4), [r, g, b] = m.map(w => Math.min(1, Math.max(0, w[0] * v[0] + w[1] * v[1] + w[2] * v[2]))), [l, a, s] = [[.4122, .5363, .0514], [.2119, .6807, .1074], [.0883, .2817, .6300]].map(w => Math.cbrt(w[0] * r + w[1] * g + w[2] * b)); return [.2105 * l + .7936 * a - .0041 * s, 1.978 * l - 2.4286 * a + .4506 * s, .0259 * l + .7828 * a - .8087 * s]; };
      for (const id of SKINS) {
        const c = await p.evaluate(id => { document.querySelector(`#calc .faces [data-id=${id}]`).click(); return [...document.querySelectorAll('#calc .rates button')].map(e => getComputedStyle(e).backgroundColor.match(/\d+/g).slice(0, 3).map(Number)); }, id), near = [];
        for (const [who, m] of Object.entries(SEE)) for (let i = 1; i < 4; i++) near.push([Math.round(100 * Math.hypot(...lab(c[i - 1], m).map((x, j) => x - lab(c[i], m)[j]))), who, i]); near.sort((a, b) => a[0] - b[0]);
        ok(c.length === 4 && near[0][0] >= 8, `${id}: 上下に並ぶ税率キーの色は、赤と緑が見分けにくい人にも区別できる（いちばん近い所で差${near[0][0]}、${near[0][1]}、上から${near[0][2]}つ目の境目）`);
      }
    },

    async 左手() {
      const p = await open(), R = await keyAt(p); await p.act('[data-sheet=prefs]'); await p.shot('prefs'); await p.act('[data-set=hand] [data-v=L]'); await p.act('.prefs .done'); const L = await keyAt(p); await p.shot('left');
      ok(R.r8[0] > R[9][0] && L.r8[0] < L[7][0], '左手用は、税率キーが左に来る'); ok(L[7][0] < L[8][0] && L[8][0] < L[9][0], '数字の並びは変わらない'); eq(rows(L, ['7', '4', '1', '00']), rows(R, ['9', '6', '3', '.']), '左手用でも、税率キーの上からの順は同じ');
      ok(R['⌫'][0] > R['÷'][0] && L['⌫'][0] < L['÷'][0], '左手用は、⌫も左に来る');
    },

    async 食品の税率が変わる日() {
      const p = await open({ timezoneId: 'Asia/Tokyo' }, undefined, p => p.clock.setFixedTime('2027-03-31T23:59:00+09:00')); await p.fresh();
      const at = await keyAt(p), old = ['日用品・酒', '食品', 'そのまま足す', '4月から食品'], now = ['日用品・酒', '新聞など', 'そのまま足す', '食品'];
      eq(await p.rates(), old, '2027年3月31日は、8%キーが「食品」');
      await p.clock.setFixedTime('2027-04-01T00:00:00+09:00'); await p.keys('5 ⌫'); eq(await p.rates(), now, '4月1日になると、開いたままでも「食品」が1%キーへ移る'); eq(await keyAt(p), at, 'キーの場所は動かない');
      await p.clock.setFixedTime('2029-03-31T23:59:00+09:00'); await p.reload(); const end = await p.rates(); await p.clock.setFixedTime('2029-04-01T00:00:00+09:00'); await p.reload();
      eq([end, await p.rates()], [now, ['日用品・酒', '食品', 'そのまま足す', '3月で終了']], '2029年4月1日に、「食品」が8%キーへ戻る');
    },

    async 保存() {
      const p = await open(); await p.fresh(); await p.keys('1 9 8 r8');
      eq(await p.evaluate(() => [...document.querySelectorAll('#calc .rates button')].map(e => e.getAttribute('aria-label').split('、')[0])), ['直前の商品を10%に直す', '直前の8%の商品を1個ふやす', '直前の商品を税込に直す', '直前の商品を1%に直す'], '読み上げの説明が、押したときの動きと合う');
      await p.keys('4 5'); await p.reload();
      let v = await p.see(); eq([v.list, v.in], [['8% 198'], '45'], '閉じても、かごと打ちかけの金額が残る');
      // 前の版で保存したデータ（デザインの記録がないもの）
      await p.evaluate(() => localStorage.setItem('kaimono-dentaku-1', JSON.stringify({ items: [{ e: '238', q: 1, ds: [], r: 8 }, { e: '100', q: 2, ds: [20], r: 10 }], s: '5', ds: [], q: 1, budget: 3000, hand: 'L', round: 'round', after: false, sample: false }))); await p.reload();
      v = await p.see(); eq([v.list, v.in, await p.txt('.budget span'), await p.getAttribute('#calc .pad', 'data-hand')], [['8% 238', '10% 100 × 2 20%引 160'], '5', '予算 3,000円', 'L'], '前の版のかご・予算・左手の設定を引きつぐ');
      // 試作のころのデータ（見本の3行・見本の予算・見本の打ちかけが入っていた）
      await p.evaluate(k => { localStorage.setItem('kaimono-dentaku-1', k); localStorage.setItem('kaimono-dentaku-look', '{"skin":"sanpo","view":"plan"}'); }, JSON.stringify({ ...CART, items: [...CART.items, it('98', 1)], hand: 'R', round: 'floor', after: true, sample: true })); await p.reload();
      v = await p.see(); eq([v.list, v.in, await p.txt('.budget'), await p.getAttribute('#calc', 'data-skin')], [['1% 98'], '', '予算を決める', 'sanpo'], '試作の見本だけが消えて、自分で足した行とデザインは残る');
      for (const s of ['{こわれた', '{"items":[{"e":"alert(1)","r":8},{"e":"100","q":-3,"r":8},{"e":"50","r":99}],"s":"<b>","budget":"x"}', '5', 'null']) {
        await p.evaluate(s => { localStorage.setItem('kaimono-dentaku-1', s); localStorage.setItem('kaimono-dentaku-look', s.replace('items', 'skin')); }, s); await p.reload();
        ok(await p.evaluate(() => /^[\d,]+円$/.test(document.querySelector('#calc .total').textContent) && document.querySelector('#calc').dataset.skin === 'maru'), '保存データがこわれていても開く ' + s.slice(0, 24));
      }
    },

    async きせかえ() {
      const p = await open(), skin = () => p.getAttribute('#calc', 'data-skin'), before = await p.see(), at = await keyAt(p), still = () => p.waitForFunction(() => !document.querySelector('.old'));
      await p.act('[data-sheet=wear]'); const names = await p.evaluate(() => [...document.querySelectorAll('#calc .faces button')].map(e => e.getAttribute('aria-label')));
      eq(names, ['まるごとパグ', 'いちごミルク', 'おさんぽ日和', 'ドット絵', 'おやすみ'], '「きせかえ」を押すと、5つの顔が並ぶ'); eq([await p.isVisible('#calc .list'), await keyAt(p)], [true, at], '選んでいる間も、明細とキーは見えていて、動かない');
      for (const [i, id] of SKINS.entries()) {
        await p.act(`.faces [data-id=${id}]`); await still(); const v = await p.see();
        eq([await skin(), await p.txt('.wear p'), await p.evaluate(() => [...document.querySelectorAll('#calc .faces [aria-pressed=true]')].map(e => e.dataset.id).join()), v.total, v.list, v.in, same(await keyAt(p), at)], [id, 'どのさきちにする？' + names[i], id, before.total, before.list, before.in, true], `${names[i]} に着替える。かごも、打ちかけの金額も、キーの場所もそのまま`);
        ok(await p.evaluate(() => { const c = document.querySelector('meta[name=theme-color]').content; return /^#[\da-f]{6}$/.test(c) && c === getComputedStyle(document.querySelector('#calc')).getPropertyValue('--top').trim(); }) && await p.locator('#calc .scene svg').count() > 0, `${names[i]} のさきちが出て、スマホの上の帯も同じ色になる`);
      }
      eq(new Set(await p.evaluate(async ids => { const r = []; for (const id of ids) { document.querySelector(`#calc .faces [data-id=${id}]`).click(); r.push(document.querySelector('meta[name=theme-color]').content); } return r; }, SKINS)).size, 5, '帯の色は、5つとも違う'); await still();
      await p.act('.wear .done'); eq([await p.isVisible('#calc .wear'), await p.isVisible('#calc .in'), (await p.see()).in], [false, true, '198'], '閉じると、打ちかけの金額が見える');
      await p.act('[data-sheet=wear]'); await p.key('0'); eq([await p.isVisible('#calc .wear'), (await p.see()).in], [false, '1,980'], '開いたままキーを打っても、続きが打てる');
      const seen = [], notes = []; for (let i = 0; i < 5; i++) { await p.act('.pet'); seen.push(await skin()); notes.push((await p.see()).note); } eq([seen, notes], [SKINS, names.map(n => n + 'に着替えました')], 'さきちを押すたびに、次のデザインに着替える');
      await still(); await p.key('r10'); for (let i = 0; i < 5; i++) { await p.act('.pet'); for (const k of ['7', 'r8']) await p.touchscreen.tap(...mid(at[k])); } eq((await p.see()).list.slice(4), Array(5).fill('8% 7'), '着替えの動きの間に打っても、1つも抜けない');
      await still(); await p.act('.pet'); await p.act('[data-sheet=prefs]'); await p.act('.pet'); await still(); eq([await skin(), await p.isVisible('#calc .prefs')], ['ichigo', true], '設定を開いていても着替えられる');
      await p.addInitScript(() => { window.seen = []; new MutationObserver(() => { const v = document.querySelector('#calc')?.dataset.skin; if (v !== undefined && seen.at(-1) !== v) seen.push(v); }).observe(document, { subtree: true, childList: true, attributes: true }); });
      await p.reload(); eq([await skin(), await p.evaluate(() => [seen, document.documentElement.dataset.page])], ['ichigo', [['ichigo'], 'ichigo']], '次に開いたときも同じデザイン。途中でほかのデザインが見えることもない');
    },

    async さきちの声() {
      // 鳴らした声を、長さで見分けて書きとめる。スピーカーへ出る音の大きさも測る
      const ear = p => p.addInitScript(() => {
        window.barks = []; window.ctxs = []; const P = AudioBufferSourceNode.prototype, { start, stop } = P, { connect } = AudioNode.prototype;
        window.AudioContext = class extends AudioContext { constructor(...a) { super(...a); ctxs.push(this); } };
        P.start = function () { barks.push({ ms: Math.round(this.buffer.duration * 1000) }); start.call(this); }; P.stop = function (t) { if (barks.length) barks.at(-1).cut = true; stop.call(this, t); };
        AudioNode.prototype.connect = function (to, ...a) { if (to instanceof AudioDestinationNode) { window.meter ||= this.context.createAnalyser(); connect.call(this, meter); } return connect.call(this, to, ...a); };
        window.heard = () => { const d = new Float32Array(2048); meter.getFloatTimeDomainData(d); return Math.max(...d.map(Math.abs)); };
      });
      const p = await open({}, undefined, ear), n = () => p.evaluate(() => barks.length), len = () => p.evaluate(() => barks.map(b => b.ms)), until = k => p.waitForFunction(k => barks.length >= k, k), ms = Object.fromEntries(VOICE.map(v => [v.id, v.ms]));
      const cdp = await p.context().newCDPSession(p), at = await keyAt(p), T = (type, k) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: k ? [{ x: mid(at[k])[0], y: mid(at[k])[1] }] : [] });
      await p.key('5'); await until(1); await p.waitForTimeout(70); eq([await len(), await p.evaluate(() => heard() > .1), (await p.see()).in], [[ms.genki], true, '1,985'], 'はじめから鳴る設定で、最初のひと押しから「げんき」の声が出る');
      await T('touchStart', '6'); eq(await n(), 2, '2回目からは、指が触れた瞬間に鳴く'); await T('touchEnd');
      const keys = '1 2 3 4 5 6 7 8 9 0 00 . ⌫ ÷ 2 − 1 × 3 r8 r10 r0 r1 割引 d20 割引 dno 割引 ⌫ ⌫'; let k = await n(); await p.keys(keys); eq(await n() - k, keys.split(' ').length, 'どのキーでも、打った数だけ鳴く'); k = await n();
      await p.row(1); await p.act('.quit'); await p.act('[data-sheet=detail]'); await p.act('[data-sheet=wear]'); await p.act('.wear .done'); eq(await n(), k, '行を選ぶ・内訳・きせかえでは鳴かない');

      await p.act('[data-sheet=prefs]'); eq(await p.evaluate(() => [...document.querySelectorAll('#calc .voices button')].map(e => e.textContent)), ['げんき', 'ふんわり', 'ごきげん', 'あまえんぼう', 'やんちゃ', 'ひそひそ', 'ねむねむ', 'こいぬ', 'はなぺちゃ', 'ピコピコ'], '設定に10種類の声が並ぶ');
      for (const v of VOICE) await p.act(`.voices [data-v=${v.id}]`); eq((await len()).slice(k), VOICE.map(v => v.ms), '声を押すと、10種類ともその声で鳴く');
      await p.act('.voices [data-v=nemunemu]'); await p.act('.prefs .done'); eq(await p.evaluate(() => { barks.length = 0; for (const k of '12345678') { document.querySelector(`#calc .pad [data-k="${k}"]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 9 })); dispatchEvent(new PointerEvent('pointerup', { pointerId: 9 })); } return barks.map(b => [b.ms, !!b.cut]); }), Array.from({ length: 8 }, (_, i) => [ms.nemunemu, i < 7]), '長い声で速く打っても、前の声を止めて、打った数だけ鳴く');
      const hide = v => p.evaluate(v => { Object.defineProperty(document, 'hidden', { value: v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v), state = s => p.waitForFunction(s => ctxs.length === 1 && ctxs[0].state === s, s);
      await hide(true); await state('suspended'); await hide(false); await state('running'); await p.waitForTimeout(100); eq(await p.evaluate(() => heard() < .01), true, '鳴いている途中でほかのアプリに替えても、戻ったときに続きは鳴らない'); k = await n(); await T('touchStart', '6'); eq(await n(), k + 1, 'ほかのアプリから戻っても、触れた瞬間に鳴く'); await T('touchEnd');

      await p.act('[data-sheet=prefs]'); k = await n(); await p.act('[data-set=sound] [data-v=off]'); await state('suspended'); await p.act('.prefs .done'); await p.keys('1 2 r8 ⌫'); eq([await n() - k, await p.locator('#calc .bark').count()], [0, 0], 'OFFにすると鳴かず、口も動かない');
      await p.reload(); await p.keys('1 2'); await p.act('[data-sheet=prefs]'); eq([await n(), await p.evaluate(() => [...document.querySelectorAll('#calc .prefs [aria-pressed=true]')].map(e => e.textContent))], [0, ['OFF', 'ねむねむ', '右手']], '開き直しても、OFFと選んだ声を覚えている');
      await p.act('[data-set=sound] [data-v=on]'); await until(1); eq(await len(), [ms.nemunemu], 'ONに戻すと、選んである声でひと声鳴く'); await p.act('[data-set=sound] [data-v=off]'); await p.act('.voices [data-v=koinu]'); await until(2);
      await p.reload(); await p.key('7'); await until(1); eq(await len(), [ms.koinu], 'OFFのまま声を選ぶとONになり、次に開いたときもその声で鳴く');
      await p.evaluate(() => { const o = JSON.parse(localStorage.getItem('kaimono-dentaku-1')); localStorage.setItem('kaimono-dentaku-1', JSON.stringify({ ...o, sound: 5, voice: 'constructor' })); }); await p.reload(); await p.key('7'); await until(1); eq(await len(), [ms.genki], '声の記録がこわれていても、げんきの声で鳴く');

      const mouth = () => p.evaluate(() => { const on = s => { const e = document.querySelector('#calc .scene ' + s); return e && getComputedStyle(e).display !== 'none'; }; return document.querySelector('#calc').dataset.skin === 'maru' ? getComputedStyle(document.querySelector('#calc .sum p')).transform.endsWith(', 3)') : on('.mo') && !on('.mn'); }), seen = {};
      await p.act('[data-sheet=prefs]'); for (const id of SKINS) { await p.evaluate(id => document.querySelector(`#calc .faces [data-id=${id}]`).click(), id); await p.act('.voices [data-v=nemunemu]'); const a = await mouth(); await p.waitForTimeout(620); seen[id] = [a, await mouth()]; }
      eq(seen, Object.fromEntries(SKINS.map(id => [id, [true, false]])), '鳴いている間だけ、さきちの口があく（まるごとパグは舌が出る）');

      const d = await open({}, undefined, async p => { await ear(p); await p.clock.install(); }); await d.act('[data-sheet=prefs]'); await d.act('[data-demo="1"]'); for (let i = 0; i < 30; i++) await d.clock.runFor(400);
      eq([await d.txt('.total'), await d.evaluate(() => barks.length)], ['661円', 0], 'お手本が動いている間は鳴かない');
      for (const [name, f] of [['音の機能がない', () => { delete window.AudioContext; }], ['音の部品を作れない', () => { window.AudioContext = class { constructor() { throw new Error('x'); } }; }], ['音を始められない', () => { AudioContext.prototype.resume = () => Promise.reject(new Error('x')); Object.defineProperty(AudioContext.prototype, 'state', { value: 'suspended' }); }]]) {
        const q = await open({}, undefined, p => p.addInitScript(f)); await q.keys('0 r8'); await q.act('[data-sheet=prefs]'); await q.act('.voices [data-v=koinu]'); await q.act('.prefs .done'); await q.keys('5 r8'); eq((await q.see()).list.slice(3), ['8% 1,980', '8% 5'], `${name}端末でも、電卓はいつもどおり打てる`);
      }
    },

    async もぐもぐ() {
      // 胴のまん中を縦に見て、さきちの色が空の色で途切れないか（口だけでなく胴まで縮むと、体が割れて見える）
      const p = await open({}, { skin: 'dot' }), line = async (mood, t) => {
        const box = await p.evaluate(([mood, t]) => { document.querySelector('#calc').dataset.mood = mood; for (const a of document.getAnimations()) { a.pause(); a.currentTime = t; } const r = document.querySelector('#calc .px').getBoundingClientRect(); return { x: Math.round(r.x + r.width * .4), y: Math.round(r.y), width: 2, height: Math.round(r.height) }; }, [mood, t]);
        return ruler.evaluate(async s => { const im = new Image(); im.src = 'data:image/png;base64,' + s; await im.decode(); const g = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height }).getContext('2d'); g.drawImage(im, 0, 0); let r = ''; for (let y = 0; y < im.height; y++) r += [...g.getImageData(0, y, 1, 1).data].slice(0, 3).join() === '59,47,124' ? '-' : '#'; return r; }, (await p.screenshot({ clip: box })).toString('base64'));
      }, still = await line('', 0), yum = []; for (const t of [40, 120, 200, 280]) yum.push(await line('yum', t));
      ok(/-#{20,}/.test(still) && yum.every(y => y === still), 'ドット絵のさきちは、食べている間も体が割れない');
    },

    async お手本() {
      const p = await open({ viewport: { width: 1280, height: 860 }, hasTouch: false, isMobile: false }, undefined, p => p.clock.install());
      const want = ['327円', '661円', '447円', '429円', '360円', '213円', '213円', '1,638円', '199円'], got = [], before = await p.see(), play = async i => { await p.click('#calc [data-sheet=prefs]'); await p.click(`[data-demo="${i}"]`); }; let v;
      for (let i = 0; i < want.length; i++) {
        await play(i); if (i === 8) eq(await p.evaluate(() => document.querySelector('#calc .rates .r1 small').textContent), '食品', '4月のお手本で「食品」が1%キーに出る');
        for (let n = 0; n < 60 && (await p.isHidden('#calc .act') || (await p.txt('.act')) !== '自分のかごに戻る'); n++) await p.clock.runFor(400);
        got.push(await p.txt('.total'));
      }
      eq(got, want, 'お手本9つの合計'); await p.click('#calc .act'); const after = await p.see(); eq([after.total, after.list, after.in], [before.total, before.list, before.in], 'お手本のあと、自分のかごに戻る');
      await play(1); await p.clock.runFor(1500); await p.click('#calc .clear'); eq((await p.see()).list, before.list, 'お手本の途中で「空にする」を押しても、自分のかごは消えない');
      await play(1); await p.clock.runFor(1500); await p.click('#calc [data-sheet=wear]'); v = await p.see(); eq([v.list, v.in, await p.isVisible('#calc .wear')], [before.list, before.in, true], 'お手本の途中で「きせかえ」を押すと、自分のかごに戻って選べる');
      await play(1); await p.clock.runFor(1500); await p.click('#calc [data-k="5"]'); v = await p.see(); eq([v.list, v.in], [before.list, '1,985'], 'お手本の途中でキーを押すと、自分のかごに戻って続きが打てる');
      await p.keyboard.press('Escape'); await p.keyboard.type('00'); await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace'); await p.keyboard.press('Enter');
      eq((await p.see()).list.at(-1), '8% 1,985', 'パソコンのキーボードでも打てる');
      await p.focus('#calc .list li:nth-child(2) button'); await p.keyboard.press('Space'); eq([await p.sel(), await p.evaluate(() => document.activeElement.dataset.i)], [[2], '1'], 'キーボードだけでも行を選べて、選んだ行に印が残る');
      await p.keyboard.press('Delete'); eq((await p.see()).list, [before.list[0], before.list[2], '8% 1,985'], 'Deleteキーで、選んだ行を消せる');
    },

    async アイコン() {
      // ホーム画面に置けるかどうかは、ブラウザ自身の判定を聞く。いつもの軽い試験用ブラウザは何でも合格にするので、本体（channel）で開く
      const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'calc-icon-')), c = await chromium.launchPersistentContext(dir, { channel: 'chromium', viewport: { width: 390, height: 664 }, serviceWorkers: 'block' }), p = await c.newPage();
      await p.route(/fonts\.g/, r => r.abort()); await p.goto(PAGE); const cdp = await c.newCDPSession(p);
      const m = await cdp.send('Page.getAppManifest'), { installabilityErrors: ng } = await cdp.send('Page.getInstallabilityErrors');
      eq([m.errors, ng], [[], []], 'ホーム画面に置けると、ブラウザが判定する'); eq(new URL(JSON.parse(m.data).start_url, m.url).href, PAGE, 'ホーム画面から開くと、電卓が開く');
      const head = await p.evaluate(() => [...document.querySelectorAll('link[rel=icon][type="image/png"],link[rel=apple-touch-icon]')].map(l => [l.getAttribute('href'), l.getAttribute('sizes') || '180x180']));
      const list = [...head, ...JSON.parse(m.data).icons.map(i => [i.src, i.sizes])], png = f => fs.readFileSync(path.join(path.dirname(FILE), f));
      eq(list.map(([f]) => `${png(f).readUInt32BE(16)}x${png(f).readUInt32BE(20)}`), list.map(i => i[1]), `アイコン${list.length}個の大きさが、書いてあるとおり`);
      eq(png('icons/apple-touch-icon.png')[25], 2, 'iPhone用のアイコンに、すける所がない（あると黒く出る）');
      const out = await p.evaluate(async () => {
        const load = async s => { const i = new Image(); i.src = s; await i.decode(); return i; }, i = await load('icons/maskable-512.png'), g = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }).getContext('2d'); g.drawImage(i, 0, 0);
        const d = g.getImageData(0, 0, 512, 512).data, like = (n, ...c) => c.every((v, k) => Math.abs(d[n + k] - v) < 9); let out = 0;
        for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const n = (y * 512 + x) * 4; if (Math.hypot(x - 255.5, y - 255.5) > 205 && (y < 370 && like(n, 0x46, 0x32, 0x2f) || like(n, 0x3b, 0x7d, 0xdd) || like(n, 0xff, 0xb8, 0x3f))) out++; }
        return out;
      });
      eq(out, 0, 'Androidで丸く切り抜かれても、耳とキーが欠けない');
      await c.close(); fs.rmSync(dir, { recursive: true });
    },

    async 圏外() {
      // アプリを置いたサーバーを本当に止めたり、おかしな返事をさせたりして、端末に置いた分だけで使えるかを見る
      let mode = 'up', html = fs.readFileSync(FILE, 'utf8'), opened = 0, hang = false;
      const send = (r, body, code = 200) => { r.writeHead(code, { 'content-type': TYPE['.html'] }); r.end(body); };
      const s2 = http.createServer((q, r) => {
        if (mode === 'down') return q.socket.destroy(); if (mode === 'stuck') return;   // stuck は、つながったまま返事が来ない
        if (q.url === '/login') return send(r, '<h1>ログインしてください</h1>'); if (q.url !== '/') return serve(q, r);
        if (mode === 'login') { r.writeHead(302, { location: '/login' }); return r.end(); } if (mode === 'broken') return send(r, '<h1>こわれています</h1>', 500);
        setTimeout(() => send(r, html), mode === 'slow' ? 800 : 0);
      }).listen(0, '127.0.0.1'); await new Promise(r => s2.once('listening', r));
      const c = await b.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }), p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); p.on('framenavigated', f => { if (f === p.mainFrame()) opened++; });
      await c.route(/fonts\.g/, r => {
        if (hang) return; if (mode !== 'up' && mode !== 'slow') return r.abort(); if (process.env.FONTS) return font(r);
        const u = r.request().url(), file = u.includes('gstatic'); return r.fulfill({ headers: { 'content-type': file ? 'font/woff2' : 'text/css', 'access-control-allow-origin': '*' }, body: file ? 'x' : `@font-face{font-family:test;src:url(https://fonts.gstatic.com/l/font?kit=${u.length})}` });
      });
      const box = () => p.evaluate(async () => (await (await caches.open('pug-dentaku')).keys()).map(r => r.url.includes('googleapis') ? 'css' : r.url.includes('gstatic') ? 'font' : 'app').sort()), now = () => p.evaluate(() => [document.querySelector('#calc .total').textContent, document.querySelector('#calc').dataset.skin]);
      const until = async f => { for (let i = 0; i < 100; i++) { if (await f().catch(() => false)) return true; await p.waitForTimeout(80); } return false; }, title = t => until(async () => await p.title() === t);
      await p.goto(`http://127.0.0.1:${s2.address().port}/`); ok(await until(async () => { const k = await box(); return k.includes('app') && k.filter(x => x === 'css').length === 6 && k.filter(x => x === 'font').length >= 6; }), 'いちど開くと、アプリと書体が端末に置かれる');
      await p.tap('#calc .faces [data-id=yoru]'); for (const k of ['1', '9', '8', 'r8']) await p.tap(`#calc .pad [data-k="${k}"]`);
      const mine = ['213円', 'yoru']; mode = 'down'; await p.reload(); eq(await now(), mine, '電波が切れても開ける。かごもデザインも残っている'); if (process.env.FONTS) ok(await p.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some(f => f.family.includes('Zen Maru') && f.status === 'loaded'); }), '圏外でも、本来の書体で出る');
      mode = 'stuck'; let t = Date.now(); await p.reload(); t = Date.now() - t; ok(t < 1500 && (await now())[0] === '213円', `電波が弱くて返事が来なくても、待たずに開く（${t}ミリ秒）`);
      for (const [m, name] of [['login', '店のWi-Fiのログイン画面に飛ばされても'], ['broken', 'サーバーがこわれていても']]) { mode = m; await p.reload(); await p.waitForTimeout(500); mode = 'down'; await p.reload(); eq((await now())[0], '213円', name + '、電卓が開く'); }
      const next = v => { html = html.replace(/<title>[^<]*/, '<title>' + v); }, again = () => p.evaluate(() => sessionStorage.removeItem('again'));
      next('2つ目の版'); mode = 'up'; opened = 0; await p.reload(); ok(await title('2つ目の版'), '新しい版を置くと、開いたときに自動で入れ替わる'); await p.waitForTimeout(900); eq([opened, (await now())[0]], [2, '213円'], '読み直すのは1回だけ。かごも残る');
      next('3つ目の版'); mode = 'slow'; await again(); await p.reload(); await p.tap('#calc .pad [data-k="7"]'); await p.waitForTimeout(1500); eq([await p.title(), await p.textContent('#calc .in')], ['2つ目の版', '7'], '使い始めていたら、途中で読み直さない'); await p.reload(); eq(await p.title(), '3つ目の版', '次に開いたときに、新しい版になる');
      next('4つ目の版'); mode = 'up'; await p.waitForTimeout(900); await again(); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); ok(await title('4つ目の版'), '開いたままにしていても、画面に戻ったときに新しい版になる');
      await p.evaluate(async () => { const k = await caches.open('pug-dentaku'); for (const r of await k.keys()) if (r.url.includes('googleapis')) await k.delete(r); }); hang = true; t = Date.now(); await p.reload(); t = Date.now() - t; ok(t < 4000 && (await now())[0] === '213円', `書体が届かなくても、白い画面のまま待たせない（${t}ミリ秒）`);
      await c.close(); s2.close(); s2.closeAllConnections();
    },

    async 動きを減らす設定() {
      const p = await open({ reducedMotion: 'reduce' }); await p.row(1); await p.act('.eat'); eq([await p.locator('.fly').count(), (await p.see()).list.length], [0, 2], '動きを減らす設定では、金額が飛ばず、消えるだけ');
      await p.act('.pet'); eq([await p.locator('.old').count(), await p.getAttribute('#calc', 'data-skin')], [0, 'ichigo'], '動きを減らす設定では、すぐに着替わる');
      const q = await open(); await q.row(1); await q.act('.eat'); ok(await q.locator('.fly').count() === 1, '消した金額が、さきちの口へ飛ぶ'); await q.key('5'); eq((await q.see()).in, '1,985', '飛んでいるあいだも、次の数字を打てる'); await q.waitForTimeout(800); eq(await q.locator('.fly').count(), 0, '飛んだ飾りは残らない');
      await q.act('.pet'); ok(await q.locator('.old').count() === 1, '着替えると、前の見た目が押した所へ吸いこまれる'); await q.waitForTimeout(700); eq(await q.locator('.old').count(), 0, '前の見た目は残らない');
    },
  };

  // 画面の文字すべてについて、実際に描かれた背景との明るさの差を調べる（大きい字は3、ほかは4.5以上）。
  // 絵や模様の上の文字も調べるため、文字だけ消した画面を撮り、その場所の色を読む
  const ruler = await (await b.newContext()).newPage();
  const contrast = async (p, where) => {
    const list = await p.evaluate(() => {
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), r = [];
      while (w.nextNode()) { const e = w.currentNode.parentElement, t = w.currentNode.data.trim(); if (!t || !e.offsetParent || e.closest('script,style,:disabled,.sr,svg')) continue;
        const g = document.createRange(); g.selectNodeContents(w.currentNode); const c = getComputedStyle(e), px = parseFloat(c.fontSize);
        const clip = [...function* () { for (let x = e; x; x = x.parentElement) if (getComputedStyle(x).overflowY !== 'visible') yield x.getBoundingClientRect(); }()];
        for (const b of g.getClientRects()) { const top = Math.max(b.top, 0, ...clip.map(k => k.top)), bottom = Math.min(b.bottom, innerHeight, ...clip.map(k => k.bottom)); if (b.width > 2 && bottom - top > 6 && b.left >= 0 && b.right <= innerWidth + 1 && [.1, .5, .9].every(f => [.15, .85].every(g => { const h = document.elementFromPoint(b.left + b.width * f, top + (bottom - top) * g); return !h || h.contains(e) || e.contains(h) || c.pointerEvents === 'none'; }))) r.push({ t: t.slice(0, 12), c: c.color, sky: !!e.closest(':is([data-skin=dot],[data-skin=yoru]) .band') && !e.closest('.over'), big: px >= 24 || px >= 18.66 && c.fontWeight >= 700, x: b.left, y: top + (bottom - top) * .15, w: b.width, h: (bottom - top) * .7 }); } }
      return r; });
    const css = await p.addStyleTag({ content: '*{color:transparent!important;-webkit-text-stroke-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important;transition:none!important;animation:none!important}.fly{display:none}' });
    const shot = (await p.screenshot()).toString('base64'); await css.evaluate(e => e.remove());
    return ruler.evaluate(async ([shot, list, where]) => {
      const im = new Image(); im.src = 'data:image/png;base64,' + shot; await im.decode(); const k = document.createElement('canvas'); k.width = im.width; k.height = im.height; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
      const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, L = c => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]), low = [];
      for (const { t, c, big, sky, x, y, w, h } of list) {
        const a = L(c.match(/[\d.]+/g).map(Number)), d = g.getImageData(Math.floor(x), Math.floor(y), Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h))).data, all = [];
        for (let i = 0; i < d.length; i += 4) { const z = L([d[i], d[i + 1], d[i + 2]]); all.push((Math.max(a, z) + .05) / (Math.min(a, z) + .05)); }
        all.sort((p, q) => p - q); const worst = all[Math.floor(all.length * .06)];   // 絵のふちなど、面積6%までのすみは許す
        if (worst < (big ? 3 : 4.5)) low.push(`${where} ${t} ${worst.toFixed(2)}`);
        if (sky) {   // 夜空の2つは、字のすぐそばに星を置かない（小数点や中黒に見える）。空は横一列が同じ色なので、ちがう点があれば星
          const W = Math.ceil(w) + 8, e = g.getImageData(Math.max(0, Math.floor(x) - 4), Math.floor(y), W, Math.max(1, Math.ceil(h))).data;
          for (let i = 0; i < e.length; i += 4) { const o = i - i % (W * 4); if (Math.abs(e[i] - e[o]) + Math.abs(e[i + 1] - e[o + 1]) + Math.abs(e[i + 2] - e[o + 2]) > 60) { low.push(`${where}「${t}」のそばに星`); break; } }
        }
      }
      return { n: list.length, low }; }, [shot, list, where]);
  };
  for (const id of SKINS) parts['読みやすさ ' + id] = async () => {
    let n = 0; const low = new Set(), p = await open({}, { skin: id }), scan = async (w, page = p) => { const r = await contrast(page, w); n += r.n; r.low.forEach(x => low.add(x)); };
    await scan('入力中'); await p.key('割引'); await scan('割引'); await p.key('dno'); await p.row(1); await p.row(3); await scan('選び中'); await p.act('.eat'); await p.waitForTimeout(700); await scan('消したあと'); await p.key('r8'); await p.waitForTimeout(700); await scan('足したあと');
    await p.keys('1 00'); await p.act('.budget span'); await p.waitForTimeout(100); await scan('予算オーバー'); await p.act('[data-sheet=detail]'); await scan('内訳'); await p.act('[data-sheet=prefs]'); await scan('設定'); await p.act('[data-sheet=wear]'); await scan('きせかえ'); await p.act('.clear'); await p.waitForTimeout(700); await scan('空');
    const s = await open({ viewport: { width: 375, height: 553 } }, { skin: id }); await scan('小さい画面', s); await s.keys('1 00'); await s.act('.budget span'); await scan('小さい画面オーバー', s); await s.act('[data-sheet=wear]'); await scan('小さい画面のきせかえ', s);
    eq([...low], [], `${id}: 文字${n}か所が、実際の背景の上で読みやすい${id === 'dot' || id === 'yoru' ? '。字のそばに星もない' : ''}`);
  };

  // どのデザインでも、キーは同じ場所・同じ大きさ。文字ははみ出さず、さきちは合計の数字に重ならない
  const spots = {};
  for (const [w, h] of [[320, 500], [360, 600], [375, 553], [390, 664], [412, 780], [430, 860], [844, 390], [768, 1024], [1280, 860]]) parts[`大きさ ${w}×${h}`] = async () => {
    const res = await Promise.all(SKINS.map(async id => {
      const p = await open({ viewport: { width: w, height: h } }, { skin: id }), ng = [];
      const look = (name, digits) => p.evaluate(([name, digits, h]) => {
        const q = s => document.querySelector('#calc ' + s), box = e => e.getBoundingClientRect(), text = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, r = [];
        if (document.documentElement.scrollWidth > innerWidth) r.push('横にはみ出す'); if (box(q('.pad')).bottom > innerHeight + 1 && q('.pad').offsetParent) r.push('下にはみ出す');
        for (const e of document.querySelectorAll('#calc :is(.pad button,.tools button,.sum p,.total,.in,.note,.act,.eat,.quit,.picked p,.wear p,.wear .done,.list button>*,.sheet *)')) { if (!e.offsetParent || !e.textContent.trim() || e.closest('.sheet') && e.children.length || box(e).width < 5) continue; const a = text(e), z = box(e), pad = e.closest('.rates') ? 3 : -1; if (a.left < z.left + pad - 0.5 || a.right > z.right - pad + 0.5 || a.right > innerWidth + 1 || a.left < -1) r.push('字がはみ出す ' + (e.dataset.k || e.className || e.textContent.slice(0, 8))); }
        for (const e of document.querySelectorAll('#calc :is(.faces button,.wear .done,.tools button,.sheet button)')) { const z = box(e); if (e.offsetParent && (z.width < 32 || z.height < (e.closest('.sheet') ? 44 : 40) || e.closest('.faces') && z.width < (innerWidth < 350 ? 40 : 44) || z.left < 0 || z.right > innerWidth + .5)) r.push(`ボタンが小さい・切れている ${e.className || e.dataset.id || e.textContent} ${z.width.toFixed(0)}×${z.height.toFixed(0)}`); }
        const T = text(q('.total')), hit = (a, b, m = 0) => a.left < b.right - m && a.right > b.left + m && a.top < b.bottom - m && a.bottom > b.top + m;
        const pugs = [...document.querySelectorAll('#calc .scene svg:is(.eye,.hug,.walk,.px,.moon)')].map(box), d = { left: T.left, right: T.right, top: T.top + T.height * .16, bottom: T.bottom - T.height * .16 };
        if (pugs.some(x => hit(x, d, digits > 5 ? 9 : 6))) r.push('さきちが合計に重なる');
        for (const s of ['.budget span', '.budget b', '.sum p']) { const e = q(s); if (e.offsetParent && e.textContent && hit(text(e), d, 2)) r.push('合計が文字と重なる ' + s); }
        if (h <= 640 && ['.budget span', '.budget b'].some(s => box(q(s)).width && (box(q(s)).left < text(q('.clear')).right || box(q(s)).right > text(q('[data-sheet=detail]')).left))) r.push('予算が左右のボタンと重なる');
        return r.map(x => `${name}: ${x}`); }, [name, digits, h]);
      ng.push(...await look('最初', 4)); await p.row(1); ng.push(...await look('選び中', 4)); await p.act('.quit'); await p.key('割引'); ng.push(...await look('割引', 4)); await p.key('dno');
      await p.act('[data-sheet=prefs]'); ng.push(...await look('設定', 4)); await p.act('[data-sheet=detail]'); ng.push(...await look('内訳', 4)); await p.act('[data-sheet=wear]'); ng.push(...await look('きせかえ', 4)); await p.act('.wear .done');
      await p.fresh(); await p.keys('1 2 8 0 × 1 2 − 1 9 8 0 0 割引 d10 割引 d5'); ng.push(...await look('長い式', 1)); await p.fresh();
      await p.keys('1 9 8 0 r8 2 5 00'); await p.act('.budget span'); await p.waitForTimeout(550); ng.push(...await look('予算の途中', 4)); await p.keys('1 2 8 0 0 r10'); await p.waitForTimeout(700); ng.push(...await look('5けた・予算オーバー', 5));
      await p.keys('9 8 0 0 0 0 r8 1 2 3 4 5 6 7'); ng.push(...await look('7けた', 7)); if (out) await p.screenshot({ path: path.join(out, `size-${w}-${id}.png`) });
      const at = await keyAt(p), size = await p.evaluate(() => { const K = k => document.querySelector(`#calc .pad [data-k="${k}"]`).getBoundingClientRect(); return { num: K('5').height, w: K('5').width, tax: K('r8').width, sub: K('×').height, list: document.querySelector('#calc .list').clientHeight }; });
      await p.context().close(); return { id, ng, at, size };
    }));
    for (const { id, ng, size: s } of res) ok(!ng.length && s.num + (id === 'dot' ? 6 : 0) >= (h < 540 ? 50 : 55) && s.list >= (h < 540 ? 36 : 80), `${w}×${h} ${id} 数字${s.w.toFixed(0)}×${s.num.toFixed(0)} 税率${s.tax.toFixed(0)}×${s.num.toFixed(0)} 補助${s.sub.toFixed(0)} 明細${s.list}px ${[...new Set(ng)].join(' / ')}`);
    ok(res.every(r => same(r.at, res[0].at)), `${w}×${h} 5つのデザインで、${Object.keys(res[0].at).length}個のキーが同じ場所にある`);
    eq(rows(res[0].at, ['9', '6', '3', '.']), ['r10', 'r8', 'r0', 'r1'], `${w}×${h} 「税込」は3の横。打ちにくい角には置かない`);
  };

  // 重い絵の画面が多いので、4つずつ同時に進める
  const only = process.env.ONLY, queue = Object.entries(parts).filter(([name]) => !only || new RegExp(only).test(name)), t0 = Date.now();
  await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) { const [name, f] = queue.shift(); const t = Date.now(); try { await f(); } catch (e) { ok(false, `${name} が途中で止まった: ${String(e).split('\n').slice(0, 3).join(' ')}`); } if (process.env.TIME) console.log(`    ${name} ${((Date.now() - t) / 1000).toFixed(1)}秒`); } }));
  if (process.env.FONTS) ok(got.size > 6, `書体のファイル${got.size}個を読みこんで調べた`);
  ok(!errs.length, 'JSエラーも確認画面もなし ' + errs.join());
  await b.close(); srv.close(); console.log(`${bad ? `NG ${bad}件` : 'すべてOK'}（${n}項目、${Math.round((Date.now() - t0) / 1000)}秒）`); process.exit(bad ? 1 : 0);
})();
