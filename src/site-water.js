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
const WALL=1000,SOIL=81,DRY=.003,APART=.02,STRIDE=1/30;
// A river held back rises. Past this much it comes down to meet the dam with
// less and less, and at RISE metres not at all.
const RISE=2,PUSH=1,BACKED=.02;
// Each edge node remembers what usually crosses it, over about this long.
const USUAL=30;
// Slopes at which water leaves a dry edge, steeper where the land falls away.
const RUNOFF=[.003,.01,.03,.1];
const power=h=>h*cbrt(h*h);

// The save keys of a window, without making it.
const tagOf=(cx,cz,H)=>'@'+cx+','+cz+(H===NODE?'':'x'+H);
const keysOf=(cx,cz,N,H)=>{const tag=tagOf(cx,cz,H);return [...waterKeys(cx-(N-1)/2,cz-(N-1)/2,N).map(k=>k+tag),'thing/site-water'+tag]};
createSiteWater.keys=(x,z,N=SITE_NODES,H=NODE)=>keysOf(round(x/H),round(z/H),N,H);
export function createSiteWater(place,options){
 const work=surveyWater(place,options);for(;;){const {done,value}=work.next();if(done)return value}
}
// The same in small pieces, for a wide window. `step` is how far apart its
// nodes are: a coarse one carries the water far beyond a dig.
export function* surveyWater(place,{nodes:N=SITE_NODES,step:H=NODE}={}){
 const HALF=(N-1)/2,IN=(N-SOIL)/2,CELLS=N*N,area=H*H,RATIO=round(H/NODE);
 const cx=round(place.x/H),cz=round(place.z/H),x0=cx-HALF,z0=cz-HALF,tag=tagOf(cx,cz,H),KEY='thing/site-water'+tag;
 const datum=land(cx*H,cz*H);
 const lie=new Float32Array(CELLS),ground=new Float32Array(CELLS),rest=new Float32Array(CELLS);
 const restX=new Float32Array(CELLS),restZ=new Float32Array(CELLS);
 // Fall of the water surface per metre going south. None on lakes and sea.
 const fall=new Float64Array(CELLS);

 // The land, and the water the map has standing on it.
 for(let j=0,n=0;j<N;j++){
  if(H>NODE&&j%4===3)yield;
  const z=(z0+j)*H,turn=(channel(z+3)-channel(z-3))/6,mid=channel(z),wide=bank(z)*hypot(1,turn);
  const down=max(0,waterLevel(mid,z-1)-waterLevel(mid,z+1))/2;
  for(let i=0;i<N;i++,n++){
   const x=(x0+i)*H;
   lie[n]=land(x,z)-datum;
   if(shore(x,z).d>0)continue;
   rest[n]=max(0,waterLevel(x,z)-datum-lie[n]);
   if(abs(x-mid)<wide+1)fall[n]=down;
  }
 }
 // The current of an untouched river: on each face, the flow whose drag just
 // matches the fall of the bed, as the solver works it out.
 for(let j=0,n=0;j<N;j++){
  if(H>NODE&&j%4===3)yield;
  const z=(z0+j)*H,turn=(channel(z+3)-channel(z-3))/6,tz=1/hypot(1,turn),tx=turn*tz;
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
   const q=(restX[n]-(i?restX[n-1]:0)+restZ[n]-(j?restZ[n-N]:0))*H;
   (q>0?feeds:drains).push({n,q:abs(q),use:abs(q)});
  }else{
   const inner=min(N-2,max(1,i))+min(N-2,max(1,j))*N,drop=(lie[inner]-lie[n])/H;
   let k=0;while(k<RUNOFF.length-1&&drop>=RUNOFF[k+1])k++;
   runoff[k].push(n);
  }
 }
 const Q=feeds.reduce((s,f)=>s+f.q,0);

 let meets=[],links=null,shut=null,quiet=false,water,soil,revision,owed,asleep,shot,watch,rate,steady,share,touched,version=0;
 const tally={made:0,piped:0,soaked:0,start:0};
 const self={size:N,step:H,span:(N-1)*H,x:cx*H,z:cz*H,datum,ground,lie,rest,restX,restZ,relief:true,
  // River flow through the untouched window, m³/s.
  discharge:Q,tick,reset,save,restore,keys,audit,sync,take,burst,wake,strained,link,pour,bump(){version++},
  get doze(){return asleep},set doze(v){asleep=v},get steady(){return quiet},
  // Does other water carry on past the edge of this window?
  get open(){return !!links},nodeX:x0,nodeZ:z0,get touched(){return touched},
  get depth(){return water.depth},get qx(){return water.qx},get qz(){return water.qz},
  get version(){return version},get asleep(){return asleep},get owed(){return owed},get flow(){return rate},
  get busy(){return water.awake}};

 // What crosses the wet edges during one step. A river is held at the map's
 // level where it comes in and where it leaves, and finds its own flow. Held
 // back, it keeps coming. Cut off, it drains away downstream.
 function edges(dt){
  if(links)return trade(dt);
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
 // Inside a wider, coarser window the edges are open. What crosses them is
 // worked out like any other flow, and the wide one gets what this one loses.
 function trade(dt){
  const {depth,qx,qz}=water,{far,off,list}=links,{give}=far,other=far.ground,theirs=far.depth,room=far.step*far.step;
  // Neighbours along the edge drag on each other, or the seam between the two
  // grids would slowly feed an eddy.
  for(const l of list){const a=l.before?.q||l.q,b=l.after?.q||l.q;l.even=(.6*l.q+.2*(a+b))*(1-.15*dt)}
  for(const l of list){
   const {n,m,gap}=l,ga=ground[n],gb=other[m]+off,da=depth[n],db=theirs[m]+give[m]/room,ya=ga+da,yb=gb+db,h=max(ya,yb)-max(ga,gb);
   if(h<=DRY){l.q=0;continue}
   // Evened out with the flow just inside, as between any two nodes.
   const was=.8*l.even+.2*l.sign*(l.along?qx:qz)[l.at];
   let q=(was-9.81*h*dt*(yb-ya)/gap)/(1+dt*abs(l.q)*9.81*ROUGH*ROUGH/power(h)/h);
   const top=h*sqrt(9.81*h);q=max(-top,min(top,q));
   let v=q*H*dt;v=v>0?min(v,da*area):-min(-v,max(0,db)*room*.5);
   l.q=v/(H*dt);depth[n]=da-v/area;give[m]+=v;if(v>0)tally.piped+=v;else tally.made-=v;
  }
 }
 // A new fine window where the wide one has already changed the water.
 function pour(far,seen){
  const {depth}=water,S=far.step,off=far.datum-datum,was=water.volume();
  for(let n=0;n<CELLS;n++){
   const m=round((x0+n%N)*H/S)-far.nodeX+(round((z0+(n/N|0))*H/S)-far.nodeZ)*far.size,d=seen.depth[m],o=far.rest[m];
   if(d===undefined||abs(d-o)<.01)continue;
   depth[n]=d<DRY?0:max(0,o>DRY&&rest[n]>DRY?rest[n]+d-o:seen.ground[m]+d+off-ground[n]);
  }
  tally.start+=water.volume()-was;water.disturbed();wake();version++;
 }
 // Has the change reached the edge, so that the window is too small for it?
 function strained(){
  if(links||asleep)return false;
  const {depth}=water;let n=0;
  for(const l of [feeds,drains])for(const f of l)if(abs(depth[f.n]-rest[f.n])>.05)n++;
  for(const l of runoff)for(const k of l)if(depth[k]>.03)n++;
  return n>3;
 }
 // Open the edges into a wide window, or shut them off from it again.
 function link(far){
  if(!far){links=null;return}
  const S=far.step,list=[],wide=self.span/2+H/2,inside=(x,z)=>abs(x-self.x)<=wide&&abs(z-self.z)<=wide;
  const side=(n,x,z,dx,dz,q,at,sign)=>{
   let u=round(x/S),v=round(z/S);
   while(dx&&abs(v*S-self.z)>wide)v+=v*S>self.z?-1:1;while(dz&&abs(u*S-self.x)>wide)u+=u*S>self.x?-1:1;
   while(inside(u*S,v*S)){u+=dx;v+=dz}
   const a=u-far.nodeX,b=v-far.nodeZ;if(a<1||b<1||a>far.size-2||b>far.size-2)return;
   const m=a+b*far.size;if(far.walled(m))return;
   list.push({n,m,q,at,sign,along:!!dx,gap:max(H,abs(dx?u*S-x:v*S-z))});
  };
  const {qx,qz}=water;
  for(let k=1;k<N-1;k++){
   const w=k*N,e=w+N-1,t=k,l=k+(N-1)*N,px=(x0+k)*H,pz=(z0+k)*H;
   side(w,x0*H,pz,-1,0,-qx[w],w,-1);side(e,(x0+N-1)*H,pz,1,0,qx[e-1],e-1,1);side(t,px,z0*H,0,-1,-qz[t],t,-1);side(l,px,(z0+N-1)*H,0,1,qz[l-N],l-N,1);
  }
  const by=new Map(list.map(l=>[l.at*2+(l.along?1:0)+(l.sign>0?CELLS*2:0),l]));
  for(const l of list){const k=l.at*2+(l.along?1:0)+(l.sign>0?CELLS*2:0),d=2*(l.along?N:1);l.before=by.get(k-d);l.after=by.get(k+d)}
  links={far,off:far.datum-datum,list};return list.map(l=>l.m);
 }
 // --- Only for a wide window ----------------------------------------------
 const give=H>NODE?new Float64Array(CELLS):null;
 if(give)Object.assign(self,{give,shutOff,walled:n=>!!shut?.[n],pin:nodes=>{meets=nodes;water.pin(nodes)}});
 function receive(){
  const {depth}=water;let v;
  for(const n of meets)if(v=give[n]){const d=max(0,depth[n]+v/area);tally[v>0?'made':'piped']+=abs(d-depth[n])*area;depth[n]=d;give[n]=0}
 }
 // The ground under finer windows belongs to them. `seen` has what stands
 // there, for when one of them goes.
 function shutOff(windows,change,seen){
  const was=shut,{depth,qx,qz}=water,held=water.volume();shut=new Uint8Array(CELLS);
  for(const w of windows){const r=w.span/2+w.step/2,a0=max(0,Math.ceil((w.x-r)/H)-x0),a1=min(N-1,Math.floor((w.x+r)/H)-x0),b0=max(0,Math.ceil((w.z-r)/H)-z0),b1=min(N-1,Math.floor((w.z+r)/H)-z0);for(let b=b0;b<=b1;b++)shut.fill(1,a0+b*N,a1+b*N+1)}
  for(let n=0;n<CELLS;n++)if(shut[n]){ground[n]=WALL;depth[n]=qx[n]=qz[n]=0;if(n%N)qx[n-1]=0;if(n>=N)qz[n-N]=0}
   else if(was?.[n]){ground[n]=lie[n]+change((x0+n%N)*RATIO,(z0+(n/N|0))*RATIO);depth[n]=seen?.[n]??rest[n]}
  tally.start+=water.volume()-held;water.disturbed();wake();version++;
 }
 function make(){
  return createWater({nx:N,nz:N,step:H,ground,held:edges,slip:true,lull:true,exits:runoff.map((nodes,k)=>({nodes,slope:RUNOFF[k]}))});
 }
 function reset(){
  ground.set(lie);water=make();water.depth.set(rest);water.qx.set(restX);water.qz.set(restZ);
  Object.assign(tally,{made:0,piped:0,soaked:0,start:water.volume()});
  for(const f of [...feeds,...drains])f.use=f.q;
  soil=null;owed=0;rate=steady=Q;share=1;touched=false;asleep=true;watch=0;shot=null;version++;
 }
 function wake(){asleep=quiet=false;touched=true;watch=0;shot=null}
 // Dirt has moved. It matters only where there is water, or water next door.
 function follow(next){
  if(next===soil&&next.revision===revision)return;
  soil=next;revision=soil.revision;
  const {cut,fill}=soil.layers,{depth}=water;
  let matters=false;
  for(let j=0,m=0;j<SOIL;j++)for(let i=0,n=IN+(j+IN)*N;i<SOIL;i++,m++,n++){
   const y=Math.fround(lie[n]+(fill[m]-cut[m]));
   if(y===ground[n])continue;
   ground[n]=y;version++;water.stir(n);
   if(depth[n]>DRY||depth[n-1]>DRY||depth[n+1]>DRY||depth[n-N]>DRY||depth[n+N]>DRY)matters=true;
  }
  if(matters)wake()
 }
 // The same for a window that several worksites share. `change` tells how far
 // a world node stands from natural ground. The box is in world nodes.
 function sync(change,a0=x0,b0=z0,a1=x0+N,b1=z0+N){
  const {depth}=water;let matters=false;
  for(let b=max(z0+1,b0);b<min(z0+N-1,b1);b++)for(let a=max(x0+1,a0),n=a-x0+(b-z0)*N;a<min(x0+N-1,a1);a++,n++){
   const y=Math.fround(lie[n]+(shut?.[n]?WALL:change(a*RATIO,b*RATIO)));
   if(y===ground[n])continue;
   ground[n]=y;version++;water.stir(n);
   if(depth[n]>DRY||depth[n-1]>DRY||depth[n+1]>DRY||depth[n-N]>DRY||depth[n+N]>DRY)matters=true;
  }
  if(matters)wake()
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
  if(give)receive();
  water.run(dt);
  tally.soaked+=water.takeOut().reduce((a,v)=>a+v,0);
  watch+=dt;
  if(watch<20)return;
  // Nothing but ripples for a while, so nothing will until dirt moves.
  const {depth}=water,made=tally.made-shot.made,gone=tally.piped+tally.soaked-shot.gone;
  quiet=false;let moved=0;for(let n=0;n<CELLS;n++)if(abs(depth[n]-shot.depth[n])>.004)moved++;
  if(moved<12&&abs(made-gone)<=max(.1,.01*made)){quiet=true;if(!links&&!give)asleep=true;share=gone?(tally.piped-shot.piped)/gone:1;steady=made/watch;rate=steady}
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
 function keys(){return keysOf(cx,cz,N,H)}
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
