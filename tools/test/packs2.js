// 読みなおし：えらんだ 物は のこる・もって いると 知らされるまでは もとの 見た目・こわれた セーブ
const out = { theme: w.theme, own: w.ownPacks, idle: w.lookId() }
w.setPacks(['circus']); out.id = w.lookId(); w.setPacks(null); out.gone = w.lookId()
const d = JSON.parse(localStorage.getItem('pulsar-save-v1')); w.saveLocked = true
out.bad = [5, null, { town: { a: 1 }, foe: '<b>', castles: [1, 'circus'] }].map((theme) => { localStorage.setItem('pulsar-save-v1', JSON.stringify({ ...d, theme })); return [w.load(), w.theme] })
return out
