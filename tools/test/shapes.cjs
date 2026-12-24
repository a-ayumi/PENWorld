// 本体の かたちを ぜんぶ 撮る。usage: node shapes.cjs <dist> <out-dir> [ひろめ なら wide] [幅x高さ]
const { chromium } = require('playwright')
const http = require('http'), fs = require('fs'), path = require('path')
const [dir, out, size, vp] = process.argv.slice(2)
const [width, height] = (vp || '390x844').split('x').map(Number)
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png', '.svg': 'image/svg+xml' }
const srv = http.createServer((q, r) => { let f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dir, 'index.html'); r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)) }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await b.newPage({ viewport: { width, height } })
  p.on('pageerror', (e) => console.log('pageerror', e.message))
  // 前の 版で「おはな」を えらんでいた 人の つもり（びん に なる はず）
  await p.addInitScript((s) => { try { localStorage.setItem('pulsar-hint', '1'); localStorage.setItem('pulsar-shape', 'flower'); if (s) localStorage.setItem('pulsar-size', s) } catch {} }, size === '-' ? '' : size)
  await p.goto(`http://localhost:${srv.address().port}/?single=1&mood=day`)
  await p.waitForFunction(() => window.__pulsar, null, { timeout: 60000 })
  console.log('前の「おはな」→', await p.evaluate(() => document.querySelector('#shape-list [aria-pressed=true]')?.textContent))
  await p.evaluate(() => { window.__pulsar.world.update = () => {}; document.getElementById('splash')?.remove() })
  const skins = { lantern: 'teal', home: 'sakura', jar: 'soda', radio: 'midnight', scope: 'camo' }
  for (const k of Object.keys(skins)) {
    await p.evaluate(([k, s]) => { window.__pulsar.setShape(k); document.querySelector(`#skin-list [data-id=${s}]`).click() }, [k, skins[k]])
    await p.waitForTimeout(1500)
    await p.screenshot({ path: `${out}/${k}.png` })
  }
  // つまみ・キーを 押せる（箱庭に とどく）
  const keys = await p.evaluate(() => { const w = window.__pulsar.world, got = []; const f = w.press; w.press = (k) => got.push(k); window.__got = got; return typeof f })
  const y = await p.evaluate(() => window.__pulsar.keySpots())
  for (const s of y) await p.mouse.click(s.x, s.y)
  console.log('押した キー', keys, await p.evaluate(() => window.__got.join('')))
  await b.close(); srv.close()
})
