// 読みなおし と こわれた セーブ
const d = JSON.parse(localStorage.getItem('pulsar-save-v1')), out = { rooms: w.outposts.map((o) => o.tile + ':' + o.owner + ':' + o.rooms), links: w.links(), len: w.roadLen, foe: w.stage.foeStart }
w.saveLocked = true
out.bad = [{ castles: { 7: 1e9, x: 3, 3: 'a' }, roads: { 7: -5, 99: 4, 3: null, __proto__: 1 } }, { castles: 5, roads: [] }].map((v) => {
  localStorage.setItem('pulsar-save-v1', JSON.stringify({ ...d, ...v }))
  const ok = w.load(); for (let i = 0; i < 40; i++) w.update(1 / 15)
  return [ok, w.outposts.map((o) => o.rooms).join(), w.roadLen]
})
return out
