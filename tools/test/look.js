// 町の すがた：あかりを ともすと 分かれる・だんかい・入れかわり・さがっても ちらつかない・しごと
const out = {}, run = (s) => { for (let t = 0; t < s; t += 1 / 15) w.update(1 / 15) }
run(8)
w.castleData[0] = { mats: 0, rooms: 12 }
w.calcVillage(); w.mountWalls(); run(2)
out.start = [w.townEra(), w.life.look.k, w.villageName()]
const rec = w.lifeRec(w.creatures.find((c) => c.team === 'friend'))
const light = (i, n) => { for (let j = 0; j < n; j++) { w.lightLamp(i, { ...rec, ev: [] }, true); w.life.queue = [] } }
const snap = () => [w.life.look.k, w.life.look.lv, w.villageName(), w.keepMesh.userData.look]
light(3, 2); run(4); out.farm1 = snap()
light(3, 2); run(4); out.farm2 = snap()
light(3, 3); run(4); out.farm3 = snap()
out.bonus = [0, 1, 2, 3, 4].map((k) => w.lookBonus(k))
// べつの だいへ：すぐには かわらず、つづくと かわる
light(0, 6); run(20); out.wait = snap()
run(70); out.war = snap()
// 5 つ ぜんぶ 形が できる（れい外が 出ない・数が ふつう）
const n = (o) => { let k = 0; o?.traverse((m) => { if (m.isMesh) k++ }); return k }
out.all = [0, 1, 2, 3, 4].map((k) => { w.life.look = { k, lv: 3 }; w.mountWalls(); w.decorT = 0; w.updateDecor(1); return [n(w.keepMesh), n(w.decor)] })
w.life.look = { k: 3, lv: 2 }; w.life.heat = [0, 0, 0, 9, 0]
w.save()
return out
