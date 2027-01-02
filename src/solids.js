import {TRACK_YAW,createDigger} from './digger.js';
import {BOOM,STICK} from './digger-parts.js';
import {TILE} from './valley.js';
import {regionChunk} from './wilds.js';
import {buildings} from './region.js';
import {fleet,vehicleSizes} from './fleet.js';
import {actors,simulatedWild} from './driver.js';
import {fixtures} from './ridge-water.js';

// The one rule for everything with weight: two solid things never share the
// same space. Whatever moves or places a thing asks here first, whether or
// not it runs on a physics engine. Sizes come from the drawn models.
// A solid is a circle {x,z,r} or a turned box {x,z,yaw,w,d} in half sizes,
// standing from lo to hi. `of` names the thing it belongs to.
const {sin,cos,abs,min,max,hypot,floor,atan2}=Math;
export const PERSON=.4;
const HEAP={x:-25.6,front:13.9};
const at=(p,f,s=0)=>({x:p.x+f*sin(p.yaw)+s*cos(p.yaw),z:p.z+f*cos(p.yaw)-s*sin(p.yaw)});
const box=(of,p,w,d,lo,hi,f=0,s=0)=>({of,...at(p,f,s),yaw:p.yaw,w,d,lo,hi});
const ball=(of,x,z,r,lo,hi)=>({of,x,z,r,lo,hi});

// How far two footprints are into each other. Zero or less is clear.
export function depth(a,b){
 if(a.lo>=b.hi-.04||b.lo>=a.hi-.04)return 0;
 const dx=b.x-a.x,dz=b.z-a.z,far=(a.r??a.w+a.d)+(b.r??b.w+b.d);
 // Most things are nowhere near each other.
 if(dx>far||dx<-far||dz>far||dz<-far)return -1;
 if(a.r&&b.r)return a.r+b.r-Math.sqrt(dx*dx+dz*dz);
 if(a.r)return depth(b,a);
 if(b.r){
  const s=sin(a.yaw),c=cos(a.yaw),u=abs(dx*c-dz*s)-a.w,v=abs(dx*s+dz*c)-a.d;
  return b.r-(u>0&&v>0?hypot(u,v):max(u,v));
 }
 let least=Infinity;
 for(const q of [a,b])for(const [x,z] of [[sin(q.yaw),cos(q.yaw)],[cos(q.yaw),-sin(q.yaw)]]){
  const half=p=>p.d*abs(x*sin(p.yaw)+z*cos(p.yaw))+p.w*abs(x*cos(p.yaw)-z*sin(p.yaw));
  least=min(least,half(a)+half(b)-abs(dx*x+dz*z));
 }
 return least;
}
// The deepest overlap between two lists, or null when they are clear.
export function clash(mine,others,slack=0){
 let worst=null;
 for(const a of mine)for(const b of others){
  if(a.of===b.of)continue;
  const d=depth(a,b);if(d>slack&&d>(worst?.depth??0))worst={a,b,depth:d};
 }
 return worst;
}
// Every pair that shares space, for the checks.
export function overlaps(list,slack=.05){
 const found=[];
 for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
  const a=list[i],b=list[j];if(a.of===b.of||a.still&&b.still)continue;
  const d=depth(a,b);if(d>slack)found.push({a,b,depth:d});
 }
 return found;
}

