// People who cut trees and bring the logs home, as plain data. Nothing here
// knows about the screen: positions come from each person's current step and
// the time left in it, so the same work happens whether or not anyone is
// looking. Only logs that reach Camp count. docs/world-save.md describes what
// is stored.
import {regionChunk} from './wilds.js';
import {TILE,river,width} from './valley.js';
import {NODE,TILE_NODES} from './world-save.js';
import {campBounds,stacks,stops,bulk,PERSON,girth,clearSpot,ahead,door,drive,walk} from './camp-ways.js';
import {quickest} from './crew-choice.js';

// Placeholders. Crew size, work rate, load and the length of a day are
// undecided. Times are real seconds, haul is the pace with a log against the
// pace without one, and bed is how many logs the pickup takes.
export const PACE={workers:3,haul:.7,chop:8,fall:1.5,trim:6.5,stack:1.1,lift:1.2,bed:7};
export const SITE={id:'camp-logs',...stacks.woods,reach:26};
export const YARD=stacks.camp;
export const LOG={length:2.2,radius:.2},ROW=12,STACK_MAX=ROW*(ROW+1)/2;
export const methods={foot:{name:'Axes, carried by hand',needs:['axes']},truck:{name:'Axes and the pickup',needs:['axes','pickup']}};
const WOOD=new Set(['tree','pine','fir']);
const HAND=new Set(['fall','trim','carry','stack','load','unload']);
const DRIVER=new Set(['meet','load','board','drive','unload']);
const STEPS=new Set(['go','chop','fall','trim','carry','stack','fetch','meet','load','board','drive','unload','home','wait','idle']);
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
// How a tree comes down: where to stand, which way it falls, and where its
// log is picked up. heading is where the top lands.
function cutting(tree){
 const {scale,heading:yaw}=tree,u=Math.sin(yaw),v=Math.cos(yaw),back=girth(tree)+PERSON+.25;
 const on=(along,side)=>({x:tree.x+u*along-v*side,z:tree.z+v*along+u*side});
 return {yaw,stand:on(-back,0),round:[on(-back,0),on(-.3,girth(tree)+PERSON+.2),on(2.1,.8)],log:on(2.1,0),lift:on(2.1,.8),
  zone:{a:on(1,0),b:on(4.6*scale,0),r:1.9*scale}};
}
const toLine=(p,a,b)=>{
 const u=b.x-a.x,v=b.z-a.z,t=max(0,min(1,((p.x-a.x)*u+(p.z-a.z)*v)/(u*u+v*v||1)));
 return hypot(a.x+t*u-p.x,a.z+t*v-p.z);
};
// Distance from a point to the edge of a turned rectangle. Zero inside.
const toBlock=(p,b,[w,d])=>{
 const x=p.x-b.x,z=p.z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
 return hypot(max(0,Math.abs(x*c-z*s)-w),max(0,Math.abs(x*s+z*c)-d));
};
let choice;
// Trees the crew can walk to and drop without hitting another trunk, a rock,
// the stacks or the truck's way.
export function woods(site=SITE){
 if(choice)return choice;
 const {x,z,reach:r}=site,{west,east,north,south}=campBounds,found=[],near=[];
 for(let i=floor((x-r-9)/TILE);i<=floor((x+r+9)/TILE);i++)
  for(let j=floor((z-r-9)/TILE);j<=floor((z+r+9)/TILE);j++)
   for(const p of regionChunk(i,j))if(WOOD.has(p.type)||p.type==='rock')near.push(p);
 const lane=['woods','camp'].flatMap(to=>drive(to).path.filter((_,i)=>i%10===0));
 const inside=q=>q.x>west+1&&q.x<east-1&&q.z>north+1&&q.z<south-1;
 for(const p of near){
  if(!WOOD.has(p.type)||dist(p,site)>=r||p.x-river(p.z)<width(p.z)+6||dist(p,YARD)<12||lane.some(q=>dist(q,p)<3))continue;
  const {type,x,z,scale,yaw,variant}=p,away=atan2(x-site.x,z-site.z);
  for(let k=0;k<15;k++){
   const tree={type,x,z,scale,yaw,variant,heading:away+Math.ceil(k/2)*(k%2?1:-1)*Math.PI/8},{zone,stand,lift,round}=cutting(tree),{a,b,r}=zone;
   if(![stand,lift,b].every(inside)||near.some(q=>q!==p&&toLine(q,p,b)<(q.type==='rock'?.8:.3)*q.scale+.3))continue;
   if(lane.some(q=>toLine(q,a,b)<r+1.3)||[['woods',site],['camp',YARD]].some(([n,s])=>[0,.25,.5,.75,1].some(t=>toBlock({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},s,bulk[n])<r)))continue;
   if(!round.every(clearSpot)||!walk(slots.woods[1],stand)||!walk(lift,slots.woods[1])||!walk(lift,slots.camp[1]))continue;
   found.push(tree);break;
  }
 }
 return choice=found.sort((a,b)=>dist(a,site)-dist(b,site));
}
const lengths=new WeakMap();
function measure(path){
 let list=lengths.get(path);
 if(!list){list=[0];for(let i=1;i<path.length;i++)list.push(list[i-1]+dist(path[i-1],path[i]));lengths.set(path,list)}
 return list;
}
export function along(path,u){
 const list=measure(path),far=list.at(-1)*max(0,min(1,u));
 let i=1;while(i<path.length-1&&list[i]<far)i++;
 const a=path[i-1],b=path[i],d=list[i]-list[i-1],t=d?min(1,(far-list[i-1])/d):0;
 return {x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z),yaw:atan2(b.x-a.x,b.z-a.z)};
}
// Places to stand, each far enough from the next for two people with logs.
const line=(p,out,offsets)=>offsets.map(s=>ahead(p,out,s));
export const slots={
 camp:line(YARD,bulk.camp[1]+PERSON+.15,[-1.9,-.95,0,.95,1.9]),
 woods:line(SITE,bulk.woods[1]+PERSON+.1,[-.95,0,.95]),
 rest:[-4.6,-3.6,-2.6].map(x=>({x,z:-15.4})),
 bed:{camp:line(stops.camp,-bulk.pickup[1]-PERSON-.12,[-.5,.5]),woods:line(stops.woods,-bulk.pickup[1]-PERSON-.12,[-.5,.5])},
};
const doors=at=>[door(stops[at],1),door(stops[at],-1)];

