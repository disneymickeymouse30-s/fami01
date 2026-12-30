// 使い方: node calc/tools/fonts.js
// index.html に出てくる字だけを読みこむように、書体のリンクを作り直す。画面の文章や記号を足したら動かす
// （忘れると、足した字だけ別の書体になる。calc/tests/check.js が気づく）
const fs = require('fs'), path = require('path'), FILE = path.resolve(__dirname, '../index.html');
const uniq = s => [...new Set(s.replace(/\s/g, ''))].sort().join('');

function links(html) {
  const said = html.slice(html.indexOf('<body')).replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/ .*$/gm, '$1');   // 説明の文は数えない
  const ascii = Array.from({ length: 94 }, (_, i) => String.fromCharCode(33 + i)).join(''), all = uniq(said.match(/[^\x00-\x7f]/g).join('') + ascii);
  const name = id => new RegExp(`${id}: '([^']+)'`).exec(html.slice(html.indexOf('const SKINS')))[1];   // きせかえの題名は、そのデザインの数字と同じ書体で出す
  const num = '0123456789,.%×÷−+＋=＝()', yen = '円引半額税込割';
  return [
    ['M+PLUS+Rounded+1c:wght@500;800;900', all],
    ['Mochiy+Pop+One', num + yen + name('maru')],
    ['Cherry+Bomb+One', num + name('ichigo')],
    ['Zen+Maru+Gothic:wght@900', num + yen + name('yoru')],
    ['Press+Start+2P', num],
    ['DotGothic16', all],
  ].map(([family, text]) => `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${family}&amp;display=swap&amp;text=${encodeURIComponent(uniq(text))}">`).join('\n');
}
const put = html => html.replace(/(<!--fonts-->)[\s\S]*?(<!--\/fonts-->)/, (_, a, b) => `${a}\n${links(html)}\n${b}`);

module.exports = { put };
if (require.main === module) {
  const old = fs.readFileSync(FILE, 'utf8'), html = put(old);
  if (html !== old) fs.writeFileSync(FILE, html);
  console.log(html === old ? '書体のリンクは、このままで合っています' : '書体のリンクを作り直しました');
}
