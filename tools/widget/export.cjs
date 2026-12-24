// ウィジェットの 絵の 元を 箱庭の ドット絵から 書き出す。usage: node tools/widget/export.cjs <dist> <out-dir>
// つぎに `python3 tools/widget/build.py <out-dir>` で ウィジェットの 絵・背景・動く フォントに する
const { chromium } = require('playwright')
const http = require('http'), fs = require('fs'), path = require('path')
const [dir, out] = process.argv.slice(2)
/** 系統ごとの 6〜7 種（赤ちゃん → こども 2 → おとな 2 → 主）。Swift の `VPetFamily` と 同じ */
const IDS = `nejiru boruta kacha tankuru kurokko metarion ryuuko honora kazeru bakuryu raigaru tenryuu
mimiko tsumeru yoruna torahime tsukineko nekomata wanko kibaru fuwan garufu mamoru rouga
piyo habataki utaru hayate hoshiro hikaritori shizuku awako kaimaru hireru fuwari shioryu hoshikujira
gabuko oniko nurari ogaran bakeran yamatan`.split(/\s+/)
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' }
const srv = http.createServer((q, r) => { let f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dir, 'index.html'); r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)) }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await b.newPage()
  await p.goto(`http://localhost:${srv.address().port}/`)
  await p.waitForFunction(() => window.__pulsar, null, { timeout: 150000 })
  fs.mkdirSync(out, { recursive: true })
  for (const id of IDS) {
    const url = await p.evaluate((id) => window.__pulsar.sheetOf(id).toDataURL('image/png'), id)
    fs.writeFileSync(path.join(out, `${id}.png`), Buffer.from(url.split(',')[1], 'base64'))
  }
  console.log('saved', IDS.length)
  await b.close(); srv.close()
})