// What somebody is doing, or is waiting for room to do.
const act=w=>w.step==='wait'?w.want:w.step;
const loaded=w=>w.step==='wait'?w.want==='carry':HAND.has(w.step);
function sound(job){
 return (job?.v===2||job?.v===3)&&typeof job.on==='boolean'&&typeof job.pickup==='boolean'&&job.method in methods&&whole(job.goal)&&whole(job.from)&&
  job.truck?.at in stops&&whole(job.truck.load)&&Array.isArray(job.workers)&&job.workers.length>0&&
  job.workers.every(w=>STEPS.has(w?.step)&&finite(w.at?.x,w.at?.z,w.left,w.total)&&w.left>=0&&
   (!['go','chop','fall','trim'].includes(act(w))||w.tree&&WOOD.has(w.tree.type)&&finite(w.tree.x,w.tree.z,w.tree.scale)&&(job.v===2||finite(w.tree.heading)))&&
   (w.step!=='wait'||STEPS.has(w.want))&&(job.v===2||!['load','unload'].includes(w.step)||[w.out,w.back].every(way=>Array.isArray(way)&&way.length>1&&way.every(p=>finite(p?.x,p?.z)))&&finite(w.there))&&
   (!['carry','stack'].includes(act(w))||(w.to in stacks||w.to==='truck'))&&(w.step!=='drive'||w.to in stops)&&
   (!['go','carry','fetch','meet','board','home'].includes(w.step)||Array.isArray(w.path)&&w.path.length>1&&w.path.every(p=>finite(p?.x,p?.z))));
}

