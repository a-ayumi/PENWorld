// 読みなおし と こわれた セーブ
const d = JSON.parse(localStorage.getItem('pulsar-save-v1')), out = { keep: [w.life.look, w.life.heat] }
w.saveLocked = true
out.bad = [{ heat: ['x', 1e9, null], look: { k: 99, lv: -5 } }, { look: { k: '__proto__' } }, { heat: 3, look: 4 }].map((life) => {
  localStorage.setItem('pulsar-save-v1', JSON.stringify({ ...d, life }))
  const ok = w.load(); for (let i = 0; i < 60; i++) w.update(1 / 15)
  return [ok, w.life.look, w.life.heat]
})
return out