export const person=(p,of=p)=>[{...ball(of,p.x,p.z,PERSON,p.lift||0,(p.lift||0)+1.75),who:true}];
// A crew that is not from here, with its truck, as `site` sees them.
export const guests=(list,{x,z},reach=100)=>list.filter(p=>Math.hypot(p.x-x,p.z-z)<reach&&!(p.type==='driver'&&p.lift>.3)).flatMap(p=>{
 const q={x:p.x-x,z:p.z-z,yaw:p.yaw};return (p.type==='crewPickup'?vehicle('pickup',q,'another crew'):person(q,p)).map(s=>({...s,guest:true}));
});
// How far a bulldozer can rise on fresh dirt while something hangs over it.
export const CLIMB=.9;
// Nobody stands under a boom or a loaded bucket, however high it is. Counting
// the arm as reaching the ground keeps people out from under it.
export const overhead=list=>list.map(s=>s.of==='excavator'&&s.r?{...s,lo:-9,over:true}:s);
export function vehicle(type,p,of=type){
 const [w,d]=vehicleSizes[type],y=p.lift||0;
 if(type==='bulldozer')return [box(of,p,1.78,.35,y,y+1.35,2.4),box(of,p,1.48,2.3,y,y+1.35,-.2),box(of,p,1.05,1.9,y,y+2.2,-.3),box(of,p,1.05,1,y,y+2.9,-1.2)];
 if(type!=='dumpTruck')return [box(of,p,w/2,d/2,y,y+3)];
 // Open at the top behind the cab, so a bucket can empty into it.
 return [box(of,p,1.35,3.8,y,y+2.1),box(of,p,1.35,1,y,y+3,2.8)];
}
export const heapOf=(p,r)=>r>0?[ball('heap',p.x,p.z,r,0,.66*r)]:[];
// A heap grows back from the truck's stop, never over it.
export const heapAt=kg=>{const r=kg>50?Math.cbrt(kg/(1300*.72)):0;return {x:HEAP.x,z:HEAP.front+r,r}};
// The excavator: tracks that stay put, a house that turns, and the arm.
export const tracks={of:'excavator',x:0,z:0,yaw:TRACK_YAW,w:1.56,d:2.05,lo:0,hi:1.1};
export function excavator(parts,site){
 const find=t=>parts.find(p=>p.type==='dig'+t),put=p=>({x:p.x-site.x,z:p.z-site.z,yaw:p.yaw,pitch:p.pitch,lift:p.lift});
 const list=[tracks,box('excavator',put(find('Cab')),1.48,2.02,1.06,3.4,-.22)];
 const arm=(name,from,to,r)=>{
  const p=put(find(name));
  for(let n=Math.ceil((to-from)/.55),i=0;i<=n;i++){
   const d=from+(to-from)*i/n,f=d*cos(p.pitch),y=p.lift-d*sin(p.pitch);
   list.push(ball('excavator',p.x+f*sin(p.yaw),p.z+f*cos(p.yaw),r,y-r,y+r));
  }
 };
 arm('Boom',1.8,BOOM,.3);arm('Stick',-.5,STICK-.3,.24);
 const b=put(find('Bucket')),y=b.lift-.4*cos(b.pitch);
 list.push({...ball('excavator',b.x-.4*sin(b.pitch)*sin(b.yaw),b.z-.4*sin(b.pitch)*cos(b.yaw),.6,y-.5,y+.5),tool:true});
 return list;
}

// What the map put there: parked vehicles, rocks, trunks and buildings.
export const standing={tree:[.48,9],pine:[.48,9],fir:[.48,9],rock:[1,1.2],granite:[1.9,2.5],ore:[2.4,2],peak:[8,9],mine:[9,6]};
const near=new Map();
// Cars somebody drove here and left. One still on the move looks out for itself.
export const left=(x,z,reach)=>actors.moved.size?[...actors.moved].filter(([car,p])=>car!==actors.rolling&&hypot(p.x-x,p.z-z)<reach):[];
// The same as solids about a place.
export const leftAt=(x,z,reach)=>left(x,z,reach).flatMap(([car,p])=>vehicle(car.type,{x:p.x-x,z:p.z-z,yaw:p.yaw},car).map(s=>({...s,still:true})));
// With `by`, only what could touch somebody standing there.
export function scenery(site,reach=62,by=null){
 const key=site.x+','+site.z+','+reach;let all=near.get(key);
 if(!all){
  all=[];
  for(const p of fleet.vehicles)if(hypot(p.x-site.x,p.z-site.z)<reach&&!site.hidden?.has(p))
   all.push(...vehicle(p.type,{x:p.x-site.x,z:p.z-site.z,yaw:p.yaw},p).map(s=>({...s,still:true})));
  const add=(p,wild)=>{
   const size=standing[p.type];if(!size||hypot(p.x-site.x,p.z-site.z)>reach+10)return;
   all.push({...ball(p,p.x-site.x,p.z-site.z,size[0]*p.scale,0,size[1]*p.scale),still:true,wild});
  };
  for(const p of buildings)add(p);
  for(let i=floor((site.x-reach)/TILE);i<=floor((site.x+reach)/TILE);i++)for(let j=floor((site.z-reach)/TILE);j<=floor((site.z+reach)/TILE);j++)
   for(const p of regionChunk(i,j))add(p,true);
  near.set(key,all);
 }
 const here=by?s=>hypot(s.x-by.x,s.z-by.z)<(s.r??5)+1:()=>true;
 const cars=leftAt(site.x,site.z,reach);
 return [...cars,...all.filter(s=>here(s)&&(!s.wild||!simulatedWild(s.of,site))),...site.water&&!site.open?by?fixtures.filter(here):fixtures:[]];
}

// Could the excavator put its bucket down here with the arm clear of these?
// Takes the whole strip of ground under the arm, with the room it always
// leaves, so it holds for every height the arm works at.
export function armClear(p,solids){
 const r=hypot(p.x,p.z)+1.65,yaw=atan2(p.x,p.z),lane={of:'arm',x:r/2*sin(yaw),z:r/2*cos(yaw),yaw,w:.65,d:r/2,lo:-9,hi:9};
 return !solids.some(s=>depth(lane,s.r?{...s,r:s.r+.4}:{...s,w:s.w+.4,d:s.d+.4})>0);
}

