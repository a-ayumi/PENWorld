// いのちの あかり：なかまが 天に のぼる → ひかり → ランタン → だい → つぎの 子。ぜんぶ ボタン（hero.interact）と 画面で
const out = {}, h = w.hero, L = () => w.life
const run = (s) => { for (let t = 0; t < s; t += 1 / 15) w.update(1 / 15) }
const go = (p) => { const q = w.nav.nearestStand(p.x, p.z, false) ?? p; h.placeNear(q.x, q.z, w.stage.heightAt(q.x, q.z)); h.actionT = 0 }
const click = (t) => { const b = [...document.querySelectorAll('#life-panel button')].find((x) => x.textContent.includes(t)); if (!b) throw new Error('ボタンが 無い: ' + t); b.click() }
h.userMoved = true
w.breedCd = 1e9
run(32)
out.first = L().wait.map((l) => l.rec.name)
// だい 5 つ：旅人の いる 所から ぜんぶ 歩いて いける・建物と かさならない
const st = w.stage.start
out.lamps = L().lamps.map((l) => { const p = w.nav.findPath(st.x, st.z + 9, l.x, l.z, false); const e = p && p.length ? p[p.length - 1] : null; return !!e && Math.hypot(e.x - l.x, e.z - l.z) < 1.6 })
// ひとり おくる
const c = w.creatures.find((o) => o.team === 'friend')
c.grow = 0
w.lifeCount(c, 'wins', 5)
const nick = c.nick
w.retireFriend(c)
run(7)
const li = L().wait.findIndex((l) => l.rec.name === nick)
out.left = li >= 0
go(L().wait[li])
out.label1 = h.target(w).label
h.interact(w)
out.story = [...document.querySelectorAll('#life-panel .lf-life li span')].map((x) => x.textContent)
click('ランタンに うつす')
out.carry = L().carry?.name === nick
click('かべぎわの だい')
out.line = w.lifeLine()
go(L().lamps[1])
out.label2 = h.target(w).label
h.interact(w)
click('ともす')
out.lit = L().lamps[1].recs.map((r) => r.name).join() === nick && !L().carry
// つぎの 子
for (const o of w.creatures) if (o.team === 'friend') { o.grow = 0; if (o.sp.tier < 2) w.evolve(o, 'pikori') }
let baby = null
for (let i = 0; i < 60 && !baby; i++) { run(2); baby = w.creatures.find((o) => o.bio?.by === nick) }
out.baby = baby && [baby.team, baby.bias, baby.calling, baby.bio.ev[0][1]]
out.queue = L().queue.length
// ほうっておいた ひかりは 自分で だいへ
for (const l of L().wait) l.t = 599.5
run(3)
out.self = [L().wait.length, L().lamps.reduce((n, l) => n + l.recs.length, 0)]
// ペットの 世代交代
w.stats.petAge = 1e9
for (let i = 0; i < 40 && w.stats.gen < 2; i++) run(1)
run(7)
out.pet = L().wait.filter((l) => l.rec.pet).map((l) => l.rec.name.startsWith('せんだい'))
w.save()
return out
