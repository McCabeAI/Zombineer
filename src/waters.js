// Every piece of water on the move, away from Iron Ridge. One body covers all
// the digs that could share its water, so a ditch dug from several spots runs
// as one. It reads the ground from whatever has been dug there, by anyone.
// Until dirt moves by a river, the map's own water is all there is.
import {createSiteWater,surveyWater,SITE_NODES} from './site-water.js';
import {NODE,nodeAt} from './world-save.js';
import {nodeIn,nearWater,live,calm,wading} from './lay.js';

// 321 nodes is 80 m, as far as one drawing can reach and its banks.
const MOST=321,PATCH=11,KEY='work/waters',{abs,min,max,ceil,round}=Math;
const SOIL=40;
// Where a change reaches the edge of its window, a wide one takes it further:
// the same water on nodes a metre apart, 160 m each way.
const WIDE=321,STEP=1,RATIO=STEP/NODE,FINE=1/30,SLOW=FINE;
export function createWaters(world){
 const list=[],change=(i,j)=>{const [c,f]=nodeIn(world(),i,j);return f-c};
 let unsaved=0,waiting=[],busy=false;
 const fars=[];let building=null,look=0;
 const waters={list,fars,at,body,tick,save,restore,visit,wet,reread,get moving(){return !!building||list.some(b=>!b.water.asleep)}};
 function make(x,z,nodes){
  const water=createSiteWater({x,z},{nodes});
  // What a worksite sees of it. The body is run here, not by the site.
  const b={x:water.x,z:water.z,nodes,half:(nodes-1)/2*NODE,water,heard:new Map(),
   view:{...calm}};
  Object.defineProperty(b.view,'asleep',{get:()=>water.asleep});b.view.body=b;
  water.sync(change);
  const f=fars.find(f=>inside(f,b));if(f)water.pour(f.water,f.view);
  return b;
 }
 // --- Further than a window ------------------------------------------------
 const inside=(f,b)=>abs(b.x-f.x)<=f.half-b.half-8&&abs(b.z-f.z)<=f.half-b.half-8;
 function wider(water){
  const f={x:water.x,z:water.z,half:(WIDE-1)/2*STEP,nodes:WIDE,water,owed:0,slow:0,links:'',drawn:0,
   // What there is to see, under the finer windows as well.
   view:{size:WIDE,step:STEP,span:water.span,datum:water.datum,lie:water.lie,rest:water.rest,restX:water.restX,restZ:water.restZ,relief:true,version:0,touched:true,
    ground:water.lie.slice(),depth:water.rest.slice(),qx:new Float32Array(WIDE*WIDE),qz:new Float32Array(WIDE*WIDE)}};
  water.sync(change);return f;
 }
 // Join a wide window with every finer one that lies in it.
 function join(f){
  const own=list.filter(b=>inside(f,b)),key=own.map(b=>b.x+','+b.z+','+b.nodes).join(' ');
  if(f.links===key)return own;
  f.links=key;f.water.shutOff(own.map(b=>b.water),change,f.view.depth);
  const meets=new Set();for(const b of own){b.far=f;for(const m of b.water.link(f.water))meets.add(m);b.water.wake()}
  f.water.pin([...meets]);f.water.wake();show(f);return own;
 }
 // Copy it out to be drawn and asked about.
 function show(f){
  const {view:v,water:w}=f,N=WIDE;v.depth.set(w.depth);v.qx.set(w.qx);v.qz.set(w.qz);v.version++;f.drawn=0;
  for(let n=0;n<N*N;n++)if(w.ground[n]<900)v.ground[n]=w.ground[n];
  for(const b of list)if(b.far===f){
   const {water:q}=b,M=q.size,a0=ceil((b.x-b.half)/STEP)-w.nodeX,a1=Math.floor((b.x+b.half)/STEP)-w.nodeX,b0=ceil((b.z-b.half)/STEP)-w.nodeZ,b1=Math.floor((b.z+b.half)/STEP)-w.nodeZ;
   for(let j=b0;j<=b1;j++)for(let i=a0;i<=a1;i++){
    const n=i+j*N,m=(i+w.nodeX)*RATIO-q.nodeX+((j+w.nodeZ)*RATIO-q.nodeZ)*M;
    v.ground[n]=q.ground[m]+q.datum-w.datum;v.depth[n]=q.depth[m];v.qx[n]=q.qx[m];v.qz[n]=q.qz[m];
   }
  }
 }
 // A wide window is a lot of land to look up, so it is made over many frames.
 function build(budget){
  const until=performance.now()+budget;
  for(;;){
   const {done,value}=building.work.next();
   if(done){building=null;fars.push(wider(value));return}
   if(performance.now()>until)return;
  }
 }
 // All the water that hangs together goes forward in step.
 function together(f,own,dt,budget){
  const all=[f.water,...own.map(b=>b.water)];
  if(all.every(w=>w.doze))return false;
  for(const w of all)if(w.doze)w.wake();
  f.owed+=dt;const until=performance.now()+budget;let ran=false;
  while(f.owed>FINE-1e-3){
   const t=min(FINE,f.owed);for(const b of own)b.water.burst(t);f.owed-=t;f.slow+=t;f.drawn+=t;ran=true;
   if(f.slow>SLOW-1e-3){f.water.burst(f.slow);f.slow=0}
   if(performance.now()>until)break;
  }
  if(ran){for(const b of own)b.water.bump();if(f.drawn>.25)show(f)}
  if(all.every(w=>w.steady)){for(const w of all)w.doze=true;show(f)}
  return ran;
 }
 function at(x,z,room=0){return list.find(b=>abs(x-b.x)<=b.half-room&&abs(z-b.z)<=b.half-room)}
 // Is there water here, or near enough to come?
 const near=({x,z})=>{
  if(nearWater(x,z))return true;
  for(const b of list){
   if(!b.water.touched||abs(x-b.x)>b.half+14||abs(z-b.z)>b.half+14)continue;
   const {size:N,depth,nodeX,nodeZ}=b.water,i=nodeAt(x)-nodeX,j=nodeAt(z)-nodeZ;
   for(let v=max(0,j-56);v<=min(N-1,j+56);v+=4)for(let u=max(0,i-56);u<=min(N-1,i+56);u+=4)if(depth[u+v*N]>.01)return true;
  }
  return false;
 };
 // The body these spots belong to, made or widened as needed.
 function body(stations,spot){
  const fits=(b,s)=>abs(s.x-b.x)<=b.half-PATCH&&abs(s.z-b.z)<=b.half-PATCH;
  if(!stations.some(near))return null;
  let b=list.find(b=>stations.every(s=>fits(b,s)));if(b)return b;
  // Take in the water next door, so that the two become one.
  let all=[...stations];const gone=[];
  const size=l=>{const xs=l.map(s=>s.x),zs=l.map(s=>s.z),x=(min(...xs)+max(...xs))/2,z=(min(...zs)+max(...zs))/2;
   return {x,z,span:max(max(...xs)-min(...xs),max(...zs)-min(...zs))+2*PATCH}};
  for(const o of list){
   const corners=[-1,1].flatMap(u=>[-1,1].map(v=>({x:o.x+u*(o.half-PATCH),z:o.z+v*(o.half-PATCH)}))),next=[...all,...corners],{x,z,span}=size(all);
   if(abs(o.x-x)>o.half+span/2||abs(o.z-z)>o.half+span/2)continue;
   if(size(next).span/NODE+1<=MOST){all=next;gone.push(o)}
  }
  let {x,z,span}=size(all);
  // Too far for one window: keep to the spot in hand.
  if(span/NODE+1>MOST){b=list.find(b=>fits(b,spot));if(b)return b;({x,z}=spot);span=50;gone.length=0}
  const nodes=min(MOST,max(SITE_NODES,2*ceil((span+(gone.length?0:20))/NODE/2)+1));
  b=make(x,z,nodes);
  for(const o of gone){if(o.water.touched)b.water.take(o.water);forget(o)}
  list.push(b);return b;
 }
 function forget(b){
  const i=list.indexOf(b);if(i>=0)list.splice(i,1);
  const w=world();if(!w.failed)for(const k of b.water.keys())if(w.get(k))w.remove(k);
 }
 // Can somebody stand here without swimming?
 function wet(x,z,up){
  const b=at(x,z);
  if(!b?.water.touched){
   const f=fars.find(f=>abs(x-f.x)<f.half&&abs(z-f.z)<f.half);if(!f)return wading(x,z,up);
   return f.view.depth[round(x/STEP)-f.water.nodeX+(round(z/STEP)-f.water.nodeZ)*WIDE]>.45;
  }
  const {size:N,depth,nodeX,nodeZ}=b.water;return depth[round(x/NODE)-nodeX+(round(z/NODE)-nodeZ)*N]>.45;
 }
 // Ground that was dug before has just been read from the save.
 function reread(){for(const b of list)b.water.sync(change)}
 // `pace` is how fast the clock runs at a body.
 function tick(dt,budget,pace=()=>1,center=null){
  let ran=false;const up=list.filter(b=>!b.water.asleep).length;
  for(const b of list){
   for(const s of live){
    if(abs(s.x-b.x)>b.half+10||abs(s.z-b.z)>b.half+10)continue;
    const h=b.heard.get(s);if(h?.soil===s.soil&&h.revision===s.soil.revision)continue;
    b.heard.set(s,{soil:s.soil,revision:s.soil.revision});const i=nodeAt(s.x),j=nodeAt(s.z);b.water.sync(change,i-SOIL,j-SOIL,i+SOIL+1,j+SOIL+1);
   }
   if(b.far&&fars.includes(b.far))continue;
   if(b.water.tick(null,dt*pace(b),budget/max(1,up)))ran=true;
   // Two wide windows never cover the same land.
   if(!building&&(look+=dt)>.5&&b.water.strained()&&!fars.some(f=>inside(f,b)||abs(f.x-b.x)<f.half+WIDE*STEP/2&&abs(f.z-b.z)<f.half+WIDE*STEP/2))building={work:surveyWater(b,{nodes:WIDE,step:STEP})};
  }
  if(look>.5)look=0;
  if(building){build(min(5,budget));ran=true}
  for(const f of fars){const own=join(f);if(together(f,own,dt*max(1,...own.map(pace)),budget/max(1,up)))ran=true}
  unsaved+=dt;if(unsaved>20&&ran)save();
  // Water that nobody disturbed needs no keeping once the work is done.
  for(const b of [...list])if(!b.water.touched&&!b.far&&!live.some(s=>abs(s.x-b.x)<=b.half&&abs(s.z-b.z)<=b.half))list.splice(list.indexOf(b),1);
  for(const b of list)if(b.heard.size>12)for(const s of b.heard.keys())if(!live.includes(s))b.heard.delete(s);
  return ran;
 }
 function save(){
  unsaved=0;const w=world();if(w.failed)return;
  const kept=[...list.filter(b=>b.water.touched),...fars];for(const b of kept)b.water.save(w);
  const all=[...kept.map(b=>[b.x,b.z,b.nodes,...b.view?.size?[STEP]:[]]),...waiting.map(p=>[p.x,p.z,p.nodes,...p.step?[p.step]:[]])];
  if(all.length)w.set(KEY,all);else if(w.get(KEY))w.remove(KEY);
 }
 async function restore(){
  await world().load([KEY]);const r=world().get(KEY),ok=Number.isFinite;
  if(Array.isArray(r))waiting=r.filter(p=>(p?.length===3||p?.length===4&&p[3]===STEP&&p[2]===WIDE)&&p.every(ok)&&p[2]>=SITE_NODES&&p[2]<=MOST&&p[2]%2).map(([x,z,nodes,step])=>({x,z,nodes,step}));
 }
 // Water that was left running starts again, where somebody is looking first.
 async function visit({x,z}){
  if(busy||!waiting.length)return false;
  const close=p=>abs(p.x-x)<160&&abs(p.z-z)<160,p=waiting.find(close)??(waters.moving?null:waiting[0]);if(!p)return false;
  busy=true;
  try{
   const w=world(),H=p.step??NODE,far=(p.nodes-1)/2*H,i=nodeAt(p.x-far),j=nodeAt(p.z-far);
   const keys=createSiteWater.keys(p.x,p.z,p.nodes,H);
   await w.load([...w.groundKeys(i,j,round(2*far/NODE)+1),...keys]);
   waiting.splice(waiting.indexOf(p),1);
   if(p.step){
    const work=surveyWater(p,{nodes:WIDE,step:STEP});let t=performance.now(),q;
    while(!(q=work.next()).done)if(performance.now()-t>6){await new Promise(r=>setTimeout(r));t=performance.now()}
    const f=wider(q.value);f.water.restore(w);f.view.depth.set(f.water.depth);fars.push(f);
   }else if(!list.some(b=>b.x===p.x&&b.z===p.z)){const b=make(p.x,p.z,p.nodes);b.water.restore(w);if(b.water.touched)list.push(b)}
  }catch(err){waiting=waiting.filter(q=>q!==p);console.warn('Water could not be restored',err)}
  busy=false;return true;
 }
 return waters;
}
