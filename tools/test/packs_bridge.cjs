// せかいパックと アプリの やりとり。usage: node packs_bridge.cjs <dist> [out.png]（アプリの 役は にせもの）
// パックなしの ビルド = お店の ボタンが 出ない・ありの ビルド = 出る / 買う / 着せかえ / パックの 子の ひっこし
const { chromium } = require('playwright')
const http = require('http'), fs = require('fs'), path = require('path')
const [dir, out] = process.argv.slice(2)
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png' }
const srv = http.createServer((q, r) => { let f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dir, 'index.html'); r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)) }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  const errs = []
  p.on('pageerror', (e) => errs.push(e.message))
  await p.addInitScript(() => { localStorage.setItem('pulsar-hint', '1'); localStorage.setItem('pulsar-hint-in', '1'); window.__sent = []; window.webkit = { messageHandlers: { pulsarNative: { postMessage: (m) => window.__sent.push(m) } } } })
  await p.goto(`http://localhost:${srv.address().port}/`)
  await p.waitForFunction(() => window.__pulsar && window.__sent.some((m) => m.type === 'ready'), null, { timeout: 60000 })
  await p.keyboard.press('Enter')
  const see = () => p.evaluate(() => { const w = window.__pulsar.world; w.onLife({ kind: 'town' }); return { own: w.ownPacks, theme: w.theme, name: w.lookId(), btn: [...document.querySelectorAll('#life-panel .lf-btn')].map((x) => x.textContent).filter((t) => /パック|サーカス|もとに/.test(t)) } })
  const send = (v) => p.evaluate((x) => window.__pulsarPacks(x), v)
  for (const junk of [null, 5, '<b>', { own: { length: 9 }, shop: 'yes', wear: '__proto__' }, { own: [null, 'nazo'], wear: 'circus' }]) await send(junk)
  console.log('1 へんな 値', JSON.stringify(await see()))
  await send({ own: [], shop: true })
  console.log('2 まだ 買って いない', JSON.stringify(await see()))
  const shop = p.getByText('（せかいパック）')
  if (await shop.count()) {
    if (out) await p.screenshot({ path: out })
    await shop.click()
    console.log('  お店を よんだ', await p.evaluate(() => [window.__sent.some((m) => m.type === 'shop'), document.querySelector('#life-panel').hidden]))
  }
  await send({ own: ['circus'], shop: true, wear: 'circus' })
  console.log('3 買って 着せかえた', JSON.stringify(await see()))
  await p.evaluate(() => window.__pulsarMoves([{ id: '00000000-0000-4000-8000-000000000001', form: 'shirukutto' }]))
  await p.waitForTimeout(5000)
  console.log('4 ひっこし', await p.evaluate(() => window.__pulsar.world.creatures.filter((c) => c.mover).map((c) => [c.mover, c.sp.name, c.anim.material.map.image.width])))
  await send({ own: [], shop: true })
  console.log('5 返金', JSON.stringify(await see()))
  console.log(errs.length ? errs : 'no errors')
  await b.close()
  srv.close()
})
