// Water on a worksite anywhere on the map. It is the solver of Iron Ridge on
// the real lay of the land: hills steer it, and rivers, lakes and the sea are
// already standing where the map draws them. The soil is only ever read.
//
// Nothing is worked out until dirt moves where water is. Until then the water
// is exactly the map's own, with the current already in it, and costs nothing.
//
// Every litre is counted: what the edges of the window let in is what stands
// here, plus what left by them.
import {createWater,ROUGH} from './water.js';
import {readWater,writeWater,waterKeys} from './water-save.js';
import {NODE,nodeAt} from './world-save.js';
import {land,waterLevel,shore} from './land.js';
import {channel,bank} from './region.js';

const {min,max,abs,hypot,sqrt,cbrt,round}=Math;
// 201 nodes is 50 m, two and a half times the soil the crew can work.
export const SITE_NODES=201,SITE_SPAN=(SITE_NODES-1)*NODE;
const SOIL=81,DRY=.003,APART=.02,STRIDE=1/30;
// A river held back rises. Past this much it comes down to meet the dam with
// less and less, and at RISE metres not at all.
const RISE=2,PUSH=1,BACKED=.02;
// Each edge node remembers what usually crosses it, over about this long.
const USUAL=30;
// Slopes at which water leaves a dry edge, steeper where the land falls away.
const RUNOFF=[.003,.01,.03,.1];
const power=h=>h*cbrt(h*h);

