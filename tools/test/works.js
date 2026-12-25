// 町の 大工事（1/2）：注文の きまり・だんかい・完成の しらせ・こわれない・気球の ひとまわり
const o = [], logs = []
const log = w.onLog
w.onLog = (...a) => { logs.push(typeof a[0] === 'string' ? a[0] : JSON.stringify(a[0])); return log?.apply(w, a) }
const run = (s) => { for (let i = 0; i < s * 10; i++) w.update(0.1) }
const ok = (n, v) => o.push(`${v ? 'ok' : 'NG'} ${n}`)
const S = (k) => w.structs.find((b) => b.kind === k)
const SHOPS = {
  g: { id: 'work-garden', cat: 'work', name: 'g', price: 1500, desc: '', plan: 'skygarden' },
  c: { id: 'work-clock', cat: 'work', name: 'c', price: 2500, desc: '', plan: 'bigclock' },
  b: { id: 'work-balloon', cat: 'work', name: 'b', price: 4000, desc: '', plan: 'balloon' },
}
w.coins = 100
ok('はじめは たのめない', !w.shopCheck(SHOPS.g).ok)
run(480)
w.coins = 100
ok('コインが たりない', w.shopCheck(SHOPS.g).tone === 'coin')
w.coins = 9000
const c0 = w.townCenter()
for (const [q, k, n] of [['g', 'skygarden', 40], ['c', 'bigclock', 60], ['b', 'balloon', 80]]) {
  const before = w.coins
  ok(k + ' たのめる', w.shopCheck(SHOPS[q]).ok)
  w.buyItem(SHOPS[q])
  const b = S(k)
  ok(k + ' 場所と 値段', !!b && before - w.coins === SHOPS[q].price)
  if (!b) continue
  o.push(`${k} まんなかから ${Math.hypot(b.x - c0.x, b.z - c0.z).toFixed(1)}`)
  ok(k + ' ふたつめは だめ', !w.shopCheck(SHOPS[q]).ok && !w.shopCheck(SHOPS[q === 'g' ? 'c' : 'g']).ok)
  ok(k + ' ほかの 現場を ふさがない', w.openSite(null) !== b)
  const at = logs.length
  while (b.mats < n) w.addStructMaterial(b, w.pet)
  ok(k + ' 4 だんかいの しらせ', logs.slice(at).filter((t) => /だいこうじ/.test(t)).length >= 4)
  w.damageStruct(b, 9999)
  ok(k + ' こわれない', S(k) === b && b.hp === 300)
  ok(k + ' けせない', w.describe({ type: 'struct', ref: b, armed: false }).del === null)
  run(3)
}
let far = 0, high = 0, land = 0
for (let i = 0; i < 1600; i++) {
  w.update(0.1)
  const bl = S('balloon').mesh.getObjectByName('balloon')
  far = Math.max(far, Math.hypot(bl.position.x, bl.position.z))
  high = Math.max(high, bl.position.y)
  if (S('balloon').t < 0.2) land++
}
ok('ききゅうが とんで もどる', far > 3 && high > 3 && land > 0)
// かね：1 時間 すすめた ことに する
S('bigclock').mesh.userData.hour = 99
w.update(0.1)
ok('かねが なる', S('bigclock').mesh.userData.hour === new Date().getHours())
ok('バッジ', w.badgeInfo().badges.some((x) => x.name === 'だいこうじ' && x.got))
w.save()
return o
