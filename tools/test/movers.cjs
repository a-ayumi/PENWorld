// ウィジェットからの ひっこしの 確認。usage: node movers.cjs <dist> <out-dir>（アプリの 役は にせもの）
const { chromium } = require('playwright')
const http = require('http'), fs = require('fs'), path = require('path')
const [dir, out] = process.argv.slice(2)
const types = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png' }
const id = (n) => `00000000-0000-4000-8000-00000000000${n}`
const looks = ['marutaguma', 'hinohitsuji', 'yomineko', 'daikarakuri', 'fukuroo', 'toudaikujira']
const srv = http.createServer((q, r) => { let f = path.join(dir, decodeURIComponent(q.url.split('?')[0])); if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(dir, 'index.html'); r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(fs.readFileSync(f)) }).listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
  const p = await b.newPage({ viewport: { width: 390, height: 844 } })
  const errs = []
  p.on('pageerror', (e) => errs.push(e.message))
  await p.addInitScript(() => { window.__sent = []; window.webkit = { messageHandlers: { pulsarNative: { postMessage: (m) => window.__sent.push(m) } } } })
  const open = async () => { await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.__pulsar && window.__sent.some((m) => m.type === 'ready'), null, { timeout: 60000 }) }
  const ready = () => p.evaluate(() => window.__sent.find((m) => m.type === 'ready').arrived)
  const movers = () => p.evaluate(() => window.__pulsar.world.creatures.filter((c) => c.mover).map((c) => `${c.mover}/${c.sp.name}/${c.nick}/life${Math.round(c.life)}/${c.anim.sheet.cols}x${c.anim.material.map.image.src ? 'img' : c.anim.material.map.image.width}/sp:${c.sp.id}`))
  await open()
  console.log('1 はじめ', await ready())
  await p.evaluate((l) => window.__pulsarMoves(l), [null, 5, { id: '<b>', form: 'yougan' }, { id: id(9), form: '__proto__' }, { id: id(9), form: 'konomi' }, ...looks.map((form, i) => ({ id: id(i), form })), { id: id(0), form: looks[0] }])
  await p.waitForFunction(() => window.__pulsar.world.creatures.filter((c) => c.mover).length >= 6, null, { timeout: 60000 }).catch(() => {})
  await p.waitForTimeout(2500)
  console.log('2 きた', await movers())
  const dex = await p.evaluate(() => ['garufu', 'metarion', 'tsukineko', 'hoshikujira'].map((k) => window.__pulsar.world.dex[k] ?? 0))
  console.log('  ずかんに 元の種族が 入らない', dex)
  console.log('  カメラが きた 子の そば・ログの 色', await p.evaluate(() => { const w = window.__pulsar.world, k = w.creatures.filter((c) => c.mover), l = k[k.length - 1]; return [Math.hypot(w.freeLook.x - l.x, w.freeLook.z - l.z) < 6, w.msgKind(`${l.nick}が ウィジェットから ひっこしてきた！`), w.msgKind('てきが せめてきた！')] }))
  // しんかしない
  await p.evaluate(() => { const w = window.__pulsar.world; for (const c of w.creatures) if (c.mover) w.gainXp(c, 9999) })
  console.log('  けいけんちを あげても そのまま', (await movers()).map((s) => s.split('/')[1]).join(' '))
  // 絵：城の 前に ならべて 近くで
  await p.evaluate(() => { const P = window.__pulsar, w = P.world, st = w.stage.start; P.hideTips(); P.setMood('day'); w.creatures.filter((c) => c.mover).forEach((c, i) => { const q = w.freePos(0, st.x - 2.4 + (i % 3) * 2.4, st.z + 6 + Math.floor(i / 3) * 2, 0.5); c.x = q.x; c.z = q.z; w.setState(c, 'idle', 60) }); w.setAuto(false); w.setFollow(false); w.freeLook.set(st.x, 0, st.z + 6); w.camZoom = 0.8 })
  await p.keyboard.press('Enter')
  await p.waitForTimeout(3500)
  await p.screenshot({ path: `${out}/movers-town.png` })
  const sheet = await p.evaluate(() => { const c = window.__pulsar.world.creatures.find((c) => c.mover === 'yomineko'); return c.anim.material.map.image.toDataURL() })
  fs.writeFileSync(`${out}/movers-sheet.png`, Buffer.from(sheet.split(',')[1], 'base64'))
  // すぐ 読みなおす → 番号を 知らせる・もういちど わたしても ふえない
  await open()
  console.log('3 読みなおし：知らせた 数', (await ready()).length, await movers())
  const before = await p.evaluate(() => window.__pulsar.world.creatures.filter((c) => c.mover).length)
  await p.evaluate((l) => window.__pulsarMoves(l), looks.map((form, i) => ({ id: id(i), form })))
  await p.waitForTimeout(4000)
  console.log('4 おなじ 子を もういちど', before, '→', await p.evaluate(() => window.__pulsar.world.creatures.filter((c) => c.mover).length))
  // まんいん → あいたら くる
  const n = await p.evaluate(() => { const w = window.__pulsar.world; while (w.friendCount() < 12) w.spawn('wanko', 'friend', w.pet.x, w.pet.z); return w.friendCount() })
  await p.evaluate((i) => window.__pulsarMoves([{ id: i, form: 'yougan' }]), id(7))
  await p.waitForTimeout(3000)
  const full = await p.evaluate(() => window.__pulsar.world.moverIds.length)
  await p.evaluate(() => { const w = window.__pulsar.world; for (const c of w.creatures.filter((c) => c.team === 'friend' && !c.mover).slice(0, 3)) { w.remove(c); w.creatures.splice(w.creatures.indexOf(c), 1) } })
  await p.waitForTimeout(3000)
  console.log('5 まんいん', n, '番号', full, '→ あいた', await p.evaluate(() => window.__pulsar.world.moverIds.length))
  console.log(errs.join('\n') || 'no errors')
  await b.close(); srv.close()
})
