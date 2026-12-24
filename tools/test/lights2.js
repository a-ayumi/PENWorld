// lights.js の セーブを 読みなおした あと + こわれた セーブ
const d = JSON.parse(localStorage.getItem('pulsar-save-v1'))
const out = { recs: w.life.lamps.map((l) => l.recs.length), wait: w.life.wait.length, bios: w.creatures.filter((c) => w.ally(c)).every((c) => c.bio?.ev.length > 0), calling: w.creatures.filter((c) => c.calling).length }
w.saveLocked = true
const bad = { wait: [{ rec: { sp: '__proto__', name: '<b>' }, x: 1e9 }, null, 3], carry: { sp: 'mebu', name: '<img src=x onerror=1>', ev: [[NaN, 'x'.repeat(999)], 'a'], age: 'z' }, goal: 99, lamps: [{}, {}, {}, {}, { x: 'a', recs: [7] }], queue: [{ sp: 'nope' }, { sp: 'mebu', lamp: 55, bias: 'x', role: 'king' }] }
for (const life of [bad, null, 5, { lamps: 'x' }]) {
  localStorage.setItem('pulsar-save-v1', JSON.stringify({ ...d, life }))
  const ok = w.load()
  for (let i = 0; i < 120; i++) w.update(1 / 15)
  ;(out.bad ??= []).push([ok, w.life.carry?.name ?? null, w.life.goal, w.life.lamps.length])
}
return out
