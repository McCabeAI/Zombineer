// People who cut trees and bring the logs home, as plain data. Nothing here
// knows about the screen: positions come from each person's current step and
// the time left in it, so the same work happens whether or not anyone is
// looking. Only logs that reach Camp count. docs/world-save.md describes what
// is stored.
import {regionChunk} from './wilds.js';
import {TILE,river,width} from './valley.js';
import {NODE,TILE_NODES} from './world-save.js';
import {campBounds,stacks,stops,door,tail,front,drive,walk} from './camp-ways.js';
import {quickest} from './crew-choice.js';

// Placeholders. Crew size, work rate, load and the length of a day are
// undecided. Times are real seconds, haul is the pace with a log against the
// pace without one, and bed is how many logs the pickup takes.
export const PACE={workers:3,haul:.7,chop:8,fall:1.5,trim:5,stack:1.1,lift:1.2,bed:7};
export const SITE={id:'camp-logs',...stacks.woods,reach:26};
export const YARD=stacks.camp;
export const LOG={length:2.2,radius:.2},ROW=12,STACK_MAX=ROW*(ROW+1)/2;
export const methods={foot:{name:'Axes, carried by hand',needs:['axes']},truck:{name:'Axes and the pickup',needs:['axes','pickup']}};
const WOOD=new Set(['tree','pine','fir']);
const HAND=new Set(['fall','trim','carry','stack','load','unload']);
const DRIVER=new Set(['meet','load','board','drive','unload']);
const STEPS=new Set(['go','chop','fall','trim','carry','stack','fetch','meet','load','board','drive','unload','home','idle']);
const {hypot,atan2,floor,min,max}=Math;
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const finite=(...n)=>n.every(Number.isFinite);
const whole=n=>Number.isInteger(n)&&n>=0;

const span=NODE*TILE_NODES,tileOf=p=>floor(p.x/span)+','+floor(p.z/span);
export const treeKey=p=>'trees/'+tileOf(p),stockKey=p=>'stock/'+tileOf(p);
export const workKey=site=>'work/'+site.id;
// The planting point names a tree. Its model may move, the point never does.
const name=p=>p.type+Math.round(p.x*100)+','+Math.round(p.z*100);

export function siteKeys(site=SITE){
 const keys=[...new Set([workKey(site),stockKey(site),stockKey(YARD)])],r=site.reach;
 for(let i=floor((site.x-r)/span);i<=floor((site.x+r)/span);i++)
  for(let j=floor((site.z-r)/span);j<=floor((site.z+r)/span);j++)keys.push('trees/'+i+','+j);
 return keys;
}
// Trees fall away from the landing, and the log is picked up where it lies.
function cutting(site,tree){
 const d=dist(tree,site),u=(tree.x-site.x)/d,v=(tree.z-site.z)/d,back=1.2+.38*tree.scale;
 return {yaw:atan2(u,v),stand:{x:tree.x-u*back,z:tree.z-v*back},top:{x:tree.x+u*5,z:tree.z+v*5},
  log:{x:tree.x+u*2.1,z:tree.z+v*2.1},lift:{x:tree.x+u*2.1-v*.75,z:tree.z+v*2.1+u*.75}};
}
let choice;
// Leave the trees that screen Camp, overhang the truck's way or cannot be
// reached on foot.
export function woods(site=SITE){
 if(choice)return choice;
 const {x,z,reach:r}=site,{west,east,north,south}=campBounds,found=[];
 const lane=['woods','camp'].flatMap(to=>drive(to).path.filter((_,i)=>i%10===0));
 for(let i=floor((x-r)/TILE);i<=floor((x+r)/TILE);i++)
  for(let j=floor((z-r)/TILE);j<=floor((z+r)/TILE);j++)
   for(const p of regionChunk(i,j)){
    if(!WOOD.has(p.type)||dist(p,site)>=r||p.x-river(p.z)<width(p.z)+6)continue;
    const {top,stand,lift}=cutting(site,p);
    if([p,top,stand].some(q=>q.x<west+1||q.x>east-1||q.z<north+1||q.z>south-1))continue;
    if(lane.some(q=>dist(q,p)<3.2||dist(q,top)<3.2)||dist(p,YARD)<12)continue;
    if(!walk(front(site),stand).clear||!walk(lift,front(site)).clear)continue;
    const {type,x,z,scale,yaw,variant}=p;
    found.push({type,x,z,scale,yaw,variant});
   }
 return choice=found.sort((a,b)=>dist(a,site)-dist(b,site));
}
const length=path=>path.slice(1).reduce((s,p,i)=>s+dist(path[i],p),0);
export function along(path,u){
 let left=length(path)*max(0,min(1,u));
 for(let i=1;;i++){
  const a=path[i-1],b=path[i],d=dist(a,b);
  if(left<=d||i===path.length-1){
   const t=d?min(1,left/d):0;
   return {x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z),yaw:atan2(b.x-a.x,b.z-a.z)};
  }
  left-=d;
 }
}
// People keep a little apart at the stacks.
const beside=(p,i)=>{const q=front(p),s=(i-1)*.75;return {x:q.x+s*Math.cos(p.yaw),z:q.z-s*Math.sin(p.yaw)}};

