// せかいパック：もって いない → 変わらない / もって いる → 町・城・てきが かわる / もどせる / つよさは 同じ
const run = (s) => { for (let t = 0; t < s; t += 1 / 10) w.update(1 / 10) }
const o = w.outposts.find((q) => q.tile === 3)
o.owner = 'ally'; o.rooms = 8; w.mountOutpost(o)
w.life.heat[3] = 9; w.tickLook?.(); run(3)
const foe = w.spawn('noiz', 'wild', 50, 50)
const see = () => ({ name: w.villageName(), id: w.lookId(), castle: w.castleSpec(3).name, art: w.variant(foe), keep: w.keepMesh?.userData.look, bonus: [0, 1, 2, 3, 4].map((k) => w.lookBonus(k)), stat: [foe.atk, foe.maxHp, foe.sp.speed], obs: w.castleObs.length })
const out = { before: see() }
w.setTheme({ town: 'circus', foe: 'circus', castles: { 3: 'circus' } })
run(2); out.notOwned = see()
w.setPacks(['circus', 'nazo', 5]); w.setTheme({ town: 'circus', foe: 'circus', castles: { 3: 'circus', 99: 'circus', 4: 'nazo' } })
run(3); out.owned = see(); out.theme = w.theme; out.own = w.ownPacks
const panel = document.querySelector('#life-panel'), labels = () => [...panel.querySelectorAll('.lf-btn')].map((b) => b.textContent).filter((t) => /サーカス|もと|パック/.test(t))
w.onLife({ kind: 'town' }); out.town = labels(); w.onLife({ kind: 'castle', tile: 3 }); out.castle = labels()
panel.querySelector('.lf-close').click()
w.setTheme({ town: '', foe: '', castles: {} }); run(3); out.back = see()
w.setTheme({ town: 'circus', foe: 'circus', castles: { 3: 'circus' } }); w.save()
return out
