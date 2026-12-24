// いけがきの めいろ：60 通りの 道（ぜんぶの 升・たね・まんなかに 行けるか）→ 旅人が ほんとうに 歩いて クリア → 道の つくりかえ → セーブ
// node tools/test/run2.cjs <dist> tools/test/maze.js  （bad: 0・got: 3 つ・out: true・reshuffle: true なら よい）
const m=w.stage.maze, out={}
const cells=(x,z)=>w.nav.cellOf(x,z)
// 200 通り：ぜんぶの 升へ 行けるか・長さ
let bad=0,goal=[],far=[],ends=[]
for(let s=1;s<=60;s++){ m.shuffle(s*37); const l=m.lengths(); if(l.cells!==49)bad++; goal.push(l.goal);far.push(l.far);ends.push(l.ends)
 w.navKey='';w.obsKey='';w.obstacles()
 if(s<=25){ for(const q of [m.goal,...m.seeds]){ const p=w.nav.findPath(m.gate.x,m.gate.z,q.x,q.z,false,80000); if(!p){bad++;continue} const e=p[p.length-1]; if(Math.hypot(e.x-q.x,e.z-q.z)>1.2)bad++ } 
  // かべを こえて いないか：直線の 見通しは 入口から まんなかまで 無い
  if(w.nav.lineClear(m.gate.x,m.gate.z,m.goal.x,m.goal.z,false))bad++ } }
const av=a=>[Math.min(...a),(a.reduce((x,y)=>x+y,0)/a.length).toFixed(1),Math.max(...a)]
out.bad=bad;out.goal=av(goal);out.far=av(far);out.ends=av(ends);out.obs=w.stage.obstacles.length
// 町から 歩いて 行ける
const st=w.stage.start; const tp=w.nav.findPath(st.x,st.z+8,m.gate.x,m.gate.z,false,60000); out.town=tp&&tp.reduce((a,p,i)=>a+(i?Math.hypot(p.x-tp[i-1].x,p.z-tp[i-1].z):0),0)
out.townDefault=!!w.nav.findPath(st.x,st.z+8,m.gate.x,m.gate.z,false)
// 旅人が ほんとうに 歩いて クリア
const h=w.hero; let msgs=[]; const ol=w.say; w.say=(t)=>{msgs.push(t);ol.call(w,t)}
h.placeNear(m.gate.x,m.gate.z,w.stage.heightAt(m.gate.x,m.gate.z)); w.setView('walk')
const go=(q,near)=>{ const p=w.nav.findPath(h.x,h.z,q.x,q.z,false,80000)||[]; let n=0; for(const c of p){ let k=0; while(Math.hypot(c.x-h.x,c.z-h.z)>0.22&&k++<400){ const a=w.moveAxes(); const dx=c.x-h.x,dz=c.z-h.z,L=Math.hypot(dx,dz); h.setInput((dx*a.r.x+dz*a.r.z)/L,(dx*a.f.x+dz*a.f.z)/L); w.update(1/30); n++; if(near&&Math.hypot(q.x-h.x,q.z-h.z)<near)break } } h.setInput(0,0); w.update(1/30); return n/30 }
const eggs0=w.eggs.length; let sec=0
for(const q of [...m.seeds]) sec+=go(q,0.5)
out.got=w.maze.got.slice(); sec+=go({x:m.goal.x-0.0,z:m.goal.z},1.3); out.label=h.target(w).label; w.hero.interact(w); out.sec=sec; out.run={...w.maze}; out.eggs=[eggs0,w.eggs.length,w.eggs.at(-1)?.kind]
for(let i=0;i<60;i++)w.update(1/30); out.label2=h.target(w).label; h.interact(w); out.out=!m.inside(h.x,h.z); out.msgs=msgs.filter(t=>/めいろ|たね|はこ/.test(t))
const sd=w.mazeSeed; w.maze.rest=0.5; h.placeNear(m.gate.x-8,m.gate.z,1); for(let i=0;i<60;i++)w.update(1/30); out.reshuffle=[sd!==w.mazeSeed,{...w.maze}]
w.maze.got=[1]; w.maze.t=12; out.seed=w.mazeSeed; w.save(); return out
