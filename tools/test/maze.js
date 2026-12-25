// まよいの みや：場所・まんなかまで 行ける・遠まわりの 倍率・まんなかで ごほうび・ジャンプ（高さ / 小川 / ひくい 壁）・速さ
// node tools/test/run2.cjs <dist> tools/test/maze.js tools/test/maze2.js
const h=w.hero, n=()=>w.nav, out=[]
w.update(1/30)
const {planMaze,mazeGate}=P.mazeTools
for(const m of w.mazes){
  const e=mazeGate(m,0,1.5)
  const t0=performance.now(), p=n().findPath(e.x,e.z,m.x+1.2,m.z,false,90000); let L=0,x=e.x,z=e.z; for(const c of p??[]){L+=Math.hypot(c.x-x,c.z-z);x=c.x;z=c.z}
  // 30 日 ぶん どの 日の 道でも まんなかへ 行けるか
  let bad=0,sum=0,short=99; const keep=w.stage.obstacles.length
  const base=w.obsCache.filter(o=>!w.mazes.some(q=>Math.hypot(o.x-q.x,o.z-q.z)<q.r+.6))
  for(let d=0;d<30;d++){const pl=planMaze(m,d*37+5);n().rebuild([...base,...pl.circles]);const q=n().findPath(e.x,e.z,m.x+1.2,m.z,false,90000);const end=q?.at(-1);if(!q||Math.hypot(end.x-m.x,end.z-m.z)>2){bad++;continue}let l=0,a=e.x,b=e.z;for(const c of q){l+=Math.hypot(c.x-a,c.z-b);a=c.x;b=c.z}sum+=l/m.r;short=Math.min(short,l/m.r)}
  n().rebuild(w.obsCache)
  out.push({tile:m.tile,x:m.x,z:m.z,r:m.r,ok:!!p,times:(L/m.r).toFixed(1),days:`bad ${bad} avg ${(sum/(30-bad)).toFixed(1)} min ${short.toFixed(1)}`,low:planMaze(m,1).pieces.filter(q=>q.kind==='low').length})
}
// 旅人を 道なりに 歩かせて ごほうび
const m=w.mazes[0], c0=w.coins; w.goMaze(m.tile); const path=n().findPath(h.x,h.z,m.x+1.2,m.z,false,90000); let t=0
for(const c of path){let g=0;while(Math.hypot(c.x-h.x,c.z-h.z)>.25&&g++<400){const a=w.moveAxes(),dx=c.x-h.x,dz=c.z-h.z,l=Math.hypot(dx,dz);h.setInput((dx*a.r.x+dz*a.r.z)/l*.6,(dx*a.f.x+dz*a.f.z)/l*.6);w.update(1/30);t+=1/30}}
h.setInput(0,0)
const reward={log:w.mazeLog,coins:w.coins-c0,sec:t.toFixed(0),suit:w.suit,line:w.mazeLine()}
// ジャンプの 高さ・ひくい 壁に のれる・ふつうの 壁は こえられない・水に おちたら もどる
const go=(x,z,k=1)=>{const a=w.moveAxes(),l=Math.hypot(x,z);h.setInput((x*a.r.x+z*a.r.z)/l*k,(x*a.f.x+z*a.f.z)/l*k)}
const y0=h.y; h.jump(w); let top=0; for(let i=0;i<40;i++){w.update(1/30);top=Math.max(top,h.y-y0)}
const N=n(); const test=(pick)=>{let win=0,all=0;for(const q of pick.slice(0,12)){for(const s of [1,-1]){const nx=q.d?s:0,nz=q.d?0:s,a=[q.x-nx*.75,q.z-nz*.75],b=[q.x+nx*.75,q.z+nz*.75];if(!N.standable(...a,false)||!N.standable(...b,false))continue;all++;h.placeNear(...a,w.stage.heightAt(...a));go(nx,nz,.7);w.update(1/30);h.jump(w);for(let i=0;i<22;i++){go(nx,nz,.7);w.update(1/30)}h.setInput(0,0);for(let i=0;i<20;i++)w.update(1/30);if((h.x-q.x)*nx+(h.z-q.z)*nz>.3)win++}}return win+'/'+all}
const pieces=w.mazes.flatMap(m=>planMaze(m,P.mazeTools.today()).pieces)
const lowOver=test(pieces.filter(q=>q.kind==='low')), highOver=test(pieces.filter(q=>q.kind==='wall'))
const wt=w.stage.obstacles.find(o=>o.water&&N.nearestStand(o.x,o.z,false)); const s=N.nearestStand(wt.x,wt.z,false); h.placeNear(s.x,s.z,w.stage.heightAt(s.x,s.z)); w.update(1/30); h.jump(w); for(let i=0;i<60;i++){if(i<14)go(wt.x-s.x,wt.z-s.z,.3);else h.setInput(0,0);w.update(1/30)}
const dry=N.standable(h.x,h.z,false)
const p0=w.stage.street.at(-4), p1=w.stage.street.at(8); h.placeNear(p0.x,p0.z,w.stage.heightAt(p0.x,p0.z)); const a=[h.x,h.z]; for(let i=0;i<30;i++){go(p1.x-p0.x,p1.z-p0.z);w.update(1/30)} h.setInput(0,0)
w.save()
return {out,reward,jump:top.toFixed(2),lowOver,highOver,dry,speed:Math.hypot(h.x-a[0],h.z-a[1]).toFixed(2),obs:w.obsCache.length,calls:[...w.mazeMesh.values()].map(o=>o.children.length)}
