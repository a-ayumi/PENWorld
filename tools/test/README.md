# 確認用スクリプト（Playwright）

まず確認用のビルドを作る（Service Worker なし）：

```bash
VITE_NO_SW=1 npx vite build --outDir /tmp/pulsar-dist
```

| スクリプト | 使い方 | 見ること |
|---|---|---|
| `smoke.cjs` | `node tools/test/smoke.cjs /tmp/pulsar-dist 120 2` | 7 ステージ × 早送り（2 = かいたく 2 段階）・敵軍。エラーが出ないこと |
| `run2.cjs` | `node tools/test/run2.cjs /tmp/pulsar-dist a.js b.js` | `a.js` を実行 → セーブ → リロード → `b.js`。`a.js` の中では `P`（`__pulsar`）と `w`（World）が使える（描画は止めてある） |
| `movers.cjs` | `node tools/test/movers.cjs /tmp/pulsar-dist out/` | iOS の ウィジェットからの ひっこし（アプリ役は にせもの）：来る・セーブ・2 回 来ない・満員・こわれた 値 |
| `reach.js` | `node tools/test/run2.cjs /tmp/pulsar-dist tools/test/reach.js` | ステージごとに 歩いて行ける割合・**平らなのに行けない升目 `flatCut`（0 にする）**・たからばこに行けるか |
| `sprites.cjs` | `node tools/test/sprites.cjs /tmp/pulsar-dist out.png` | 全種族のドット絵（1 コマ目）の一覧。キャラの絵を直した時の見比べに |
| `shapes.cjs` | `node tools/test/shapes.cjs /tmp/pulsar-dist out/ wide 390x844` | 本体の かたち 5 つの 絵と、つまみ・キーが 押せるか |
| `camera.cjs` | `node tools/test/camera.cjs /tmp/pulsar-dist out/` | 画面の中の カメラ：ひねる・かたむける・つまむ・歩きながら まわす・もどす を 指の 動きで |
| `alleys.js` | `node tools/test/run2.cjs /tmp/pulsar-dist tools/test/alleys.js` | 城壁の 内がわの 路地：行けない 所が ないか・どれだけ 遠まわりか・上から 見た 図 |
| `lights.js` + `lights2.js` | `node tools/test/run2.cjs /tmp/pulsar-dist tools/test/lights.js tools/test/lights2.js` | いのちの あかり：ひかり → ランタン → だい → つぎの 子、読みなおし、こわれた セーブ |
| `roads.js` + `roads2.js` | `node tools/test/run2.cjs /tmp/pulsar-dist tools/test/roads.js tools/test/roads2.js` | ほかの 地方の 城と 街道：道すじ・育つ・つながる・旅・ひとっとび・読みなおし・こわれた セーブ |
| `works.js` + `works2.js` | `node tools/test/run2.cjs /tmp/pulsar-dist tools/test/works.js tools/test/works2.js` | 町の 大工事：注文の きまり・だんかい・こわれない・ききゅう・かね・読みなおし |
| `site_reach.js` | `node tools/test/run2.cjs /tmp/pulsar-dist tools/test/site_reach.js tools/test/works2.js` | 正面が ふさがった 現場でも つめる・行けない 現場は うつる（2 つめの 引数は 何でも よい） |
| `packs.js` + `packs2.js` | `node tools/test/run2.cjs /tmp/pulsar-dist tools/test/packs.js tools/test/packs2.js` | せかいパックの 着せかえ：えらぶ・もどす・持って いない 時・読みなおし（`PACKS_DIR` なしの ビルドでは「何も 変わらない」事を 見る） |
| `packs_fit.js` | `node tools/test/run2.cjs /tmp/pulsar-dist tools/test/packs_fit.js` | お店の「ためす」：3 分で もどる・セーブに 入らない・つよさは 同じ・買うと そのまま 着る（パック 入りの ビルドで） |
| `packs_bridge.cjs` | `node tools/test/packs_bridge.cjs /tmp/pulsar-dist [out.png]` | アプリと せかいパックの やりとり：へんな 値・お店の ボタン・着せかえ・パックの 子の ひっこし・返金 |
| `goods.cjs` | `node tools/test/goods.cjs /tmp/pulsar-dist [out.png]` | コインで ふやす ウィジェットの たね・すみか：店に ならぶ → 買う → アプリへ とどく → 読みなおし → ひっこし（アプリの 役は にせもの） |
| `look.js` + `look2.js` | `node tools/test/run2.cjs /tmp/pulsar-dist tools/test/look.js tools/test/look2.js` | 町の すがた：分かれる・だんかい・入れかわり・読みなおし・こわれた セーブ |
| `alleys_heal.js` | `node tools/test/run2.cjs /tmp/pulsar-dist tools/test/alleys_heal.js` | 城壁が くずれた 時に 道を きめて、なおった 時に とじこめないか（`res` が ぜんぶ 0） |
| `capture.cjs` | `node tools/test/capture.cjs /tmp/pulsar-dist ./out 名前 "?look=ps1" 1 0 20 sun` | 乱数を固定した同じ村を作り、液晶の絵（960×960）を PNG に。引数は ズーム・夜(0/1)・早送り秒・天気・ステージ番号・撮る直前に走らせる JS（`P` と `w` が使える。えんしゅつを 起こして撮る時に）|

- 描画は SwiftShader（遅い）。早送りは `w.render` / `w.drawHud` を空にすると速い。
- Chromium は `--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader` で起動している。

- `QUERY="?world=1" node tools/test/run2.cjs <dist> a.js` — URL に つける 文字を かえて 走らせる（ひとつづきの世界の 見本 など）
- `maze.js` + `maze2.js`（`run2.cjs` で）— まよいの みや：30 日ぶんの どの 道でも まんなかへ 行ける・遠まわりの 倍率・ごほうび・ジャンプで こえられる 壁 / こえられない 壁・走る 速さ・セーブ
- `suits.js`（パック 入りの ビルドだけ）— 旅人の ふく：もって いない 時は きられない・ためす（きがえて もどる・セーブしない）・買うと きる・返金で もとに もどる
