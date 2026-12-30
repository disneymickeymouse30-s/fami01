# パグ丸の地底おさんぽ

パグが主人公のオリジナル洞窟アクション。鈴を3つ集めて犬小屋へ帰ります。全3面。

## ファミコン版 `nes/pugmaru.nes`

ファミコン用エミュレータで開いて遊びます（iNES形式、マッパー0、PRG 32KB / CHR 8KB、NTSC）。

| 操作 | ボタン |
| --- | --- |
| 歩く / ツタ | 十字キー |
| ジャンプ | A（キノコと湯けむりで大ジャンプ） |
| ワン!・ほる | B（足もとは ↓+B） |
| 板をすりぬける | ↓+A |
| ポーズ | START（ポーズ中 SELECT=ちょうちんへ戻る、B=当たり判定の表示） |

題画面は 上下=難しさ、左右=面、START=開始。

ビルド: `python3 nes/build.py`（cc65, Pillow, fonts-misaki が必要）
マップと絵は `nes/build.py`、動きは `nes/src/physics.c`、ハートと無敵時間は `nes/src/main.c` の `modehp` `modeinv`。
検査: `node nes/tests/rom.js`（jsnes, pngjs）、`nes/tests/bfs.c`（先頭に実行方法）。
文字は美咲フォント（(c) Num Kadoma、自由に利用・再配布可）。

## ブラウザ版 `index.html`

開くだけで遊べます。Z・Space=ジャンプ、X=ワン!・ほる、↓+Z=すりぬけ、Esc=ポーズ。検査は `node tests/check.js`。

## 買い物電卓 `calc/index.html`

スマホのブラウザ用。値札の金額を打って10%・8%・1%のキーを押すと、税込の合計に足されます。
打った行は、あとから選んで消したり直したりできます。
「きせかえ」でさきちの5つのデザインを着替えられます。かごの中身はそのままで、選んだデザインは次に開いたときも残ります。
キーを打つたびに、さきちが「バウ」と鳴きます。左上の歯車の設定で、10種類の声とON/OFFを選べます。
自分のURLに置くと、ホーム画面から全画面で開けて、圏外でも使えます。置き方と設計の理由は `calc/replica/recon.md`。

- 画面の文章を足したら: `node calc/tools/fonts.js`（書体の読みこみを作り直す）
- アイコンの絵を直したら: `node calc/icons/make.js`
- 声を直すとき: `python3 calc/tools/bau.py`（用意する物は、ファイルの先頭に書いてある）
- 声は HTS Voice "Mei"（MMDAgent Project Team、© 2009-2013 名古屋工業大学、[CC BY 3.0](https://creativecommons.org/licenses/by/3.0/deed.ja)）を加工した物。設定画面の表記は消さない
- 検査: `node calc/tests/check.js`、配置の比較: `node calc/tests/layouts.js`
