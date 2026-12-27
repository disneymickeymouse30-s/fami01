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
