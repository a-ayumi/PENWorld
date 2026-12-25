// ほかの 地方の 城と 街道：場所・道すじ・育つ・つながる・旅・とられる・ひとっとび
const out = {}, st = w.stage, R = st.roads
const run = (s) => { for (let t = 0; t < s; t += 1 / 10) w.update(1 / 10) }
run(4)
// 道は 7 本・歩ける・城壁や 水を 通らない
out.sites = R.sites.length
out.blocked = R.sites.filter((s) => s.road).map((s) => { let n = 0; for (let i = 1; i < s.road.pts.length; i++) if (!w.nav.lineClear(s.road.pts[i - 1].x, s.road.pts[i - 1].z, s.road.pts[i].x, s.road.pts[i].z, false)) n++; return n })
out.posts = w.outposts.map((o) => o.tile + ':' + o.rooms)
// 2 つ とる：さく → 城 → 完成
const own = (k) => { const o = w.outposts.find((q) => q.tile === k); o.owner = 'ally'; w.mountOutpost(o); return o }
const a = own(7), b = own(3)
for (let i = 0; i < 90; i++) w.updateCastles()
out.first = [a.rooms, b.rooms, w.linked(7), w.links()]
const t0 = performance.now()
for (let i = 0; i < 700; i++) w.updateCastles()
out.msPer = +((performance.now() - t0) / 700).toFixed(2)
out.done = [a.rooms, b.rooms, w.links(), w.castleList().map((c) => c.tile + ':' + c.lv + ':' + c.road.toFixed(2))]
w.obstacles()
out.solid = [w.nav.standable(a.x, a.z, false), !!w.nav.findPath(st.start.x, st.start.z + 9, a.x + Math.sin(a.rot) * 4.5, a.z + Math.cos(a.rot) * 4.5, false, 60000)]
// 旅：つながった 城まで 行って 帰る
const c = w.creatures.find((q) => q.team === 'friend' && q.sp.tier >= 2) ?? w.creatures.find((q) => q.team === 'friend')
c.grow = 0
const says = []; const say = w.say.bind(w); w.say = (s) => { says.push(s); say(s) }
Object.assign(c, { hunger: 100, energy: 100, hp: c.maxHp, x: st.start.x, z: st.start.z + 9 })
for (const o of w.creatures) if (o !== c && o.team !== 'pet') o.trip = null
if (c.sp.tier < 2) c.sp = { ...c.sp, tier: 2 }
for (let i = 0; i < 40 && !c.trip; i++) { w.tripT = 0; w.tripThink(c) }
out.trip = c.trip ? [c.trip.tile, c.trip.pts.length] : null
const tile = c.trip?.tile, op = w.outposts.find((o) => o.tile === tile)
let min = 99, t = 0
for (; t < 260 && c.trip; t += 0.1) { w.update(1 / 10); if (op) min = Math.min(min, Math.hypot(c.x - op.x, c.z - op.z)) }
out.tripEnd = [+min.toFixed(1), Math.round(t), Math.round(c.hunger), says.filter((s) => /たび/.test(s))]
// ひとっとび
w.goCastle(3); out.go = +Math.hypot(w.hero.x - b.x, w.hero.z - b.z).toFixed(1); w.hero.update(0.05, w); out.target = w.hero.target(w).label
w.goCastle(5); out.noGo = +Math.hypot(w.hero.x - b.x, w.hero.z - b.z).toFixed(1); w.goCastle(-1); out.back = +Math.hypot(w.hero.x - st.start.x, w.hero.z - st.start.z).toFixed(1)
// 新しい 敵の 町は 育てた 城を こわさない
const n = w.outposts.length; w.stage.foeStart = undefined; w.newFoe(); out.newFoe = [w.outposts.length === n, w.foeBase, Math.min(...w.outposts.map((o) => +Math.hypot(o.x - (w.foeBase?.x ?? 999), o.z - (w.foeBase?.z ?? 999)).toFixed(1)))]
w.stage.foeStart && (w.foeRooms[0] = 3)
w.save()
return out
