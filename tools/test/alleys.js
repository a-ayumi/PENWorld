// 城壁の 内がわの 路地：町を 早送りで そだてて、歩けるのに 行けない 所（cut：路地の ない 時も 12 ほど ある）・建物どうしで 行けない 組（no: 0）・遠まわりの 倍率（inner）を 見る
// node tools/test/run2.cjs <dist> tools/test/alleys.js
{const t0=performance.now();let t=0;while(t<2100&&performance.now()-t0<40000){w.update(1/10);t+=.1}}
w.update(1/30);w.update(1/30); w.wallT=0;w.wallDirty=true; const t0=performance.now(); w.updateTownWall(1/30); const ms=performance.now()-t0; const calls=w.alleyMesh?.children.length; w.navKey='';w.obsKey='';w.obstacles()
const st=w.stage.start,n=w.nav,R=w.townWalls[0].at(-1).r,rows=[]
// 城壁の 内がわで 歩けるのに 行けない 升
const seen=new Set(),q=[]; const s0=n.nearestStand(w.stage.street.at(8).x,w.stage.street.at(8).z,false); const k0=n.cellOf(s0.x,s0.z).k; seen.add(k0);q.push(k0)
for(const k of q){const i=k%n.n;for(const d of [-1,1,-n.n,n.n]){const b=k+d;if(seen.has(b)||b<0||b>=n.n*n.n)continue;const c=n.center(b%n.n,Math.floor(b/n.n));if(!n.standable(c.x,c.z,false)||!n.step(k,b)||!n.step(b,k))continue;seen.add(b);q.push(b)}}
let cut=0,free=0
for(let z=-R-2;z<=R+2;z+=.5){let t='';for(let x=-R-2;x<=R+2;x+=.5){const X=st.x+x+.01,Z=st.z+z+.01,ok=n.standable(X,Z,false),r=seen.has(n.cellOf(X,Z).k);if(Math.hypot(x,z)<R-1&&ok){free++;if(!r)cut++}t+=ok?(r?(w.stage.street.sd(X,Z)<0?':':'.'):'!'):'#'}rows.push(t)}
// 建物どうしの 道のり / まっすぐの 長さ
const b=w.structs.filter(s=>Math.hypot(s.x-st.x,s.z-st.z)<R),rat=[],NS=o=>{const s=n.nearestStand(o.x,o.z,false);return[s.x,s.z]}; let no=0
for(let i=0;i<b.length;i++)for(let j=i+1;j<b.length;j++){const p=n.findPath(...NS(b[i]),...NS(b[j]),false,60000);if(!p){no++;continue}let L=0,x=b[i].x,z=b[i].z;for(const c of p){L+=Math.hypot(c.x-x,c.z-z);x=c.x;z=c.z}rat.push(L/Math.hypot(b[i].x-b[j].x,b[i].z-b[j].z))}
const kinds={};w.alleys.forEach(a=>kinds[a.kind]=(kinds[a.kind]||0)+1)
// 城壁の 内がわの 歩ける 所どうし
const inn=[];for(let i=0;i<400&&inn.length<24;i++){const a=i*2.4,r=7+(i*.37)%6,x=st.x+Math.cos(a)*r,z=st.z+Math.sin(a)*r;if(seen.has(n.cellOf(x,z).k)&&w.stage.street.sd(x,z)>1)inn.push([x,z])}
const r2=[];for(let i=0;i<inn.length;i++)for(let j=i+1;j<inn.length;j+=3){const p=n.findPath(...inn[i],...inn[j],false,60000);const d=Math.hypot(inn[i][0]-inn[j][0],inn[i][1]-inn[j][1]);if(!p||d<3)continue;let L=0,[x,z]=inn[i];for(const c of p){L+=Math.hypot(c.x-x,c.z-z);x=c.x;z=c.z}r2.push(L/d)}
const inner=(r2.reduce((a,c)=>a+c,0)/r2.length).toFixed(2)+' max '+Math.max(...r2).toFixed(2);
return {inner,ms,calls,kinds,free,cut,no,ratio:rat.length&&(rat.reduce((a,c)=>a+c,0)/rat.length).toFixed(2),max:Math.max(...rat).toFixed(2),era:w.townEra(),rows}
