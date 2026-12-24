// いまの 町の 城壁を 30 回 くずして 道を きめ → なおした 時に、路地が とじこめる 升が ないか（res が ぜんぶ 0 なら よい）。先に 町を 早送りで そだてる
// node tools/test/run2.cjs <dist> tools/test/alleys_heal.js
{const t0=performance.now();let t=0;while(t<2100&&performance.now()-t0<35000){w.update(1/10);t+=.1}}
w.update(1/30);w.wallT=0;w.update(1/30);const st=w.stage.start,n=w.nav,R=w.townWalls[0].at(-1).r; const count=()=>{const seen=new Set(),q=[];const p=w.stage.street.at(8),s0=n.nearestStand(p.x,p.z,false),k0=n.cellOf(s0.x,s0.z).k;seen.add(k0);q.push(k0);for(const k of q)for(const d of [-1,1,-n.n,n.n]){const b=k+d;if(seen.has(b)||b<0||b>=n.n*n.n)continue;const c=n.center(b%n.n,Math.floor(b/n.n));if(!n.standable(c.x,c.z,false)||!n.step(k,b)||!n.step(b,k))continue;seen.add(b);q.push(b)}const o=[];for(let z=-R;z<=R;z+=.5)for(let x=-R;x<=R;x+=.5)if(Math.hypot(x,z)<R-1){const X=st.x+x+.01,Z=st.z+z+.01;if(n.standable(X,Z,false)&&!seen.has(n.cellOf(X,Z).k))o.push([x,z])}return o}
const R0=w.townWalls[0].at(-1),res=[];
for(let k=0;k<30;k++){ // ひどく くずれた 時に 道を きめて → ぜんぶ なおす
 R0.built=w.wallSegs(R0,false).length;R0.segEra=Array(R0.built).fill(R0.era);R0.segDmg=Array.from({length:R0.built},()=>Math.random()<.3?2:0);
 for(const b of w.structs)if(b.kind!=='fountain'&&k){/* ならびも すこし かえる */ if(Math.random()<.3){b.x+=(Math.random()-.5);b.z+=(Math.random()-.5)}}
 w.alleyKey='';w.mountWalls();R0.segDmg.fill(0);w.mountWalls();const obs=[...w.stage.obstacles,...w.structs.map(b=>({x:b.x,z:b.z,r:0,water:false})),...w.wallObs];n.rebuild(obs);const a=count();n.rebuild(obs.filter(o=>!w.alleyObs.includes(o)));const b=count();res.push(a.filter(p=>!b.some(q=>q[0]===p[0]&&q[1]===p[1])).length)}
return {n:w.alleys.length,res:res.join(',')}