function sound(job){
 return job?.v===2&&typeof job.on==='boolean'&&typeof job.pickup==='boolean'&&job.method in methods&&whole(job.goal)&&whole(job.from)&&
  job.truck?.at in stops&&whole(job.truck.load)&&Array.isArray(job.workers)&&job.workers.length>0&&
  job.workers.every(w=>STEPS.has(w?.step)&&finite(w.at?.x,w.at?.z,w.left,w.total)&&w.left>=0&&
   (!['go','chop','fall','trim'].includes(w.step)||w.tree&&WOOD.has(w.tree.type)&&finite(w.tree.x,w.tree.z,w.tree.scale))&&
   (!['carry','stack'].includes(w.step)||(w.to in stacks||w.to==='truck'))&&(w.step!=='drive'||w.to in stops)&&
   (!['go','carry','fetch','meet','board','home'].includes(w.step)||Array.isArray(w.path)&&w.path.length>1&&w.path.every(p=>finite(p?.x,p?.z))));
}

// The work itself. state holds the job, the trees cut and the logs waiting in
// the woods and delivered to Camp. wrote() hears about each change.
function labor(state,supply,site,pace,wrote=()=>{}){
 const {cut}=state;
 const enter=(w,step,total,path)=>{
  w.step=step;w.left=w.total=total;
  if(path)w.path=path;else delete w.path;
 };
 const go=(w,step,to,loaded)=>{
  const way=walk(w.at,to);
  enter(w,step,way.seconds/(loaded?pace.haul:1),way.path);
 };
 const inbound=()=>state.job.workers.filter(w=>w.to==='truck').length;
 const nearest=(w,p)=>[door(p,1),door(p,-1)].sort((a,b)=>walk(w.at,a).seconds-walk(w.at,b).seconds)[0];
 const held=()=>state.job.workers.filter(w=>HAND.has(w.step)).length;
 function next(w,i){
  const {job}=state,{truck,method}=job,others=job.workers.filter(o=>o!==w);
  delete w.tree;delete w.to;
  const planned=state.camp+state.woods+truck.load+others.filter(o=>HAND.has(o.step)||o.step==='go'||o.step==='chop').length;
  const claimed=new Set(others.filter(o=>o.tree).map(o=>name(o.tree)));
  const tree=planned<job.goal&&supply.find(p=>!cut.has(name(p))&&!claimed.has(name(p)));
  const cutters=others.some(o=>o.tree||o.step==='carry'||o.step==='stack');
  const parked=!others.some(o=>DRIVER.has(o.step)),wheels=method==='truck'||truck.load>0;
  if(wheels&&parked){
   const coming=inbound(),full=truck.load>=pace.bed,room=truck.load+coming<pace.bed;
   if(truck.at==='woods'){
    if(state.woods&&room&&(state.woods+truck.load+coming>=pace.bed||!tree&&!cutters))return go(w,'meet',beside(site,1));
    if(truck.load&&(full||!tree&&!cutters)||!tree&&!cutters&&!state.woods)return go(w,'board',nearest(w,stops.woods));
   }else if(dist(w.at,YARD)<30){
    if(truck.load)return go(w,'meet',tail(stops.camp));
    if(tree||cutters||state.woods)return go(w,'board',nearest(w,stops.camp));
   }
  }
  if(tree){w.tree={...tree};return go(w,'go',cutting(site,tree).stand)}
  if(method==='foot'&&state.woods>others.filter(o=>o.step==='fetch').length)return go(w,'fetch',beside(site,i));
  const spot=beside(YARD,i);
  if(dist(w.at,spot)>.3)return go(w,'home',spot);
  enter(w,'idle',0);
 }
 const shuttle=(w,step,a,b)=>{w.at=a;enter(w,step,walk(a,b).seconds*(1+1/pace.haul)+pace.lift)};
 function finish(w,i){
  const {job}=state,{truck}=job,place=w.tree&&cutting(site,w.tree);
  if(w.path)w.at=w.path.at(-1);
  if(w.step==='go')enter(w,'chop',pace.chop);
  else if(w.step==='chop'){
   const {type,x,z,scale}=w.tree,record={type,x,z,scale};
   cut.set(name(record),record);wrote('tree',record);enter(w,'fall',pace.fall);
  }else if(w.step==='fall')enter(w,'trim',pace.trim);
  else if(w.step==='trim'){
   w.at=place.lift;delete w.tree;
   // Straight into the bed while the truck is here and has room.
   const here=job.method==='truck'&&truck.at==='woods'&&!job.workers.some(o=>o.step==='board'||o.step==='drive');
   w.to=job.method==='foot'?'camp':here&&truck.load+inbound()<pace.bed?'truck':'woods';
   go(w,'carry',w.to==='truck'?tail(stops.woods):beside(stacks[w.to],i),true);
  }else if(w.step==='carry')enter(w,'stack',pace.stack);
  else if(w.step==='stack'){
   if(w.to==='truck')truck.load++;else{state[w.to]++;wrote(w.to)}
   next(w,i);
  }
  else if(w.step==='fetch'){
   if(!state.woods)return next(w,i);
   state.woods--;wrote('woods');w.to='camp';go(w,'carry',beside(YARD,i),true);
  }else if(w.step==='meet'){
   if(truck.at==='woods')take(w,i);else drop(w,i);
  }else if(w.step==='load'){truck.load++;take(w,i)}
  else if(w.step==='board'){w.to=truck.at==='camp'?'woods':'camp';enter(w,'drive',drive(w.to).seconds)}
  else if(w.step==='drive'){
   truck.at=w.to;w.at=door(stops[w.to]);
   if(truck.load&&truck.at==='camp')go(w,'meet',tail(stops.camp));else next(w,i);
  }else if(w.step==='unload'){state.camp++;wrote('camp');drop(w,i)}
  else next(w,i);
 }
 // One log at a time between the stack and the bed. The log is in hand, not
 // on either pile, until it is put down.
 function take(w,i){
  const {truck}=state.job;
  if(!state.woods||truck.load+inbound()>=pace.bed)return next(w,i);
  state.woods--;wrote('woods');shuttle(w,'load',beside(site,1),tail(stops.woods));
 }
 function drop(w,i){
  const {truck}=state.job;
  if(!truck.load)return next(w,i);
  truck.load--;shuttle(w,'unload',tail(stops.camp),beside(YARD,2));
 }
 // Jump from one finished step to the next, in the order they happen. Any
 // split of the same stretch of time gives the same result.
 function advance(dt){
  let stepped=false;
  for(;;){
   const {workers}=state.job,busy=workers.filter(w=>w.step!=='idle');
   if(!busy.length)return {stepped,spare:dt};
   const soonest=min(...busy.map(w=>w.left)),t=min(dt,soonest);
   for(const w of busy)w.left=max(0,w.left-t);
   dt-=t;
   if(soonest>t)return {stepped,spare:0};
   workers.forEach((w,i)=>{if(w.step!=='idle'&&w.left<1e-9)finish(w,i)});
   stepped=true;
  }
 }
 function wake(){state.job.workers.forEach((w,i)=>{if(w.step==='idle')next(w,i)})}
 return {advance,wake,held};
}