// Where somebody is some seconds from now if nobody interrupts them. They
// stay at the end of it. A driver is inside the truck until it has parked.
function where(w,t,pace){
 const done=w.total-w.left+t,u=w.total?min(1,done/w.total):1;
 if(w.step==='drive')return t>=w.left?{...door(stops[w.to],w.side),truck:stops[w.to]}:{truck:drive(w.to).at(done)};
 if(w.path)return along(w.path,u);
 if(w.step==='load'||w.step==='unload'){
  const half=pace.lift/2,out=w.there,back=w.total-pace.lift-out;
  if(done<half+out)return {...along(w.out,(done-half)/out),log:true,still:done<half};
  if(done<2*half+out)return {...along(w.out,1),log:true,still:true};
  return {...along(w.back,(done-2*half-out)/back),log:false};
 }
 if(['chop','fall','trim'].includes(w.step)){
  const {yaw,round,zone,log,lift}=cutting(w.tree);
  const rest=w.step==='chop'?pace.fall+pace.trim:w.step==='fall'?pace.trim:0,trim=1-(w.left+rest-t)/pace.trim;
  if(trim>=1)return {...lift,yaw,log,lift};
  const on={zone,log,lift,yaw};
  if(trim<.5)return {...round[0],...on};
  return trim<.92?{...on,...along(round,(trim-.5)/.42),walking:true}:{...round[2],...on,yaw:atan2(log.x-lift.x,log.z-lift.z)};
 }
 return {x:w.at.x,z:w.at.z};
}
const until=(w,pace)=>w.step==='idle'?0:w.left+(w.step==='chop'?pace.fall+pace.trim:w.step==='fall'?pace.trim:0);
function meets(a,b){
 if(a.x!==undefined&&b.x!==undefined&&hypot(a.x-b.x,a.z-b.z)<.88)return true;
 for(const [p,q] of [[a,b],[b,a]]){
  if(p.x!==undefined&&(q.truck&&toBlock(p,q.truck,bulk.pickup)<PERSON||q.zone&&toLine(p,q.zone.a,q.zone.b)<q.zone.r+PERSON))return true;
  if(p.truck&&q.zone)for(const f of [-2.5,0,2.5])if(toLine(ahead(p.truck,f),q.zone.a,q.zone.b)<q.zone.r+1.1)return true;
 }
 return !!(a.zone&&b.zone)&&[0,.5,1].some(t=>toLine({x:a.zone.a.x+(a.zone.b.x-a.zone.a.x)*t,z:a.zone.a.z+(a.zone.b.z-a.zone.a.z)*t},b.zone.a,b.zone.b)<1);
}