// The save keys of a window, without making it.
const keysOf=(cx,cz,N)=>{const tag='@'+cx+','+cz;return [...waterKeys(cx-(N-1)/2,cz-(N-1)/2,N).map(k=>k+tag),'thing/site-water'+tag]};
createSiteWater.keys=(x,z,N=SITE_NODES)=>keysOf(nodeAt(x),nodeAt(z),N);
export function createSiteWater(place,{nodes:N=SITE_NODES}={}){
 const HALF=(N-1)/2,IN=(N-SOIL)/2,CELLS=N*N,area=NODE*NODE;
 const cx=nodeAt(place.x),cz=nodeAt(place.z),x0=cx-HALF,z0=cz-HALF,tag='@'+cx+','+cz,KEY='thing/site-water'+tag;
 const datum=land(cx*NODE,cz*NODE);
 const lie=new Float32Array(CELLS),ground=new Float32Array(CELLS),rest=new Float32Array(CELLS);
 const restX=new Float32Array(CELLS),restZ=new Float32Array(CELLS);
 // Fall of the water surface per metre going south. None on lakes and sea.
 const fall=new Float64Array(CELLS);

 // The land, and the water the map has standing on it.
 for(let j=0,n=0;j<N;j++){
  const z=(z0+j)*NODE,turn=(channel(z+3)-channel(z-3))/6,mid=channel(z),wide=bank(z)*hypot(1,turn);
  const down=max(0,waterLevel(mid,z-1)-waterLevel(mid,z+1))/2;
  for(let i=0;i<N;i++,n++){
   const x=(x0+i)*NODE;
   lie[n]=land(x,z)-datum;
   if(shore(x,z).d>0)continue;
   rest[n]=max(0,waterLevel(x,z)-datum-lie[n]);
   if(abs(x-mid)<wide+1)fall[n]=down;
  }
 }
 // The current of an untouched river: on each face, the flow whose drag just
 // matches the fall of the bed, as the solver works it out.
 for(let j=0,n=0;j<N;j++){
  const z=(z0+j)*NODE,turn=(channel(z+3)-channel(z-3))/6,tz=1/hypot(1,turn),tx=turn*tz;
  const run=sqrt(tz/(abs(tx)**3+tz**3))/ROUGH;
  for(let i=0;i<N;i++,n++){
   const flux=(m,t)=>{
    if(!(rest[n]>DRY&&rest[m]>DRY&&fall[n]&&fall[m]))return 0;
    const h=max(lie[n]+rest[n],lie[m]+rest[m])-max(lie[n],lie[m]);
    return h>DRY?t*run*sqrt(fall[n])*power(h):0;
   };
   if(i<N-1)restX[n]=flux(n+1,tx);
   if(j<N-1)restZ[n]=flux(n+N,tz);
  }
 }
 // The edges of the window. Wet ones feed or drain the map's water, dry ones
 // let it run off over the land.
 const feeds=[],drains=[],stands=[],runoff=RUNOFF.map(()=>[]);
 for(let n=0;n<CELLS;n++){
  const i=n%N,j=n/N|0;
  if(i&&j&&i<N-1&&j<N-1)continue;
  if(rest[n]>DRY){
   if(!fall[n]){stands.push(n);continue}
   // m³/s this node passes into the window when nothing is changed.
   const q=(restX[n]-(i?restX[n-1]:0)+restZ[n]-(j?restZ[n-N]:0))*NODE;
   (q>0?feeds:drains).push({n,q:abs(q),use:abs(q)});
  }else{
   const inner=min(N-2,max(1,i))+min(N-2,max(1,j))*N,drop=(lie[inner]-lie[n])/NODE;
   let k=0;while(k<RUNOFF.length-1&&drop>=RUNOFF[k+1])k++;
   runoff[k].push(n);
  }
 }
 const Q=feeds.reduce((s,f)=>s+f.q,0);

 let water,soil,revision,owed,asleep,shot,watch,rate,steady,share,touched,version=0;
 const tally={made:0,piped:0,soaked:0,start:0};
 const self={size:N,step:NODE,span:(N-1)*NODE,x:cx*NODE,z:cz*NODE,datum,ground,lie,rest,relief:true,
  // River flow through the untouched window, m³/s.
  discharge:Q,tick,reset,save,restore,keys,audit,sync,take,nodeX:x0,nodeZ:z0,get touched(){return touched},
  get depth(){return water.depth},get qx(){return water.qx},get qz(){return water.qz},
  get version(){return version},get asleep(){return asleep},get owed(){return owed},get flow(){return rate},
  get busy(){return water.awake}};

 // What crosses the wet edges during one step. A river is held at the map's
 // level where it comes in and where it leaves, and finds its own flow. Held
 // back, it keeps coming. Cut off, it drains away downstream.
 function edges(dt){
  const {depth}=water,k=dt/area;
  let got=0;
  for(const f of feeds){
   const {n,q}=f,d=depth[n],rise=d-rest[n];
   // Below its level it is topped up. Backed up, it comes on as before, less
   // and less as it meets a very high head.
   const add=rise<=0?min(-rise,3*q*k):f.use*k*min(1,rise/BACKED)*sqrt(min(1,max(0,(RISE-rise)/PUSH)));
   if(rise<=0)f.use+=(add/k-f.use)*min(1,dt/USUAL);
   depth[n]=d+add;tally.made+=(depth[n]-d)*area;got+=depth[n]-d;
  }
  for(const f of drains){
   const {n}=f,d=depth[n];
   if(d<=DRY)continue;
   // Down to its level at once. Below it, at half the usual pace.
   if(d>=rest[n])f.use+=((d-rest[n])/k-f.use)*min(1,dt/USUAL);
   depth[n]=d-max(d-rest[n],min(d,.5*f.use*k*power(d/rest[n])));tally.piped+=(d-depth[n])*area;
  }
  for(const n of stands){
   const d=depth[n];
   depth[n]=rest[n];
   if(depth[n]>d)tally.made+=(depth[n]-d)*area;else tally.piped+=(d-depth[n])*area;
  }
  rate=got*area/dt;
 }
 function make(){
  return createWater({nx:N,nz:N,step:NODE,ground,held:edges,slip:true,exits:runoff.map((nodes,k)=>({nodes,slope:RUNOFF[k]}))});
 }
 function reset(){
  ground.set(lie);water=make();water.depth.set(rest);water.qx.set(restX);water.qz.set(restZ);
  Object.assign(tally,{made:0,piped:0,soaked:0,start:water.volume()});
  for(const f of [...feeds,...drains])f.use=f.q;
  soil=null;owed=0;rate=steady=Q;share=1;touched=false;asleep=true;watch=0;shot=null;version++;
 }
 function wake(){asleep=false;touched=true;watch=0;shot=null}
 // Dirt has moved. It matters only where there is water, or water next door.
 function follow(next){
  if(next===soil&&next.revision===revision)return;
  soil=next;revision=soil.revision;
  const {cut,fill}=soil.layers,{depth}=water;
  let matters=false;
  for(let j=0,m=0;j<SOIL;j++)for(let i=0,n=IN+(j+IN)*N;i<SOIL;i++,m++,n++){
   const y=Math.fround(lie[n]+(fill[m]-cut[m]));
   if(y===ground[n])continue;
   ground[n]=y;version++;
   if(depth[n]>DRY||depth[n-1]>DRY||depth[n+1]>DRY||depth[n-N]>DRY||depth[n+N]>DRY)matters=true;
  }
  if(matters){water.disturbed();wake()}
 }
 // The same for a window that several worksites share. `change` tells how far
 // a world node stands from natural ground. The box is in world nodes.
 function sync(change,a0=x0,b0=z0,a1=x0+N,b1=z0+N){
  const {depth}=water;let matters=false;
  for(let b=max(z0+1,b0);b<min(z0+N-1,b1);b++)for(let a=max(x0+1,a0),n=a-x0+(b-z0)*N;a<min(x0+N-1,a1);a++,n++){
   const y=Math.fround(lie[n]+change(a,b));
   if(y===ground[n])continue;
   ground[n]=y;version++;
   if(depth[n]>DRY||depth[n-1]>DRY||depth[n+1]>DRY||depth[n-N]>DRY||depth[n+N]>DRY)matters=true;
  }
  if(matters){water.disturbed();wake()}
 }
 // Carry on from a smaller window that lies inside this one.
 function take(old){
  const u=old.nodeX-x0,v=old.nodeZ-z0,M=old.size,o=old.depth,ox=old.qx,oz=old.qz,was=water.volume();
  for(let j=1;j<M-1;j++)for(let i=1;i<M-1;i++){
   const a=u+i,b=v+j;if(a<1||b<1||a>N-2||b>N-2)continue;
   const m=i+j*M,n=a+b*N;water.depth[n]=o[m];water.qx[n]=ox[m];water.qz[n]=oz[m];
  }
  tally.start+=water.volume()-was;water.disturbed();wake();version++;
 }
 function burst(dt){
  if(!watch)shot={depth:water.depth.slice(),made:tally.made,gone:tally.piped+tally.soaked,piped:tally.piped};
  water.run(dt);
  tally.soaked+=water.takeOut().reduce((a,v)=>a+v,0);
  watch+=dt;
  if(watch<20)return;
  // Nothing but ripples for a while, so nothing will until dirt moves.
  const {depth}=water,made=tally.made-shot.made,gone=tally.piped+tally.soaked-shot.gone;
  let moved=0;for(let n=0;n<CELLS;n++)if(abs(depth[n]-shot.depth[n])>.004)moved++;
  if(moved<12&&abs(made-gone)<=max(.1,.01*made)){asleep=true;share=gone?(tally.piped-shot.piped)/gone:1;steady=made/watch;rate=steady}
  watch=0;
 }
 // Runs on the site's own clock. A slow phone may leave some time owed, and
 // catches up instead of skipping it. Small frames are saved up into steps
 // of a thirtieth of a second, which halves the work at normal speed.
 function tick(next,dt,budget=Infinity){
  if(next)follow(next);owed+=dt;
  if(asleep){
   // Books for a river flowing by. Before any dirt moves there are none.
   if(touched){const v=steady*owed;tally.made+=v;tally.piped+=v*share;tally.soaked+=v*(1-share)}
   owed=0;return false;
  }
  const timed=budget!==Infinity,until=timed?performance.now()+budget:Infinity;
  let ran=false;
  while(owed>(timed?STRIDE-1e-3:.2499)&&!asleep){
   const dt=min(timed?STRIDE:.25,owed);burst(dt);owed-=dt;ran=true;
   if(performance.now()>until)break;
  }
  if(ran)version++;
  return ran;
 }
 // What is unaccounted for, in m³. Always next to nothing.
 function audit(){const held=water.volume();return {...tally,held,adrift:tally.start+tally.made-tally.piped-tally.soaked-held}}
 // Each site keeps its own water tiles, even where two windows overlap.
 const own=world=>({get:k=>world.get(k+tag),set:(k,v)=>world.set(k+tag,v),remove:k=>world.remove(k+tag)});
 function keys(){return keysOf(cx,cz,N)}
 function save(world){
  if(!touched){for(const k of keys())if(world.get(k))world.remove(k);return}
  writeWater(own(world),x0,z0,N,water,rest,APART);
  world.set(KEY,{made:tally.made,piped:tally.piped,soaked:tally.soaked,start:tally.start,owed});
 }
 function restore(world){
  const r=world.get(KEY);
  if(!r||!['made','piped','soaked','start','owed'].every(k=>Number.isFinite(r[k])))return;
  readWater(own(world),x0,z0,N,water);
  for(const k of ['made','piped','soaked','start'])tally[k]=r[k];
  owed=max(0,r.owed);
  // Depths are kept to the millimetre. Put the rounding in the books.
  tally.start+=water.volume()-(tally.start+tally.made-tally.piped-tally.soaked);
  water.disturbed();wake();version++;
 }
 reset();
 return self;
}