// Call once siteKeys() have loaded from the save.
export function treeCrew(world,site=SITE,pace=PACE){
 const supply=woods(site),tiles=siteKeys(site).filter(k=>k.startsWith('trees/')),key=workKey(site);
 const cut=new Map(),state={job:null,cut,woods:0,camp:0};
 const spots={woods:site,camp:YARD};
 let changes=0,unsaved=0;
 const work=labor(state,supply,site,pace,(what,tree)=>{
  changes++;
  if(what==='tree'){const k=treeKey(tree);world.set(k,[...world.get(k)??[],tree])}
  else store(what);
 });
 const crew={site,cut,get job(){return state.job},get logs(){return state.camp},get waiting(){return state.woods},
  get changes(){return changes},get held(){return work.held()},
  get most(){return max(0,min(supply.length-cut.size,STACK_MAX-state.camp))},
  get finished(){return state.job.workers.every(w=>w.step==='idle')},
  has:p=>cut.has(name(p)),advance,pose,plan,left,order,start,pause,reset,equip};
 const at=p=>q=>q?.kind==='logs'&&q.x===p.x&&q.z===p.z;
 function store(where){
  const p=spots[where],k=stockKey(p),others=(world.get(k)??[]).filter(q=>!at(p)(q));
  const list=state[where]?[...others,{kind:'logs',x:p.x,z:p.z,count:state[where]}]:others;
  if(list.length)world.set(k,list);else if(world.get(k)!==undefined)world.remove(k);
 }
 function fresh(){
  return {v:2,on:false,pickup:false,method:'foot',goal:0,from:0,truck:{at:'camp',load:0},
   workers:Array.from({length:pace.workers},(_,i)=>({step:'idle',left:0,total:0,at:beside(YARD,i)}))};
 }
 function open(){
  cut.clear();state.woods=state.camp=0;state.job=fresh();
  const saved=world.get(key);
  if(saved===undefined)return;
  const good=sound(saved)&&tiles.every(k=>{
   const t=world.get(k);
   return t===undefined||Array.isArray(t)&&t.every(p=>p&&WOOD.has(p.type)&&finite(p.x,p.z,p.scale));
  })&&Object.values(spots).every(p=>{
   const list=world.get(stockKey(p));
   return list===undefined||Array.isArray(list)&&whole(list.find(at(p))?.count??0);
  });
  // Half a record is worse than none: trees, logs and crew must agree.
  if(!good)return wipe();
  state.job=structuredClone(saved);
  for(const where in spots)state[where]=world.get(stockKey(spots[where]))?.find(at(spots[where]))?.count??0;
  for(const k of tiles)for(const p of world.get(k)??[])cut.set(name(p),p);
 }
 function wipe(){
  for(const k of [key,...tiles])if(world.get(k)!==undefined)world.remove(k);
  for(const p of Object.values(spots)){
   const k=stockKey(p),old=world.get(k),rest=Array.isArray(old)?old.filter(q=>!at(p)(q)):[];
   if(rest.length)world.set(k,rest);else if(old!==undefined)world.remove(k);
  }
 }
 // The job goes in the same write as the trees and logs it changed.
 const save=()=>{unsaved=0;world.set(key,structuredClone(state.job))};
 function advance(dt){
  if(!state.job.on)return;
  unsaved+=dt;
  const {stepped}=work.advance(dt);
  // Between steps, closing the game costs at most a second of work.
  if(stepped||unsaved>=1&&!crew.finished)save();
 }
 // Time the whole job by doing it on a copy, at full length, travel included.
 function rehearse(change){
  const copy={...state,job:structuredClone(state.job),cut:new Map(cut)};
  Object.assign(copy.job,change);
  const trial=labor(copy,supply,site,pace),limit=1e6;
  trial.wake();
  return (limit-trial.advance(limit).spare)/60;
 }
 const owned=pickup=>new Set(pickup?['axes','pickup']:['axes']);
 // What an order would take, before anyone sets off.
 function plan(logs,pickup=state.job.pickup){
  const goal=state.camp+min(logs,crew.most),has=owned(pickup);
  const ways=Object.entries(methods).filter(([,m])=>m.needs.every(n=>has.has(n)))
   .map(([id,m])=>({id,...m,workers:pace.workers,minutes:rehearse({goal,method:id,pickup})}));
  return {logs:goal-state.camp,ways,best:quickest(ways,has)};
 }
 function left(){return crew.finished?0:rehearse({})}
 function order(logs){
  const {best,logs:n}=plan(logs);
  if(!n)return;
  Object.assign(state.job,{goal:state.camp+n,from:state.camp,method:best.id});
  start();
 }
 // Gaining or losing the truck changes how the rest of the job is done.
 function equip(pickup){
  const {job}=state;
  if(job.pickup===pickup)return;
  job.pickup=pickup;
  if(!crew.finished)job.method=plan(job.goal-state.camp,pickup).best.id;
  if(!pickup&&!job.truck.load&&!job.workers.some(w=>DRIVER.has(w.step)))job.truck.at='camp';
  changes++;save();
 }
 function start(){state.job.on=true;work.wake();save()}
 function pause(){state.job.on=false;save()}
 function reset(){const {pickup}=state.job;wipe();cut.clear();state.woods=state.camp=0;state.job=fresh();state.job.pickup=pickup;changes++}
 // Where one person is now, and how far through the step they are.
 function pose(w){
  const u=w.total?1-w.left/w.total:1,done=w.total-w.left;
  if(w.path)return {...along(w.path,u),u,done};
  if(w.step==='drive')return {...drive(w.to).at(done),u,done};
  if(w.step==='load'||w.step==='unload'){
   const load=w.step==='load',a=w.at,b=load?tail(stops.woods):beside(YARD,2),{path,seconds}=walk(a,b);
   const there=seconds/pace.haul,half=pace.lift/2;
   const t=done-half;
   if(t<0)return {...along(path,0),u,done,log:true,still:true};
   if(t<there)return {...along(path,t/there),u,done,log:true};
   if(t<there+half)return {...along(path,1),u,done,log:true,still:true};
   const back=walk(b,a);
   return {...along(back.path,(t-there-half)/back.seconds),u,done,log:false};
  }
  const place=w.tree&&cutting(site,w.tree),face=w.to==='truck'?stops.woods:w.to?stacks[w.to]:YARD;
  const yaw=place?place.yaw:atan2(face.x-w.at.x,face.z-w.at.z);
  return {...w.at,yaw,u,done,...place&&{log:place.log,lift:place.lift}};
 }
 open();
 return crew;
}
