// 城の すぐ となりで 正面が ふさがった 現場でも、資材を つみに 行ける・行けない 現場は うつる
const o = [], run = (n) => { for (let i = 0; i < n; i++) w.update(0.1) }
run(3000)
const c = w.townCenter()
for (const b of [...w.structs]) if (!w.structDone(b)) { w.unmountStruct(b); w.structs.splice(w.structs.indexOf(b), 1) }
const b = w.planStruct('tower', c.x, c.z, true)
b.x = c.x + 3; b.z = c.z - 6; w.wallVer++; w.refreshStruct(b); run(5)
const s = w.siteSpot(b, w.pet)
o.push(`${s && w.nav.standable(s.x, s.z, false) ? 'ok' : 'NG'} 城の となりでも つむ 所が ある`)
let n = 0
while (!w.structDone(b) && n < 9000) { run(10); n += 10 }
o.push(`${w.structDone(b) ? 'ok' : 'NG'} できあがる（${Math.round(n / 600)} 分）`)
const f = w.planStruct('well', c.x, c.z, true) ?? b
const x = f.x, z = f.z
for (let i = 0; i < 3; i++) w.siteStuck(f)
o.push(`${f.x !== x || f.z !== z ? 'ok' : 'NG'} 3 回 だめなら うつる`)
return o
