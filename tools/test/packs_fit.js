// お店の「ためす」：3 分だけ 着せる・セーブしない・つよさは 同じ・おわりの 案内・ためして いる 間に 買う（パック 入りの ビルドだけ）
if (!document.getElementById('fit-bar')) return 'fit-bar が 無い'
const run=(s)=>{for(let t=0;t<s;t+=.05){w.update(.05*.45);w.tickFit(.05)}}
const o=w.outposts.find(q=>q.tile===3);o.owner='ally';o.rooms=8;w.mountOutpost(o)
for(let i=0;i<4500;i++)w.update(.1)
const foe=w.spawn('noiz','wild',50,50)
const see=()=>({fit:w.fit&&Math.ceil(w.fit.t),id:w.lookId(),keep:w.keepMesh?.userData.look,castle:w.castleSpec(3).name,art:w.variant(foe),stat:[foe.atk,foe.maxHp],theme:JSON.stringify(w.theme),old:w.structs.filter(b=>b.stage===w.stageIndex&&w.structDone(b)&&b.mesh?.children[0]?.children[0]?.userData.look!==undefined&&Math.floor(b.mesh.children[0].children[0].userData.look/1000)!==w.lookId()).length,n:w.structs.length})
const bar=()=>{const b=document.getElementById('fit-bar');return b.hidden?null:b.textContent}
const wait=(ms)=>new Promise(r=>setTimeout(r,ms))
const out={before:see()}
w.setPacks([]);w.onShop=()=>{window.__shop=1}
for(const j of [null,'nazo','__proto__',{}])w.tryPack(j);out.junk=w.fit
w.tryPack('circus');run(1);out.s1=see();run(10);out.s11=see();run(10);out.s21=see();run(8);out.s29=see()
await wait(400);out.bar=bar();w.save();out.saved=JSON.parse(localStorage.getItem('pulsar-save-v1')).theme
run(155);out.end=see();await wait(400);out.bar2=bar();run(25);out.back=see()
document.querySelector('#fit-bar button').click();out.shop=[window.__shop,bar()]
w.tryPack('circus');await wait(300);w.setPacks(['circus']);run(1);out.bought=see();await wait(400);out.bar3=bar()
w.tryPack('circus');out.own=w.fit
return out
