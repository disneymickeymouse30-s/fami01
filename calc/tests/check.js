// 使い方: node calc/tests/check.js [スクショ保存先]
//   書体が読めない場所（圏外など）の見え方で調べる。FONTS=1 を付けると、本物の書体を読みこんで調べる
// 1) 計算: 端数処理・割引・税率の日付を、整数だけで書いた別の計算と突き合わせる
// 2) 操作: 指の操作（2本指の重ね打ち、キーのすき間、長押し）で、買い物の流れと「選んで消す」を一通り打つ
// 3) 見た目: 5つのデザイン全部で、はみ出し・キーの大きさと場所・文字の読みやすさを調べる
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), http = require('http');
const FILE = path.resolve(__dirname, '../prototype.html'), out = process.argv[2];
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
  ok(!lack, '画面に出る字は、すべて書体の読みこみに入っている' + (lack && `  足りない字=「${lack}」（M PLUS Rounded 1c と DotGothic16 のリンクの text= の最後に足す）`));
}

// ---- 2) 操作 3) 見た目 ----
(async () => {
  // file: で開くと、試験用の初期スクリプトと重なったときに保存の読み書きがずれるので、手元のサーバーから開く
  const TYPE = { '.html': 'text/html; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png' };
  const srv = http.createServer((q, r) => {
    const f = q.url === '/' ? FILE : path.join(path.dirname(FILE), path.normalize(q.url.split('?')[0]));
    if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
    r.setHeader('content-type', TYPE[path.extname(f)] || 'text/plain'); r.end(fs.readFileSync(f));
  }).listen(0, '127.0.0.1');
  await new Promise(r => srv.once('listening', r));
  const b = await chromium.launch(), errs = [], PAGE = `http://127.0.0.1:${srv.address().port}/`;
  const got = new Map(), font = async r => {   // 書体は1回だけ取りに行き、あとは使い回す
    if (!process.env.FONTS) return r.abort();
    const u = r.request().url(); if (!got.has(u)) got.set(u, r.fetch().then(async x => ({ status: x.status(), headers: x.headers(), body: await x.body() })));
    try { await r.fulfill(await got.get(u)); } catch { got.delete(u); await r.abort().catch(() => {}); }
  };
  // look を渡さなければ、はじめて開いた人と同じ状態（一覧）から始まる
  async function open(o = {}, look = { skin: 'maru', view: 'calc' }, before) {
    const c = await b.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, ...o }), p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('確認画面が出た: ' + d.message()); d.dismiss(); });
    await p.route(/fonts\.g/, font); if (before) await before(p);
    if (look) await p.addInitScript(l => { if (!localStorage.getItem('kaimono-dentaku-look')) localStorage.setItem('kaimono-dentaku-look', l); }, JSON.stringify(look));
    await p.goto(PAGE);
    p.setDefaultTimeout(5000); if (process.env.FONTS) await p.evaluate(() => document.fonts.ready);
    p.key = k => p.tap(`#calc .pad [data-k="${k}"]`);
    p.keys = async s => { for (const k of s.split(' ')) await p.key(k); };
    p.row = i => p.tap(`#calc .list li:nth-child(${i}) button`);
    p.act = s => p.tap('#calc ' + s);
    p.fresh = async () => { if (await p.evaluate(() => document.querySelector('#calc .total').textContent !== '0円' || document.querySelector('#calc .in').textContent)) await p.act('.clear'); };
    p.txt = s => p.evaluate(s => document.querySelector('#calc ' + s).textContent, s);
    p.see = () => p.evaluate(() => { const q = s => document.querySelector('#calc ' + s); return { total: q('.total').textContent, in: q('.in').textContent, note: q('.note').textContent,
      list: [...document.querySelectorAll('#calc .list button')].map(e => [...e.children].map(x => x.textContent.trim()).filter(Boolean).join(' ')) }; });
    p.sel = () => p.evaluate(() => [...document.querySelectorAll('#calc .list [aria-pressed=true]')].map(e => +e.dataset.i + 1));
    p.shot = async n => { if (out) await p.screenshot({ path: path.join(out, n + '.png') }); };
    return p;
  }
  const keyAt = async p => { await p.waitForFunction(() => !document.querySelector('#calc .pad .on')); return p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#calc .pad button')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [e.dataset.k, [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]]; }))); };

  const parts = {
    async 基本() {
      const p = await open();
      eq((await p.see()).total, '1,064円', '見本のかご 合計1,064円'); ok(/見本/.test((await p.see()).note), '見本であることを知らせる');
      eq([await p.txt('.count'), await p.txt('.budget b')], ['税込・5点', 'あと 936円'], '点数と予算の残り');
      await p.reload(); ok(/見本/.test((await p.see()).note), '開き直しても、見本であることを知らせる');
      await p.keys('5 0'); eq((await p.see()).in, '50', '見本の金額の続きにならず、打った数字だけが入る'); await p.key('⌫'); await p.key('⌫');
      await p.act('.clear'); eq([(await p.see()).total, await p.txt('.budget')], ['0円', '予算を決める'], '空にすると、見本の予算も消える'); await p.act('.act'); eq([(await p.see()).total, await p.txt('.budget b')], ['1,064円', 'あと 936円'], '元に戻すと、見本も予算も戻る');
      await p.keys('3 00 0'); await p.act('.budget span'); await p.act('.budget span'); await p.keys('3 00 0'); await p.act('.budget span'); await p.act('.clear'); eq(await p.txt('.budget b'), 'あと 3,000円', '自分で決めた予算は、見本を空にしても残る');
      await p.reload(); ok(!/見本/.test((await p.see()).note), '見本を消したあとは、見本と出さない');
      await p.keys('1 9 8'); eq(await p.evaluate(() => [...document.querySelectorAll('#calc .rates small')].map(e => e.textContent)), ['＋217円', '＋213円', '＋199円', '＋198円'], '198を打つと、各キーに足される税込額が出る');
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
      await p.keys('4 9 8 r8'); eq(await p.txt('.budget b'), '37円オーバー', '予算を超えた額を出す'); await p.waitForTimeout(750); eq(await p.getAttribute('#calc', 'data-mood'), 'oops', '予算を超えると、パグ丸があせる'); await p.shot('over');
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

    async 左手と4月() {
      const p = await open(), R = await keyAt(p); await p.act('[data-sheet=prefs]'); await p.shot('prefs'); await p.act('[data-set=hand] [data-v=L]'); await p.act('.prefs .done'); const L = await keyAt(p); await p.shot('left');
      ok(R.r8[0] > R[9][0] && L.r8[0] < L[7][0], '左手用は、税率キーが左に来る'); ok(L[7][0] < L[8][0] && L[8][0] < L[9][0], '数字の並びは変わらない');
      ok(R['⌫'][0] > R['÷'][0] && L['⌫'][0] < L['÷'][0], '左手用は、⌫も左に来る');
      await p.fresh(); const lab = () => p.evaluate(() => [...document.querySelectorAll('#calc .rates small')].map(e => e.textContent));
      await p.act('[data-sheet=prefs]'); await p.act('[data-set=after] [data-v="1"]'); await p.act('.prefs .done');
      eq((await lab()).slice(0, 3), ['日用品・酒', '新聞など', '食品'], '4月以降は「食品」が1%キーへ移る'); eq(await keyAt(p), L, 'キーの場所は動かない');
    },

    async 保存() {
      const p = await open(); await p.fresh(); await p.keys('1 9 8 r8');
      eq(await p.evaluate(() => [...document.querySelectorAll('#calc .rates button')].map(e => e.getAttribute('aria-label').split('、')[0])), ['直前の商品を10%に直す', '直前の8%の商品を1個ふやす', '直前の商品を1%に直す', '直前の商品を税込に直す'], '読み上げの説明が、押したときの動きと合う');
      await p.keys('4 5'); await p.reload();
      let v = await p.see(); eq([v.list, v.in], [['8% 198'], '45'], '閉じても、かごと打ちかけの金額が残る');
      // 前の版で保存したデータ（デザインの記録がないもの）
      await p.evaluate(() => localStorage.setItem('kaimono-dentaku-1', JSON.stringify({ items: [{ e: '238', q: 1, ds: [], r: 8 }, { e: '100', q: 2, ds: [20], r: 10 }], s: '5', ds: [], q: 1, budget: 3000, hand: 'L', round: 'round', after: false, sample: false }))); await p.reload();
      v = await p.see(); eq([v.list, v.in, await p.txt('.budget span'), await p.getAttribute('#calc .pad', 'data-hand')], [['8% 238', '10% 100 × 2 20%引 160'], '5', '予算 3,000円', 'L'], '前の版のかご・予算・左手の設定を引きつぐ');
      for (const s of ['{こわれた', '{"items":[{"e":"alert(1)","r":8},{"e":"100","q":-3,"r":8},{"e":"50","r":99}],"s":"<b>","budget":"x"}', '5', 'null']) {
        await p.evaluate(s => { localStorage.setItem('kaimono-dentaku-1', s); localStorage.setItem('kaimono-dentaku-look', s.replace('items', 'skin')); }, s); await p.reload();
        ok(await p.evaluate(() => /^[\d,]+円$/.test(document.querySelector('#calc .total').textContent) && document.querySelector('#calc').dataset.skin === 'maru'), '保存データがこわれていても開く ' + s.slice(0, 24));
      }
    },

    async 一覧と着替え() {
      const p = await open({}, null), skin = () => p.getAttribute('#calc', 'data-skin'), shown = () => p.evaluate(() => [document.querySelector('.plan').offsetParent !== null, document.querySelector('#calc').offsetParent !== null]);
      eq([await shown(), await p.locator('.card').count()], [[true, false], 5], 'はじめて開くと、5つのデザインの一覧が出る'); await p.shot('gallery');
      const names = await p.evaluate(() => [...document.querySelectorAll('.card h2')].map(e => e.textContent)); eq(names, ['1 まるごとパグ', '2 いちごミルク', '3 おさんぽ日和', '4 ドット絵', '5 おやすみ'], names.join('・'));
      eq(await p.evaluate(() => [...document.querySelectorAll('.mini')].map(m => { const a = m.getBoundingClientRect(), b = m.firstElementChild.getBoundingClientRect(); return Math.abs(a.width - b.width) < 1 && Math.abs(a.height - b.height) < 2 && m.querySelectorAll('.scene svg').length > 0 && m.querySelector('.total').textContent === '1,064円'; })), [true, true, true, true, true], '一覧の5台に、本物の電卓とパグ丸が縮小されて出る');
      for (const [i, id] of SKINS.entries()) { await p.tap(`.card:nth-child(${i + 1})`); eq([await skin(), await shown()], [id, [false, true]], `${names[i]} を押すと、その電卓が開く`); if (i < 4) await p.act('.back'); }
      await p.keys('5 r8'); await p.reload(); eq([await skin(), await shown()], ['yoru', [false, true]], '次に開いたときも、選んだデザインの電卓から始まる');
      const seen = []; for (let i = 0; i < 5; i++) { await p.act('.pet'); seen.push(await skin()); } eq(seen, SKINS, '電卓のパグ丸を押すたびに、次のデザインに変わる'); eq((await p.see()).list.at(-1), '8% 5', '着替えても、かごの中身は変わらない');
      await p.act('[data-sheet=prefs]'); await p.act('.faces [data-id=dot]'); eq([await skin(), await p.isVisible('#calc .prefs')], ['dot', true], '設定の顔ボタンでも着替えられる'); await p.act('.more'); eq(await shown(), [true, false], '「5つを並べて見る」で一覧に戻る');
      const w = await open({ viewport: { width: 1280, height: 860 }, hasTouch: false, isMobile: false }, null); await w.click('.card:nth-child(3)'); eq([await w.getAttribute('#calc', 'data-skin'), await w.isVisible('.plan'), await w.isVisible('#calc')], ['sanpo', true, true], 'パソコンでは、一覧と電卓が並び、押すとその場で着替える'); await w.shot('wide');
    },

    async お手本() {
      const p = await open({ viewport: { width: 1280, height: 860 }, hasTouch: false, isMobile: false }, undefined, p => p.clock.install());
      const want = ['327円', '661円', '447円', '429円', '360円', '213円', '213円', '1,638円', '199円'], got = [], before = await p.see(); let v;
      for (let i = 0; i < want.length; i++) {
        await p.click(`[data-demo="${i}"]`); if (i === 8) eq(await p.evaluate(() => document.querySelector('#calc .rates .r1 small').textContent), '食品', '4月のお手本で「食品」が1%キーに出る');
        for (let n = 0; n < 60 && (await p.isHidden('#calc .act') || (await p.txt('.act')) !== '自分のかごに戻る'); n++) await p.clock.runFor(400);
        got.push(await p.txt('.total'));
      }
      eq(got, want, 'お手本9つの合計'); await p.click('#calc .act'); const after = await p.see(); eq([after.total, after.list, after.in], [before.total, before.list, before.in], 'お手本のあと、自分のかごに戻る');
      await p.click('[data-demo="1"]'); await p.clock.runFor(1500); await p.click('#calc .clear'); eq((await p.see()).list, before.list, 'お手本の途中で「空にする」を押しても、自分のかごは消えない');
      await p.click('[data-demo="1"]'); await p.clock.runFor(1500); await p.click('#calc [data-k="5"]'); v = await p.see(); eq([v.list, v.in], [before.list, '5'], 'お手本の途中でキーを押すと、自分のかごに戻って打てる');
      await p.keyboard.press('Escape'); await p.keyboard.type('00'); await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace'); await p.keyboard.press('Enter');
      eq((await p.see()).list.at(-1), '8% 5', 'パソコンのキーボードでも打てる');
      await p.focus('#calc .list li:nth-child(2) button'); await p.keyboard.press('Space'); eq([await p.sel(), await p.evaluate(() => document.activeElement.dataset.i)], [[2], '1'], 'キーボードだけでも行を選べて、選んだ行に印が残る');
      await p.keyboard.press('Delete'); eq((await p.see()).list, [before.list[0], before.list[2], '8% 5'], 'Deleteキーで、選んだ行を消せる');
      const q = await open({}, null, p => p.clock.install()); await q.tap('[data-demo="0"]'); for (let n = 0; n < 60 && (await q.isHidden('#calc .act') || (await q.txt('.act')) !== '一覧に戻る'); n++) await q.clock.runFor(400); await q.tap('#calc .act'); ok(await q.isVisible('.plan'), 'スマホでは、お手本のあと一覧に戻れる');
    },

    async アイコン() {
      // ホーム画面に置けるかどうかは、ブラウザ自身の判定を聞く。いつもの軽い試験用ブラウザは何でも合格にするので、本体（channel）で開く
      const dir = fs.mkdtempSync(path.join(require('os').tmpdir(), 'calc-icon-')), c = await chromium.launchPersistentContext(dir, { channel: 'chromium', viewport: { width: 390, height: 664 } }), p = await c.newPage();
      await p.route(/fonts\.g/, r => r.abort()); await p.goto(PAGE + 'prototype.html'); const cdp = await c.newCDPSession(p);
      const m = await cdp.send('Page.getAppManifest'), { installabilityErrors: ng } = await cdp.send('Page.getInstallabilityErrors');
      eq([m.errors, ng], [[], []], 'ホーム画面に置けると、ブラウザが判定する');
      const head = await p.evaluate(() => [...document.querySelectorAll('link[rel=icon][type="image/png"],link[rel=apple-touch-icon]')].map(l => [l.getAttribute('href'), l.getAttribute('sizes') || '180x180']));
      const list = [...head, ...JSON.parse(m.data).icons.map(i => [i.src, i.sizes])], png = f => fs.readFileSync(path.join(path.dirname(FILE), f));
      eq(list.map(([f]) => `${png(f).readUInt32BE(16)}x${png(f).readUInt32BE(20)}`), list.map(i => i[1]), `アイコン${list.length}個の大きさが、書いてあるとおり`);
      eq(png('icons/apple-touch-icon.png')[25], 2, 'iPhone用のアイコンに、すける所がない（あると黒く出る）');
      const [shown, out] = await p.evaluate(async () => {
        const load = async s => { const i = new Image(); i.src = s; await i.decode(); return i; }, i = await load('icons/maskable-512.png'), g = Object.assign(document.createElement('canvas'), { width: 512, height: 512 }).getContext('2d'); g.drawImage(i, 0, 0);
        const d = g.getImageData(0, 0, 512, 512).data, like = (n, ...c) => c.every((v, k) => Math.abs(d[n + k] - v) < 9); let out = 0;
        for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const n = (y * 512 + x) * 4; if (Math.hypot(x - 255.5, y - 255.5) > 205 && (y < 370 && like(n, 0x46, 0x32, 0x2f) || like(n, 0x3b, 0x7d, 0xdd) || like(n, 0xff, 0xb8, 0x3f))) out++; }
        return [document.querySelector('.bar img').naturalWidth > 0, out];
      });
      ok(shown, '一覧の題名の横に、アイコンが出る'); eq(out, 0, 'Androidで丸く切り抜かれても、耳とキーが欠けない');
      await c.close(); fs.rmSync(dir, { recursive: true });
    },

    async 動きを減らす設定() {
      const p = await open({ reducedMotion: 'reduce' }); await p.row(1); await p.act('.eat'); eq([await p.locator('.fly').count(), (await p.see()).list.length], [0, 2], '動きを減らす設定では、金額が飛ばず、消えるだけ');
      const q = await open(); await q.row(1); await q.act('.eat'); ok(await q.locator('.fly').count() === 1, '消した金額が、パグ丸の口へ飛ぶ'); await q.key('5'); eq((await q.see()).in, '5', '飛んでいるあいだも、次の数字を打てる'); await q.waitForTimeout(800); eq(await q.locator('.fly').count(), 0, '飛んだ飾りは残らない');
    },
  };

  // 画面の文字すべてについて、実際に描かれた背景との明るさの差を調べる（大きい字は3、ほかは4.5以上）。
  // 絵や模様の上の文字も調べるため、文字だけ消した画面を撮り、その場所の色を読む
  const ruler = await (await b.newContext()).newPage();
  const contrast = async (p, where) => {
    const list = await p.evaluate(() => {
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), r = [];
      while (w.nextNode()) { const e = w.currentNode.parentElement, t = w.currentNode.data.trim(); if (!t || !e.offsetParent || e.closest('script,style,:disabled,.sr,.mini,svg')) continue;
        const g = document.createRange(); g.selectNodeContents(w.currentNode); const c = getComputedStyle(e), px = parseFloat(c.fontSize);
        const clip = [...function* () { for (let x = e; x; x = x.parentElement) if (getComputedStyle(x).overflowY !== 'visible') yield x.getBoundingClientRect(); }()];
        for (const b of g.getClientRects()) { const top = Math.max(b.top, 0, ...clip.map(k => k.top)), bottom = Math.min(b.bottom, innerHeight, ...clip.map(k => k.bottom)); if (b.width > 2 && bottom - top > 6 && b.left >= 0 && b.right <= innerWidth + 1 && [.1, .5, .9].every(f => [.15, .85].every(g => { const h = document.elementFromPoint(b.left + b.width * f, top + (bottom - top) * g); return !h || h.contains(e) || e.contains(h) || c.pointerEvents === 'none'; }))) r.push({ t: t.slice(0, 12), c: c.color, big: px >= 24 || px >= 18.66 && c.fontWeight >= 700, x: b.left, y: top + (bottom - top) * .15, w: b.width, h: (bottom - top) * .7 }); } }
      return r; });
    const css = await p.addStyleTag({ content: '*{color:transparent!important;-webkit-text-stroke-color:transparent!important;text-shadow:none!important;text-decoration-color:transparent!important;transition:none!important;animation:none!important}.fly{display:none}' });
    const shot = (await p.screenshot()).toString('base64'); await css.evaluate(e => e.remove());
    return ruler.evaluate(async ([shot, list, where]) => {
      const im = new Image(); im.src = 'data:image/png;base64,' + shot; await im.decode(); const k = document.createElement('canvas'); k.width = im.width; k.height = im.height; const g = k.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
      const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, L = c => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]), low = [];
      for (const { t, c, big, x, y, w, h } of list) {
        const a = L(c.match(/[\d.]+/g).map(Number)), d = g.getImageData(Math.floor(x), Math.floor(y), Math.max(1, Math.ceil(w)), Math.max(1, Math.ceil(h))).data, all = [];
        for (let i = 0; i < d.length; i += 4) { const z = L([d[i], d[i + 1], d[i + 2]]); all.push((Math.max(a, z) + .05) / (Math.min(a, z) + .05)); }
        all.sort((p, q) => p - q); const worst = all[Math.floor(all.length * .06)];   // 絵のふちなど、面積6%までのすみは許す
        if (worst < (big ? 3 : 4.5)) low.push(`${where} ${t} ${worst.toFixed(2)}`);
      }
      return { n: list.length, low }; }, [shot, list, where]);
  };
  for (const id of SKINS) parts['読みやすさ ' + id] = async () => {
    let n = 0; const low = new Set(), p = await open({}, { skin: id, view: 'calc' }), scan = async (w, page = p) => { const r = await contrast(page, w); n += r.n; r.low.forEach(x => low.add(x)); };
    await scan('入力中'); await p.key('割引'); await scan('割引'); await p.key('dno'); await p.row(1); await p.row(3); await scan('選び中'); await p.act('.eat'); await p.waitForTimeout(700); await scan('消したあと'); await p.key('r8'); await p.waitForTimeout(700); await scan('足したあと');
    await p.keys('1 00'); await p.act('.budget span'); await p.waitForTimeout(100); await scan('予算オーバー'); await p.act('[data-sheet=detail]'); await scan('内訳'); await p.act('[data-sheet=prefs]'); await scan('設定'); await p.act('.prefs .done'); await p.act('.clear'); await p.waitForTimeout(700); await scan('空');
    const s = await open({ viewport: { width: 375, height: 553 } }, { skin: id, view: 'calc' }); await scan('小さい画面', s); await s.keys('1 00'); await s.act('.budget span'); await scan('小さい画面オーバー', s);
    eq([...low], [], `${id}: 文字${n}か所が、実際の背景の上で読みやすい`);
  };
  parts['読みやすさ 一覧'] = async () => { const p = await open({ viewport: { width: 390, height: 1900 } }, null), w = await open({ viewport: { width: 1440, height: 1100 }, hasTouch: false, isMobile: false }, null), a = await contrast(p, 'スマホ'), c = await contrast(w, 'パソコン'); eq([...a.low, ...c.low], [], `一覧: 文字${a.n + c.n}か所が読みやすい`); };

  // どのデザインでも、キーは同じ場所・同じ大きさ。文字ははみ出さず、パグ丸は合計の数字に重ならない
  const spots = {};
  for (const [w, h] of [[320, 500], [360, 600], [375, 553], [390, 664], [412, 780], [430, 860]]) parts[`大きさ ${w}×${h}`] = async () => {
    const res = await Promise.all(SKINS.map(async id => {
      const p = await open({ viewport: { width: w, height: h } }, { skin: id, view: 'calc' }), ng = [];
      const look = (name, digits) => p.evaluate(([name, digits, h]) => {
        const q = s => document.querySelector('#calc ' + s), box = e => e.getBoundingClientRect(), text = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); }, r = [];
        if (document.documentElement.scrollWidth > innerWidth) r.push('横にはみ出す'); if (box(q('.pad')).bottom > innerHeight + 1 && q('.pad').offsetParent) r.push('下にはみ出す');
        for (const e of document.querySelectorAll('#calc :is(.pad button,.tools button,.sum p,.total,.in,.note,.act,.eat,.quit,.picked p,.list button>*,.sheet *)')) { if (!e.offsetParent || !e.textContent.trim() || e.closest('.sheet') && e.children.length) continue; const a = text(e), z = box(e), pad = e.closest('.rates') ? 3 : -1; if (a.left < z.left + pad - 0.5 || a.right > z.right - pad + 0.5 || a.right > innerWidth + 1 || a.left < -1) r.push('字がはみ出す ' + (e.dataset.k || e.className || e.textContent.slice(0, 8))); }
        const T = text(q('.total')), hit = (a, b, m = 0) => a.left < b.right - m && a.right > b.left + m && a.top < b.bottom - m && a.bottom > b.top + m;
        const pugs = [...document.querySelectorAll('#calc .scene svg:is(.eye,.hug,.walk,.px,.moon)')].map(box), d = { left: T.left, right: T.right, top: T.top + T.height * .16, bottom: T.bottom - T.height * .16 };
        if (pugs.some(x => hit(x, d, digits > 5 ? 9 : 6))) r.push('パグ丸が合計に重なる');
        for (const s of ['.budget span', '.budget b', '.sum p']) { const e = q(s); if (e.offsetParent && e.textContent && hit(text(e), d, 2)) r.push('合計が文字と重なる ' + s); }
        if (h <= 640 && ['.budget span', '.budget b'].some(s => box(q(s)).width && (box(q(s)).left < text(q('.clear')).right || box(q(s)).right > text(q('[data-sheet=detail]')).left))) r.push('予算が左右のボタンと重なる');
        return r.map(x => `${name}: ${x}`); }, [name, digits, h]);
      ng.push(...await look('最初', 4)); await p.row(1); ng.push(...await look('選び中', 4)); await p.act('.quit'); await p.key('割引'); ng.push(...await look('割引', 4)); await p.key('dno');
      await p.act('[data-sheet=prefs]'); ng.push(...await look('設定', 4)); await p.act('[data-sheet=detail]'); ng.push(...await look('内訳', 4)); await p.act('.detail .done');
      await p.fresh(); await p.keys('1 2 8 0 × 1 2 − 1 9 8 0 0 割引 d10 割引 d5'); ng.push(...await look('長い式', 1)); await p.fresh();
      await p.keys('1 9 8 0 r8 2 5 00'); await p.act('.budget span'); await p.waitForTimeout(550); ng.push(...await look('予算の途中', 4)); await p.keys('1 2 8 0 0 r10'); await p.waitForTimeout(700); ng.push(...await look('5けた・予算オーバー', 5));
      await p.keys('9 8 0 0 0 0 r8 1 2 3 4 5 6 7'); ng.push(...await look('7けた', 7)); if (out) await p.screenshot({ path: path.join(out, `size-${w}-${id}.png`) });
      const at = await keyAt(p), size = await p.evaluate(() => { const K = k => document.querySelector(`#calc .pad [data-k="${k}"]`).getBoundingClientRect(); return { num: K('5').height, w: K('5').width, tax: K('r8').width, sub: K('×').height, list: document.querySelector('#calc .list').clientHeight }; });
      await p.context().close(); return { id, ng, at, size };
    }));
    for (const { id, ng, size: s } of res) ok(!ng.length && s.num + (id === 'dot' ? 6 : 0) >= (h < 540 ? 50 : 55) && s.list >= (h < 540 ? 36 : 80), `${w}×${h} ${id} 数字${s.w.toFixed(0)}×${s.num.toFixed(0)} 税率${s.tax.toFixed(0)}×${s.num.toFixed(0)} 補助${s.sub.toFixed(0)} 明細${s.list}px ${[...new Set(ng)].join(' / ')}`);
    // ドット絵はふちの3pxをキーの外に描くので、中心の場所で比べる
    const mid = a => Object.fromEntries(Object.entries(a).map(([k, [x, y, w, h]]) => [k, [x + w / 2, y + h / 2]])), one = mid(res[0].at);
    ok(res.every(r => { const m = mid(r.at); return Object.keys(one).every(k => Math.abs(m[k][0] - one[k][0]) <= 1 && Math.abs(m[k][1] - one[k][1]) <= 1); }), `${w}×${h} 5つのデザインで、${Object.keys(one).length}個のキーが同じ場所にある`);
  };

  // 重い絵の画面が多いので、4つずつ同時に進める
  const queue = Object.entries(parts), t0 = Date.now();
  await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) { const [name, f] = queue.shift(); try { await f(); } catch (e) { ok(false, `${name} が途中で止まった: ${String(e).split('\n').slice(0, 3).join(' ')}`); } } }));
  if (process.env.FONTS) ok(got.size > 6, `書体のファイル${got.size}個を読みこんで調べた`);
  ok(!errs.length, 'JSエラーも確認画面もなし ' + errs.join());
  await b.close(); srv.close(); console.log(`${bad ? `NG ${bad}件` : 'すべてOK'}（${n}項目、${Math.round((Date.now() - t0) / 1000)}秒）`); process.exit(bad ? 1 : 0);
})();
