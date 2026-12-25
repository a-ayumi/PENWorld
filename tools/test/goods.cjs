// コインで ふやす ウィジェットの たね・すみか（アプリの 役は にせもの）。usage: node goods.cjs <dist> [out.png]
const { chromium } = require('playwright')
const http = require('http'), fs = require('fs'), path = require('path')
const [dir, out] = process.argv.slice(2)
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png' }
const bad = []
const ok = (name, v) => { console.log(v ? '○' : '×', name); if (!v) bad.push(name) }
const srv = http.createServer((q, r) => { let f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dir, 'index.html'); r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)) }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  p.on('pageerror', (e) => bad.push(e.message))
  await p.addInitScript(() => { localStorage.setItem('pulsar-hint', '1'); localStorage.setItem('pulsar-hint-in', '1'); window.__sent = []; window.webkit = { messageHandlers: { pulsarNative: { postMessage: (m) => window.__sent.push(m) } } } })
  const open = async () => { await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.__pulsar && window.__sent.some((m) => m.type === 'ready'), null, { timeout: 60000 }) }
  const w = (fn, a) => p.evaluate(fn, a)
  const ready = () => w(() => window.__sent.find((m) => m.type === 'ready').goods)
  // A で まわれる 品の 番号
  const tab = () => w(() => { const q = window.__pulsar.world; q.shopOpen = true; q.shopCursor = 0; const seen = new Set(); for (let i = 0; i < 60; i++) { q.press('A'); seen.add(q.shopCursor) } return [...seen] })
  await open()
  ok('はじめは からっぽ', JSON.stringify(await ready()) === '[]')
  const before = await tab()
  for (const junk of [null, 5, '<b>', { length: 9 }, [null, 'nazo', '__proto__', { id: 'snow' }]]) await w((x) => window.__pulsarGoods(x), junk)
  ok('へんな 値は すてる', await w(() => window.__pulsar.world.goods.length === 0))
  const mine = (await tab()).filter((i) => !before.includes(i)).sort((a, b) => a - b)
  ok('アプリの 返事で 店に 4 つ ならぶ', mine.length === 4)
  // 星ふる おか・あめの まちかど・ゆき・さばく
  const pick = (n) => w((i) => { const q = window.__pulsar.world; q.shopOpen = true; q.shopCursor = i }, mine[n])
  await w(() => { window.__pulsar.world.coins = 1300 })
  await p.keyboard.press('Enter')
  await pick(2)
  await p.waitForTimeout(3000)
  if (out) await p.screenshot({ path: out })
  // のこりの コインは 押した その場で くらべる（町の 収入で ふえるため）
  const press = () => w(() => { const q = window.__pulsar.world; q.coins = 1300; q.press('B'); return [q.coins, q.goods.join(), window.__sent.filter((m) => m.type === 'goods').pop()?.goods.join()].join('/') })
  ok('買うと コインが へって アプリへ とどく', (await press()) === '100/snow/snow')
  ok('2 回は 買えない', (await press()) === '1300/snow/snow')
  await pick(3)
  ok('コインが たりないと 買えない', await w(() => { const q = window.__pulsar.world; q.coins = 1199; q.press('B'); return q.coins === 1199 && q.goods.length === 1 }))
  await open()
  ok('読みなおしても のこり、また 知らせる', (await ready()).join() === 'snow')
  await w(() => window.__pulsarGoods(['ameyado']))
  ok('アプリの ぶんを 足す（へらない）', await w(() => window.__pulsar.world.goods.join() === 'snow,ameyado'))
  await w(() => window.__pulsarMoves([{ id: '00000000-0000-4000-8000-000000000009', form: 'yukimanmo' }]))
  await p.waitForTimeout(4000)
  ok('コインの 子も ひっこせる', await w(() => window.__pulsar.world.creatures.some((c) => c.mover === 'yukimanmo' && c.anim.material.map.image.width > 0)))
  console.log(bad.length ? bad : 'no errors')
  await b.close(); srv.close(); process.exit(bad.length ? 1 : 0)
})
