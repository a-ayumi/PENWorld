// 町の 大工事（2/2）：読みなおしても のこる・動く 部品が ある
const o = []
for (const [k, parts] of [['skygarden', ['float']], ['bigclock', ['hour', 'minute', 'gear']], ['balloon', ['balloon']]]) {
  const b = w.structs.find((q) => q.kind === k)
  o.push(`${b && w.structDone(b) && b.mesh && parts.every((n) => b.mesh.getObjectByName(n)) ? 'ok' : 'NG'} ${k} のこっている`)
}
o.push(`${w.workSite() === null ? 'ok' : 'NG'} つくりかけは ない`)
return o