// The work itself. state holds the job, the trees cut and the logs waiting in
// the woods and delivered to Camp. wrote() hears about each change.
//
// Nobody sets off until the whole of what they are about to do is clear of
// what everyone else is doing and of where they will end up. Until then they
// stand still, which is always safe, and look again in a moment.
function labor(state,supply,site,pace,wrote=()=>{}){
 const {cut}=state,LOOK=.5;
 const clean=w=>{for(const k of ['path','out','back','there','want'])delete w[k]};
 const enter=(w,step,total,more={})=>{clean(w);Object.assign(w,{step,left:total,total},more)};
 const others=w=>state.job.workers.filter(o=>o!==w);
 // Who stops this plan? Nobody, when it is safe to start.
 function blocker(w,plan){
  const mine={at:w.at,tree:w.tree,to:w.to,...plan,left:plan.total},end=until(mine,pace);
  for(const o of others(w)){
   const last=max(end,until(o,pace));
   for(let t=0;;t=min(last,t+.1)){
    if(meets(where(mine,t,pace),where(o,t,pace)))return {o,t};
    if(t>=last)break;
   }
  }
  return null;
 }
 function attempt(w,plan){
  if(blocker(w,plan))return false;
  const {step,total,...more}=plan;enter(w,step,total,more);return true;
 }
 const wait=(w,want)=>enter(w,'wait',LOOK,{want});
 // Walk to the first of these places that can be reached without meeting
 // anyone, going around people who are standing still.
 function go(w,step,places,heavy=false){
  const rate=heavy?pace.haul:1;
  for(const to of places){
   const inWay=[];
   for(let tries=0;tries<5;tries++){
    const way=walk(w.at,to,inWay);if(!way)break;
    const plan={step,total:max(.01,way.seconds/rate),path:way.path},hit=blocker(w,plan);
    if(!hit){const {total,path}=plan;return enter(w,step,total,{path})}
    const {o,t}=hit,a=where(o,max(0,t-.7),pace),b=where(o,t+.7,pace);
    // Step around them where the two of you would have met.
    if(a.zone){const {a:p,b:q,r}=a.zone;inWay.push(block((p.x+q.x)/2,(p.z+q.z)/2,atan2(q.x-p.x,q.z-p.z),r+.05,dist(p,q)/2+r+.05))}
    else if(a.x===undefined||b.x===undefined)break;
    else inWay.push(block((a.x+b.x)/2,(a.z+b.z)/2,atan2(b.x-a.x,b.z-a.z),.5,dist(a,b)/2+.5));
   }
  }
  wait(w,step);
 }
 const held=()=>state.job.workers.filter(loaded).length;
 const inbound=()=>state.job.workers.filter(w=>w.to==='truck'||w.step==='load').length;
 const nearest=(w,list)=>[...list].sort((a,b)=>dist(a,w.at)-dist(b,w.at));
 const turn=(list,i)=>[...list.slice(i%list.length),...list.slice(0,i%list.length)];
 // Carry on with what somebody was about to do.
 function launch(w,i,step){
  const {truck}=state.job;
  if(step==='go')return go(w,step,[cutting(w.tree).stand]);
  if(step==='chop'){if(!attempt(w,{step,total:pace.chop}))wait(w,step);return}
  if(step==='carry')return go(w,step,w.to==='truck'?turn(slots.bed.woods,i):nearest(w,slots[w.to]),true);
  if(step==='fetch')return go(w,step,nearest(w,slots.woods));
  if(step==='meet')return go(w,step,truck.at==='woods'?nearest(w,slots.woods):slots.bed.camp);
  if(step==='board')return go(w,step,nearest(w,doors(truck.at)));
  if(step==='drive'){
   const to=truck.at==='camp'?'woods':'camp';
   for(const side of [1,-1])if(attempt(w,{step,total:drive(to).seconds,to,side}))return;
   return wait(w,step);
  }
  if(step==='home')return go(w,step,turn(slots.rest,i));
  if(step==='load')return take(w,i);
  if(step==='unload')return drop(w,i);
  next(w,i);
 }
 function next(w,i){
  const {job}=state,{truck,method}=job,rest=others(w);
  delete w.tree;delete w.to;
  const planned=state.camp+state.woods+truck.load+rest.filter(o=>loaded(o)||act(o)==='go'||act(o)==='chop').length;
  const claimed=new Set(rest.filter(o=>o.tree).map(o=>name(o.tree)));
  const tree=planned<job.goal&&supply.find(p=>!cut.has(name(p))&&!claimed.has(name(p)));
  const cutters=rest.some(o=>o.tree||act(o)==='carry'||o.step==='stack');
  const parked=!rest.some(o=>DRIVER.has(act(o))),wheels=method==='truck'||truck.load>0;
  if(wheels&&parked){
   const coming=inbound(),full=truck.load>=pace.bed,room=truck.load+coming<pace.bed;
   if(truck.at==='woods'){
    if(state.woods&&room&&(state.woods+truck.load+coming>=pace.bed||!tree&&!cutters))return launch(w,i,'meet');
    if(truck.load&&(full||!tree&&!cutters)||!tree&&!cutters&&!state.woods)return launch(w,i,'board');
   }else if(dist(w.at,YARD)<30){
    if(truck.load)return launch(w,i,'meet');
    if(tree||cutters||state.woods)return launch(w,i,'board');
   }
  }
  // Lend a hand at the truck. Two people fit behind the bed.
  const hands=rest.filter(o=>['meet','load','unload'].includes(act(o))).length;
  if(hands===1&&truck.load&&truck.at==='camp'&&dist(w.at,YARD)<30)return launch(w,i,'meet');
  if(tree){w.tree={...tree};return launch(w,i,'go')}
  if(hands===1&&truck.at==='woods'&&wheels&&state.woods&&truck.load+inbound()<pace.bed&&dist(w.at,site)<30)return launch(w,i,'meet');
  if(method==='foot'&&state.woods>rest.filter(o=>act(o)==='fetch').length)return launch(w,i,'fetch');
  if(!slots.rest.some(p=>dist(w.at,p)<.05))return launch(w,i,'home');
  enter(w,'idle',0);
 }
 // One log at a time between the stack and the bed. The log is in hand, not
 // on either pile, until it is put down.
 function shuttle(w,step,places){
  for(const to of places){
   const out=walk(w.at,to),back=walk(to,w.at);
   if(out&&back&&attempt(w,{step,total:out.seconds/pace.haul+back.seconds+pace.lift,there:out.seconds/pace.haul,out:out.path,back:back.path}))return true;
  }
  wait(w,step);
 }
 function finish(w,i){
  const {job}=state,{truck}=job,{step}=w;
  if(w.path)w.at=w.path.at(-1);
  if(step==='wait')launch(w,i,w.want);
  else if(step==='go')launch(w,i,'chop');
  else if(step==='chop'){
   const {type,x,z,scale}=w.tree,record={type,x,z,scale};
   cut.set(name(record),record);wrote('tree',record);enter(w,'fall',pace.fall);
  }else if(step==='fall')enter(w,'trim',pace.trim);
  else if(step==='trim'){
   w.at=cutting(w.tree).lift;delete w.tree;
   // Straight into the bed while the truck is here and has room.
   const here=job.method==='truck'&&truck.at==='woods'&&!job.workers.some(o=>act(o)==='board'||act(o)==='drive');
   w.to=job.method==='foot'?'camp':here&&truck.load+inbound()<pace.bed?'truck':'woods';
   launch(w,i,'carry');
  }else if(step==='carry')enter(w,'stack',pace.stack);
  else if(step==='stack'){
   if(w.to==='truck')truck.load++;else{state[w.to]++;wrote(w.to)}
   next(w,i);
  }else if(step==='fetch'){
   if(!state.woods)return next(w,i);
   state.woods--;wrote('woods');w.to='camp';launch(w,i,'carry');
  }else if(step==='meet'){if(truck.at==='woods')take(w,i);else drop(w,i)}
  else if(step==='load'){truck.load++;take(w,i)}
  else if(step==='board')launch(w,i,'drive');
  else if(step==='drive'){
   truck.at=w.to;w.at=door(stops[w.to],w.side);delete w.side;
   delete w.to;
   if(truck.load&&truck.at==='camp'){launch(w,i,'meet');wake()}else next(w,i);
  }else if(step==='unload'){state.camp++;wrote('camp');drop(w,i)}
  else next(w,i);
 }
 function take(w,i){
  const {truck}=state.job;
  if(!state.woods||truck.load+inbound()>=pace.bed)return next(w,i);
  if(shuttle(w,'load',slots.bed.woods)){state.woods--;wrote('woods')}
 }
 function drop(w,i){
  const {truck}=state.job;
  if(!truck.load)return next(w,i);
  if(shuttle(w,'unload',nearest(w,slots.camp)))truck.load--;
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
const block=(x,z,yaw,w,d)=>({x,z,w,d,c:Math.cos(yaw),s:Math.sin(yaw),rad:hypot(w,d)});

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
  return {v:3,on:false,pickup:false,method:'foot',goal:0,from:0,truck:{at:'camp',load:0},
   workers:Array.from({length:pace.workers},(_,i)=>({step:'idle',left:0,total:0,at:slots.rest[i]}))};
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
  if(saved.v!==3||tangled())regroup();
 }
 const tangled=()=>state.job.workers.some((w,i,all)=>all.slice(i+1).some(o=>meets(where(w,0,pace),where(o,0,pace))));
 // A save with people inside each other. Keep every tree and log, put what
 // was in hand on the pile in the woods, and start everyone from Camp.
 function regroup(){
  const {job}=state,hands=job.workers.filter(loaded).length;
  Object.assign(job,{v:3,workers:fresh().workers});
  if(hands){state.woods+=hands;store('woods')}
  if(job.on)work.wake();
  save();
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
  const u=w.total?1-w.left/w.total:1,p=where(w,0,pace);
  // People standing about face what they are working on.
  const face=w.to==='truck'?stops.woods:stacks[w.to]??YARD;
  return {yaw:atan2(face.x-w.at.x,face.z-w.at.z),...w.step==='drive'&&w.left>0?p.truck:p,u,done:w.total-w.left,act:act(w),loaded:loaded(w)};
 }
 open();
 return crew;
}
