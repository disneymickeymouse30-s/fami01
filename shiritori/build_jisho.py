"""jisho.js を作る。一般的な名詞の「よみ,漢字」一覧(種類分けなし。ゲームでは首かしげになる言葉)。

元データ: JMdict (EDRDG) https://www.edrdg.org/edrdg/licence.html  CC BY-SA
使い方: pip download --no-deps jamdict-data で取った中の jamdict.db.xz を展開し
        python3 build_jisho.py jamdict.db
"""
import collections, re, sqlite3, sys
from pathlib import Path

here = Path(__file__).parent
db = sqlite3.connect(sys.argv[1])
hira = lambda s: ''.join(chr(ord(c) - 0x60) if 'ァ' <= c <= 'ヶ' else c for c in s)


def group(sql):
    d = collections.defaultdict(list)
    for k, v in db.execute(sql):
        d[k].append(v)
    return d


src = (here / 'kotoba.js').read_text(encoding='utf-8')
hand = set(re.findall(r'[ぁ-ゖー]+', src[src.index('const HAND='):src.index('const REPLY=')]))
hand |= set(re.findall(r'^([ぁ-ゖー]+)\|', src, re.M))
ng = re.compile(re.search(r'const NG=/(.*)/;', src)[1])
pos, misc = group('select sid,text from pos'), group('select sid,text from misc')
sense, kanji = group('select idseq,ID from Sense order by ID'), group('select idseq,ID from Kanji order by ID')
ktext = dict(db.execute('select ID,text from Kanji'))
kpri, rpri = group('select kid,text from KJP'), group('select kid,text from KNP')
SKIP = {'archaism', 'obsolete term', 'obscure term', 'vulgar expression or word', 'derogatory',
        'rude or X-rated term (not displayed in educational software)'}

out = collections.defaultdict(list)
for rid, seq, text in db.execute('select ID,idseq,text from Kana order by ID').fetchall():
    r, s = hira(text), sense[seq][0]
    if not re.fullmatch('[ぁ-ゖー]{1,10}', r) or ng.search(r) or SKIP & set(misc[s]):
        continue
    if not any(p.startswith('noun') for p in pos[s]):
        continue
    if r not in hand and not rpri[rid]:
        continue
    ks = [k for k in kanji[seq] if kpri[k]] or kanji[seq][:1]
    forms = [hira(ktext[k]) for k in ks if re.search('[一-龯々]', ktext[k]) and len(ktext[k]) <= 8 and ',' not in ktext[k]]
    out[r] += [f for f in forms[:3] if f not in out[r]]

body = ' '.join(','.join([r, *f]) for r, f in sorted(out.items()))
(here / 'jisho.js').write_text(
    '// 一般的な名詞の一覧。JMdict (Electronic Dictionary Research and Development Group) を加工したもの。\n'
    '// https://www.edrdg.org/edrdg/licence.html  このファイルは CC BY-SA 4.0 で利用できる。build_jisho.py で作成。\n'
    f'const JISHO=`{body}`;\n', encoding='utf-8')
print(len(out), '語', sum(map(len, out.values())), '漢字')
