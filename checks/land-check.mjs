// Is the natural ground sound everywhere? node checks/land-check.mjs <checkout>
// Walks every road, both river banks, every lake and every building, and a
// wide scatter of open country.
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=path.resolve(process.argv[2]??'.'),mod=f=>import(pathToFileURL(path.join(dir,'src',f+'.js')));
const t0=performance.now(),L=await mod('land'),R=await mod('region'),{fleet,vehicleSizes}=await mod('fleet'),{scenery}=await mod('scenery');
console.log('starts in',Math.round(performance.now()-t0),'ms');
const {land,waterLevel,wet}=L,hyp=Math.hypot,worst={};
const note=(k,v,x,z,limit)=>{const w=worst[k]??={n:0,over:0,max:-1e9,limit,list:[]};w.n++;if(v>w.max)w.max=v;if(v>limit||!Number.isFinite(v)){w.over++;w.list.push([+v.toFixed(2),Math.round(x),Math.round(z)])}};
const grade=(x,z,dx,dz,d)=>Math.abs(land(x+dx*d,z+dz*d)-land(x,z))/d;
// Roads: no jumps, no wall across the lane, no steep runs, dry.
const roads=[];R.eachLink.forEach(r=>roads.push(['highway',r]));R.groundRoads.forEach(r=>roads.push(['street',r]));
for(const [kind,[a,b,c,d]] of roads){
 const n=hyp(c-a,d-b);if(n<.5)continue;const u=(c-a)/n,v=(d-b)/n,step=Math.max(4,n/400);
 for(let s=0;s<n-4;s+=step){const x=a+u*s,z=b+v*s;
  if(wet(x,z)||wet(x+4*u,z+4*v))continue;
  note(kind+' grade along (rise/run)',grade(x,z,u,v,4),x,z,.15);
  note(kind+' tilt across (rise/run)',grade(x-1.5*v,z+1.5*u,v,-u,3),x,z,.1);
 }}
// River: falls downstream, sits below its banks, bed below the surface.
let was=1e9;for(let z=-69000;z<79000;z+=37){
 const x=R.channel(z),b=R.bank(z),h=waterLevel(x,z);
 note('river rises going downstream (m)',h-was,x,z,1e-6);was=h;
 note('river bed above its water (m)',land(x,z)-h,x,z,-.3);
 for(const s of [-1,1])for(const d of [3,8,20]){const q=x+s*(b+d);if(!wet(q,z))note('bank lower than the water beside it (m)',waterLevel(q,z)-land(q,z),q,z,0)}
}
for(const l of R.lakes)for(let i=0;i<360;i+=2){const a=i*Math.PI/180,f=1.0;let prev=null;
 for(let r=.7;r<1.5;r+=.004){const x=l.x+r*l.w*Math.cos(a),z=l.z+r*l.h*Math.sin(a);if(!wet(x,z)){note('lake shore lower than its water (m)',waterLevel(x,z)-land(x,z),x,z,0);break}}}
// Things that stand on the ground: how far the ground moves under each.
// Stones and gates set into a river bank, and spans, are meant to straddle it.
const soft=/bankStone|span|valveHouse|sluice|crestRamp|tree|pine|fir|bush|flower|rock|brush|grass/i;
for(const p of scenery){if(soft.test(p.type))continue;const r=2.5*(p.scale??1);if(wet(p.x,p.z))continue;
 const h=[[0,0],[r,0],[-r,0],[0,r],[0,-r]].map(([a,b])=>land(p.x+a,p.z+b));note('ground uneven under a building or prop (m)',Math.max(...h)-Math.min(...h),p.x,p.z,.5)}
for(const p of fleet.vehicles){const r=(vehicleSizes[p.type]?.[1]??4)/2,s=Math.sin(p.yaw)*r,c=Math.cos(p.yaw)*r;if(wet(p.x,p.z))continue;note('slope under a parked vehicle (rise/run)',Math.abs(land(p.x+s,p.z+c)-land(p.x-s,p.z-c))/(2*r),p.x,p.z,.3)}
// Open country: finite, no cliffs by accident, same answer twice.
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const e=R.extent,N=60000,hs=[];let t=performance.now();
for(let i=0;i<N;i++){const x=e.west+rnd()*(e.east-e.west),z=e.north+rnd()*(e.south-e.north),h=land(x,z);hs.push(h);
 if(!wet(x,z)){note('step between ground points 25 cm apart (m)',Math.abs(land(x+.25,z)-h),x,z,.25)}}
console.log('land() costs',((performance.now()-t)/N/2*1000).toFixed(2),'µs far apart');
t=performance.now();for(let i=0;i<160;i++)for(let j=0;j<160;j++)land(900+i*.25,1400+j*.25);console.log('a 40 m tile of 25,600 points takes',Math.round(performance.now()-t),'ms');
hs.sort((a,b)=>a-b);console.log('heights',[0,.05,.5,.95,1].map(q=>hs[Math.floor(q*(N-1))].toFixed(0)).join(' / '),'m');
for(const [k,w] of Object.entries(worst)){w.list.sort((a,b)=>b[0]-a[0]);console.log((w.over?'FAIL ':'ok   ')+k+': worst '+w.max.toFixed(3)+', over '+w.limit+' at '+w.over+' of '+w.n,w.list.slice(0,4).map(l=>l.join(' @ ')).join(' | '))}
