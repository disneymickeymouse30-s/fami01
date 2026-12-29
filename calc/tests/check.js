// 使い方: node calc/tests/check.js [スクショ保存先]
// 1) 計算: 端数処理・割引・税率の日付を、整数だけで書いた別の計算と突き合わせる
// 2) 操作: 指の操作（2本指の重ね打ち、キーのすき間、長押し）で、買い物の流れを一通り打つ
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const FILE = path.resolve(__dirname, '../prototype.html'), out = process.argv[2];
let bad = 0;
const ok = (c, m) => { console.log((c ? 'OK  ' : 'NG  ') + m); if (!c) bad++; };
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

// ---- 2) 操作 ----
(async () => {
  const b = await chromium.launch(), errs = [];
  async function open(o = {}, before) {
    const c = await b.newContext({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true, colorScheme: 'light', ...o }), p = await c.newPage();
    p.on('pageerror', e => errs.push(e.message)); p.on('dialog', d => { errs.push('確認画面が出た: ' + d.message()); d.dismiss(); });
    await p.route(/fonts\.g/, r => r.abort()); if (before) await before(p);
    await p.goto('file://' + FILE);
    p.setDefaultTimeout(5000);
    p.key = k => p.tap(`.pad [data-k="${k}"]`);
    p.keys = async s => { for (const k of s.split(' ')) await p.key(k); };
    p.fresh = async () => { if (await p.evaluate(() => document.querySelector('#total').textContent !== '0円' || document.querySelector('#in').textContent)) await p.tap('#clear'); };
    p.txt = s => p.evaluate(s => document.querySelector(s).textContent, s);
    p.see = () => p.evaluate(() => ({ total: document.querySelector('#total').textContent, in: document.querySelector('#in').textContent, note: document.querySelector('#note').textContent,
      list: [...document.querySelectorAll('#list button')].map(e => [...e.children].map(x => x.textContent.trim()).filter(Boolean).join(' ')) }));
    p.wide = async m => { const r = await p.evaluate(() => { const w = document.querySelector('.calc').getBoundingClientRect(); return [...document.querySelectorAll('.calc>:not(.sr)')].filter(e => e.offsetParent).map(e => [e.id || e.className, e.getBoundingClientRect()]).filter(([, r]) => Math.abs(r.left - w.left) > 1 || Math.abs(r.right - w.right) > 1 || r.bottom > w.bottom + 1).map(([n]) => n); }); eq(r, [], m + 'の画面がくずれない'); };
    p.shot = async n => { if (out) await p.screenshot({ path: path.join(out, n + '.png') }); };
    return p;
  }

  const parts = {
    async 基本() {
      const p = await open();
      eq((await p.see()).total, '1,064円', '見本のかご 合計1,064円'); ok(/見本/.test((await p.see()).note), '見本であることを知らせる'); await p.shot('first');
      eq([await p.txt('#count'), await p.txt('#budget b')], ['税込・5点', 'あと 936円'], '点数と予算の残り');
      await p.reload(); ok(/見本/.test((await p.see()).note), '開き直しても、見本であることを知らせる');
      await p.keys('5 0'); eq((await p.see()).in, '50', '見本の金額の続きにならず、打った数字だけが入る'); await p.key('⌫'); await p.key('⌫');
      await p.tap('#clear'); eq([(await p.see()).total, await p.txt('#budget')], ['0円', '予算を決める'], '空にすると、見本の予算も消える'); await p.tap('#act'); eq([(await p.see()).total, await p.txt('#budget b')], ['1,064円', 'あと 936円'], '元に戻すと、見本も予算も戻る');
      await p.keys('3 00 0'); await p.tap('#budget'); await p.tap('#budget'); await p.keys('3 00 0'); await p.tap('#budget'); await p.tap('#clear'); eq(await p.txt('#budget b'), 'あと 3,000円', '自分で決めた予算は、見本を空にしても残る');
      await p.reload(); ok(!/見本/.test((await p.see()).note), '見本を消したあとは、見本と出さない');
      await p.keys('1 9 8'); eq(await p.evaluate(() => [...document.querySelectorAll('#rates small')].map(e => e.textContent)), ['＋217円', '＋213円', '＋199円', '＋198円'], '198を打つと、各キーに足される税込額が出る');
      const flows = [
        ['F01 食品を1つ', '1 9 8 r8', '213円', ['8% 198']],
        ['F02 税率を混ぜる', '1 9 8 r8 2 9 8 r10 1 2 0 r1', '661円', ['8% 198', '10% 298', '1% 120']],
        ['F03 同じ税率キーで＋1個', '1 3 8 r8', '149円', ['8% 138'], async () => { for (let i = 0; i < 2; i++) { await p.waitForTimeout(130); await p.key('r8'); } }, '447円', ['8% 138 × 3 414']],
        ['F03 ×で個数', '1 3 8 × 3 r8', '447円', ['8% 138 × 3 414']],
        ['F04 割引シール', '4 9 8 割引 d20 r8', '429円', ['8% 498 20%引 398']],
        ['F04 割引の重ねがけ', '1 0 00 割引 d30 割引 d10 r8', '680円', ['8% 1,000 30%引 10%引 630']],
        ['F04 足したあとで割引', '4 9 8 r8 割引 d50', '268円', ['8% 498 半額 249']],
        ['F04 円引き', '4 9 8 割引 dyen 1 00 r8', '429円', ['8% 498−100 398']],
        ['F04 20%引からさらに50円引き', '4 9 8 割引 d20 割引 dyen 5 0 r8', '375円', ['8% 398.4−50 348']],
        ['F04 割引してから3個', '4 9 8 割引 d20 × 3 r8', '1,290円', ['8% 398.4 × 3 1,195']],
        ['F05 税込の値札', '2 1 3 r0', '213円', ['税込 213']],
        ['F06 税率の押し間違い', '3 2 8 r8 r10', '360円', ['10% 328']],
        ['F07 金額の打ち間違い', '1 8 9 r8 ⌫ ⌫ ⌫ 9 8 r8', '213円', ['8% 198']],
        ['F11 クーポン', '1 9 8 0 r8 − 5 00 r0', '1,638円', ['8% 1,980', '税込 −500']],
      ];
      for (const [name, keys, total, list, more, total2, list2] of flows) {
        await p.fresh(); await p.keys(keys); let v = await p.see();
        eq([v.total, v.list], [total, list], `${name} → ${total}`);
        if (more) { await more(); v = await p.see(); eq([v.total, v.list], [total2, list2], `${name} → ${total2}`); }
      }
      await p.fresh(); let v = await p.see();
      eq([v.total, v.list, v.note], ['0円', [], '2行を消しました'], 'F10 空にする（確認画面なし）');
      await p.tap('#act'); eq((await p.see()).total, '1,638円', 'F10 元に戻す');
    },

    async 直しと消す() {
      const p = await open(); await p.fresh(); await p.keys('1 9 8 r8 3 2 8 r10');
      await p.tap('#list li:nth-child(1) button'); await p.wide('商品の直し'); await p.shot('fix');
      await p.keys('e+ e+'); eq((await p.see()).list[0], '8% 198 × 3 594', 'F08 明細を押して個数を増やす');
      await p.key('e-'); await p.key('r10'); eq((await p.see()).list[0], '10% 198 × 2 396', 'F08 個数を減らし、税率を変える');
      await p.key('ecut'); await p.key('d30'); eq((await p.see()).list[0], '10% 198 × 2 30%引 277', 'F08 あとから割引をつける');
      await p.tap('#list li:nth-child(1) button'); await p.key('edel');
      let v = await p.see(); eq([v.list, v.total], [['10% 328'], '360円'], 'F08 削除');
      await p.tap('#act'); eq((await p.see()).list.length, 2, 'F08 削除を元に戻す');
      await p.keys('5 5 5'); const s = await p.evaluate(() => { const r = document.querySelector('[data-k="⌫"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
      await p.dispatchEvent('[data-k="⌫"]', 'pointerdown', { pointerId: 9, button: 0, clientX: s[0], clientY: s[1], bubbles: true }); await p.waitForTimeout(620);
      eq((await p.see()).in, '', '⌫の長押しで、入力をまとめて消す'); await p.dispatchEvent('[data-k="⌫"]', 'pointerup', { pointerId: 9, bubbles: true });
      eq((await p.see()).list.length, 2, '長押しで、足した商品までは消えない');
    },

    async 割引の途中() {
      const p = await open(); await p.fresh(); await p.keys('1 9 8 r8 3 2 8 r10 5 00 r8');
      await p.tap('#list li:nth-child(1) button'); await p.keys('割引 r10'); eq((await p.see()).list[0], '10% 198', '割引を選ぶ途中の税率キーは、その商品の税率を変える（個数は増えない）');
      await p.key('d20'); eq((await p.see()).list[0], '10% 198 20%引 158', '続けて割引も選べる');
      await p.tap('#list li:nth-child(1) button'); await p.keys('割引 dyen 5 0'); let v = await p.see(); eq([v.list, v.in], [['10% 328', '8% 500'], '158.4−50＝108.4'], '足したあとの20%引きの商品を、さらに50円引きする');
    },

    async 予算と内訳() {
      const p = await open(); await p.fresh(); await p.keys('5 00'); await p.tap('#budget');
      eq(await p.txt('#budget'), '予算 500円あと 500円', 'F09 金額を打って「予算」を押す');
      await p.keys('4 9 8 r8'); eq(await p.txt('#budget b'), '37円オーバー', 'F09 予算を超えた額を出す'); await p.shot('over');
      await p.tap('#clear'); await p.keys('2 3 8 r8 1 3 8 × 3 r8 3 2 8 r10'); await p.tap('#b-detail'); await p.wide('内訳'); await p.shot('detail');
      const rows = () => p.evaluate(() => [...document.querySelectorAll('#rows tr')].map(r => [...r.children].map(c => c.textContent).join('|')));
      eq(await rows(), ['10%対象|328|32|360', '8%対象|652|52|704', '合計||84|1,064'], '内訳は税率ごとに1回だけ端数処理');
      await p.tap('#round [data-v=round]'); eq((await p.see()).total, '1,065円', '四捨五入に変えると1,065円');
      await p.tap('#round [data-v=ceil]'); eq((await p.see()).total, '1,066円', '切り上げに変えると1,066円');
      await p.tap('#detail [data-close]'); ok(await p.isHidden('#detail'), '内訳を閉じる');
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
    },

    async 指の動き() {
      const p = await open(); await p.fresh(); const cdp = await p.context().newCDPSession(p);
      const at = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.pad button')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [e.dataset.k, { x: r.x + r.width / 2, y: r.y + r.height / 2 }]; })));
      const T = (type, ...pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([k, id]) => ({ ...at[k], id })) });
      // 前の指を離す前に次の指を置く。clickを待つ作りだと抜ける
      await T('touchStart', ['1', 0]); await T('touchStart', ['1', 0], ['9', 1]); await T('touchEnd', ['1', 0]); await T('touchStart', ['9', 1], ['8', 2]); await T('touchEnd', ['9', 1]); await T('touchStart', ['8', 2], ['r8', 3]); await T('touchEnd', ['8', 2]); await T('touchEnd', ['r8', 3]);
      eq((await p.see()).list, ['8% 198'], '指を重ねて速く打っても、1つも抜けず、2度入らない');
      // 指が少しすべっても入る
      await p.fresh(); await T('touchStart', ['5', 0]);
      for (let i = 1; i < 5; i++) { await p.waitForTimeout(16); await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at['5'].x + i * 3.5, y: at['5'].y + i * 3, id: 0 }] }); }
      await T('touchEnd'); await p.waitForTimeout(200);
      eq((await p.see()).in, '5', '指がすべっても1回だけ入る');
      const hole = await p.evaluate(() => { const r = document.querySelector('.pad').getBoundingClientRect(); let n = 0, miss = 0; for (let y = r.top + 1; y < r.bottom - 5; y += 3) for (let x = r.left + 5; x < r.right - 5; x += 3) { n++; if (!document.elementFromPoint(x, y)?.closest('button')) miss++; } return [n, miss]; });
      eq(hole[1], 0, `キーのすき間も反応する（${hole[0]}点を調べた）`);
      const c = await p.evaluate(() => [...document.querySelectorAll('.pad,.pad button')].filter(e => getComputedStyle(e).touchAction !== 'none').length); eq(c, 0, 'キーの上では拡大もスクロールもしない');
      await p.fresh(); await p.waitForTimeout(650); await p.focus('[data-k="7"]'); await p.keyboard.press('Space'); eq((await p.see()).in, '7', '読み上げ機能やキーボードの決定でも、1回だけ入る');
    },

    async 左手と4月() {
      const p = await open(), pos = () => p.evaluate(() => Object.fromEntries([...document.querySelectorAll('.pad button')].filter(e => e.offsetParent).map(e => { const r = e.getBoundingClientRect(); return [e.dataset.k, [Math.round(r.x), Math.round(r.y)]]; })));
      const R = await pos(); await p.tap('#b-prefs'); await p.wide('設定'); await p.shot('prefs'); await p.tap('#hand [data-v=L]'); await p.tap('#prefs [data-close]'); const L = await pos(); await p.shot('left');
      ok(R.r8[0] > R[9][0] && L.r8[0] < L[7][0], '左手用は、税率キーが左に来る'); ok(L[7][0] < L[8][0] && L[8][0] < L[9][0], '数字の並びは変わらない');
      ok(R['⌫'][0] > R['÷'][0] && L['⌫'][0] < L['÷'][0], '左手用は、⌫も左に来る');
      await p.fresh(); const lab = () => p.evaluate(() => [...document.querySelectorAll('#rates small')].map(e => e.textContent));
      await p.tap('#b-prefs'); await p.tap('#when [data-v="1"]'); await p.tap('#prefs [data-close]');
      eq((await lab()).slice(0, 3), ['日用品・酒', '新聞など', '食品'], '4月以降は「食品」が1%キーへ移る'); eq(await pos(), L, 'キーの場所は動かない'); await p.shot('april');
    },

    async 保存() {
      const p = await open(); await p.fresh(); await p.keys('1 9 8 r8');
      eq(await p.evaluate(() => [...document.querySelectorAll('#rates button')].map(e => e.getAttribute('aria-label').split('、')[0])), ['直前の商品を10%に直す', '直前の8%の商品を1個ふやす', '直前の商品を1%に直す', '直前の商品を税込に直す'], '読み上げの説明が、押したときの動きと合う');
      await p.keys('4 5'); await p.reload();
      const v = await p.see(); eq([v.list, v.in], [['8% 198'], '45'], '閉じても、かごと打ちかけの金額が残る');
      for (const s of ['{こわれた', '{"items":[{"e":"alert(1)","r":8},{"e":"100","q":-3,"r":8},{"e":"50","r":99}],"s":"<b>","budget":"x"}', '5', 'null']) {
        await p.evaluate(s => localStorage.setItem('kaimono-dentaku-1', s), s); await p.reload();
        ok(/^[\d,]+円$/.test((await p.see()).total), '保存データがこわれていても開く ' + s.slice(0, 24));
      }
    },

    async お手本() {
      const p = await open({ viewport: { width: 1280, height: 860 }, hasTouch: false, isMobile: false }, p => p.clock.install());
      let v; const want = ['213円', '661円', '447円', '429円', '360円', '213円', '213円', '1,638円', '199円'], got = [], before = await p.see();
      for (let i = 0; i < want.length; i++) {
        await p.click(i < 8 ? `#demo li:nth-child(${i + 1}) .btn` : '#april'); if (i === 8) eq(await p.evaluate(() => document.querySelector('#rates .r1 small').textContent), '食品', '4月のお手本で「食品」が1%キーに出る');
        for (let n = 0; n < 40 && await p.isHidden('#act') || (await p.txt('#act')) !== '自分のかごに戻る' && n < 40; n++) await p.clock.runFor(500);
        got.push(await p.txt('#total'));
      }
      eq(got, want, 'お手本9つの合計'); await p.click('#act'); const after = await p.see(); eq([after.total, after.list, after.in], [before.total, before.list, before.in], 'お手本のあと、自分のかごに戻る');
      await p.click('#demo li:nth-child(2) .btn'); await p.clock.runFor(1500); await p.click('#clear'); eq((await p.see()).list, before.list, 'お手本の途中で「空にする」を押しても、自分のかごは消えない');
      await p.click('#demo li:nth-child(2) .btn'); await p.clock.runFor(1500); await p.click('[data-k="5"]'); v = await p.see(); eq([v.list, v.in], [before.list, '5'], 'お手本の途中でキーを押すと、自分のかごに戻って打てる');
      await p.keyboard.press('Escape'); await p.keyboard.type('00'); await p.keyboard.press('Backspace'); await p.keyboard.press('Backspace'); await p.keyboard.press('Enter');
      eq((await p.see()).list.at(-1), '8% 5', 'パソコンのキーボードでも打てる');
    },

    async 見やすさ() {
      // 画面に出ている文字すべてについて、背景との明るさの差を調べる（大きい字は3、ほかは4.5以上）
      for (const cs of ['light', 'dark']) {
        const p = await open({ colorScheme: cs }), low = new Set(); let n = 0;
        const scan = async where => { const r = await p.evaluate(() => {
          const rgb = c => { const m = c.match(/[\d.]+/g).map(Number); return m.length < 4 ? [...m, 1] : m; }, lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, L = c => .2126 * lin(c[0]) + .7152 * lin(c[1]) + .0722 * lin(c[2]);
          const back = e => { for (let x = e; x; x = x.parentElement) { const c = rgb(getComputedStyle(x).backgroundColor); if (c[3] > .99) return c; } return [255, 255, 255, 1]; };
          const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), bad = []; let n = 0;
          while (w.nextNode()) { const e = w.currentNode.parentElement, t = w.currentNode.data.trim(); if (!t || !e.offsetParent || e.closest('script,style,:disabled,.sr')) continue;
            const g = getComputedStyle(e), a = L(rgb(g.color)), z = L(back(e)), k = (Math.max(a, z) + .05) / (Math.min(a, z) + .05), px = parseFloat(g.fontSize), big = px >= 24 || px >= 18.66 && g.fontWeight >= 700; n++;
            if (k < (big ? 3 : 4.5)) bad.push(t.slice(0, 14) + ' ' + k.toFixed(2)); }
          return { n, bad }; }); n += r.n; r.bad.forEach(x => low.add(where + ': ' + x)); };
        await scan('入力中'); await p.key('割引'); await scan('割引'); await p.key('dno'); await p.tap('#list li:nth-child(1) button'); await scan('直し'); await p.key('eok'); await p.key('r8'); await scan('足したあと');
        await p.keys('1 00'); await p.tap('#budget'); await scan('予算オーバー'); await p.tap('#b-detail'); await scan('内訳'); await p.tap('#b-prefs'); await scan('設定'); await p.tap('#v-plan'); await scan('説明');
        eq([...low], [], `${cs === 'dark' ? '暗い' : '明るい'}画面で、文字${n}か所が読みやすい`);
      }
    },

    async 大きさ() {
      for (const [w, h, cs] of [[320, 500, 'light'], [360, 600, 'dark'], [375, 553, 'light'], [390, 664, 'light'], [412, 780, 'dark'], [430, 860, 'light']]) {
        const p = await open({ viewport: { width: w, height: h }, colorScheme: cs }), wide = () => p.evaluate(() => { const r = document.querySelector('#in').getBoundingClientRect(); return document.documentElement.scrollWidth <= innerWidth && r.right <= innerWidth && r.left >= 0; });
        const first = await wide(); await p.fresh(); await p.keys('1 2 8 0 × 1 2 − 1 9 8 0 0 割引 d10 割引 d5'); const long = await wide(); await p.fresh(); await p.keys('1 2 8 0 0 0 r10 9 8 0 0 0 0 r8 1 2 3 4 5 6 7');
        const r = await p.evaluate(() => {
          const text = e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
          const box = e => e.getBoundingClientRect(), K = k => box(document.querySelector(`.pad [data-k="${k}"]`));
          return { over: document.documentElement.scrollWidth - innerWidth, below: Math.round(box(document.querySelector('.pad')).bottom - innerHeight), num: K('5').height, w: K('5').width, tax: K('r8').width, sub: K('×').height, list: document.querySelector('#list').clientHeight,
            clip: [...document.querySelectorAll('.pad button,.tools button,#budget,.sum p,#total,#in,#note,#list button>*')].filter(e => { if (!e.offsetParent || !e.textContent) return false; const a = text(e), z = box(e); return a.left < z.left - 1 || a.right > z.right + 1; }).map(e => e.id || e.dataset.k || e.textContent), tight: [...document.querySelectorAll('#rates small')].filter(e => { const a = text(e), z = box(e.parentElement); return a.left < z.left + 3 || a.right > z.right - 3; }).map(e => e.textContent),
            hit: (() => { const t = document.querySelector('#total'), a = { top: box(t).top, bottom: box(t).bottom, left: text(t).left }, z = document.querySelector('.sum p'), y = document.querySelector('#budget'); const L = [z, y].filter(e => e.offsetParent && box(e).bottom > a.top && box(e).top < a.bottom).map(e => text(e).right); return L.some(x => x > a.left); })() };
        });
        ok(first && long && r.over <= 0 && r.below <= 0 && !r.clip.length && !r.tight.length && !r.hit && r.num >= (h < 540 ? 50 : 55) && r.list >= (h < 540 ? 16 : 36), `${w}×${h} 数字${r.w.toFixed(0)}×${r.num.toFixed(0)} 税率${r.tax.toFixed(0)}×${r.num.toFixed(0)} 補助${r.sub.toFixed(0)} 明細${r.list}px はみ出し${[...r.clip, ...r.tight].join() || 'なし'}${r.hit ? ' 合計が左の文字と重なる' : ''}${first ? '' : ' 最初の画面がはみ出す'}${long ? '' : ' 長い式がはみ出す'}`);
        await p.shot(`size-${w}`); await p.context().close();
      }
    },
  };
  const res = await Promise.allSettled(Object.values(parts).map(f => f()));
  res.forEach((r, i) => { if (r.status === 'rejected') ok(false, `${Object.keys(parts)[i]} が途中で止まった: ${String(r.reason).split('\n').slice(0, 3).join(' ')}`); });
  ok(!errs.length, 'JSエラーも確認画面もなし ' + errs.join());
  await b.close(); console.log(bad ? `NG ${bad}件` : 'すべてOK'); process.exit(bad ? 1 : 0);
})();