const rig=createDigger(0,0);
// The excavator with its arm in a given position.
export function armAt(arm){rig.pose({...arm,kg:0});return excavator(rig.parts,{x:0,z:0})}

// The nearest place to `want` where a thing fits. `shape` gives its solids
// at a pose, and turning is the last resort.
export function freeSpot(shape,want,others,{far=14,step=.5,ok=()=>true}={}){
 for(let r=0;r<=far;r+=step)for(let i=0,n=r?Math.ceil(6*r/step):1;i<n;i++){
  const a=i*2*Math.PI/n,p={...want,x:want.x+r*sin(a),z:want.z+r*cos(a)};
  for(const turn of r?[0,Math.PI/2]:[0]){
   const q={...p,yaw:(want.yaw??0)+turn};if(ok(q)&&!clash(shape(q),others,.01))return q;
  }
 }
 return null;
}

// A way on foot round everything solid, as straight runs. Null when there is none.
// A small `cell` and no `pad` finds gaps somebody can only just get through.
// `solid` says where anything else stands that was never listed one by one.
export function walkPath(from,to,others,solid=()=>false,{cell:CELL=.4,pad=.06}={}){
 const list=others.filter(s=>s.lo<1.7&&hypot(s.x-from.x,s.z-from.z)<hypot(to.x-from.x,to.z-from.z)+30),open=new Map();
 // Sorted into squares, so that each step only asks about what is close.
 const SQ=2,squares=new Map(),sq=v=>floor(v/SQ);
 for(const s of list){
  const r=(s.r??hypot(s.w,s.d))+PERSON+pad;
  for(let i=sq(s.x-r);i<=sq(s.x+r);i++)for(let j=sq(s.z-r);j<=sq(s.z+r);j++){const k=i*8192+j,l=squares.get(k);l?l.push(s):squares.set(k,[s])}
 }
 const clear=(x,z)=>{
  const l=squares.get(sq(x)*8192+sq(z));
  if(l){const me={x,z,r:PERSON+pad,lo:0,hi:1.75};for(const s of l)if(depth(me,s)>0)return false}
  return !solid(x,z);
 };
 const sight=(a,b)=>{const n=Math.ceil(hypot(a.x-b.x,a.z-b.z)/.15);for(let i=1;i<=n;i++)if(!clear(a.x+(b.x-a.x)*i/n,a.z+(b.z-a.z)*i/n))return false;return true};
 if(!clear(to.x,to.z))return null;
 if(sight(from,to))return [to];
 const W=400,at=(i,j)=>({x:from.x+i*CELL,z:from.z+j*CELL}),key=(i,j)=>(i+W)*2*W+j+W;
 const free=(i,j)=>{const k=key(i,j);if(!open.has(k)){const p=at(i,j);open.set(k,clear(p.x,p.z))}return open.get(k)};
 const gi=Math.round((to.x-from.x)/CELL),gj=Math.round((to.z-from.z)/CELL);
 const cost=new Map([[key(0,0),0]]),back=new Map(),done=new Set(),buckets=[[[0,0]]];
 let end=null;
 for(let b=0;b<buckets.length&&!end;b++)for(const [i,j] of buckets[b]??[]){
  const k=key(i,j);if(done.has(k))continue;done.add(k);
  if(abs(i-gi)<2&&abs(j-gj)<2&&sight(at(i,j),to)){end=[i,j];break}
  if(done.size>9000)return null;
  for(let u=-1;u<2;u++)for(let v=-1;v<2;v++){
   if(!u&&!v||abs(i+u)>=W||abs(j+v)>=W||!free(i+u,j+v)||u&&v&&(!free(i+u,j)||!free(i,j+v)))continue;
   const d=cost.get(k)+hypot(u,v),m=key(i+u,j+v);
   if(d<(cost.get(m)??Infinity)-1e-9){cost.set(m,d);back.set(m,[i,j]);const n=max(b,Math.round(4*(d+hypot(i+u-gi,j+v-gj))));(buckets[n]??=[]).push([i+u,j+v])}
  }
 }
 if(!end)return null;
 const path=[to];for(let p=end;p;p=back.get(key(...p)))path.unshift(at(...p));
 const runs=[];let a=from;
 for(let i=0;i<path.length;){let j=path.length-1;while(j>i&&!sight(a,path[j]))j--;runs.push(a=path[j]);i=j+1}
 return runs;
}
