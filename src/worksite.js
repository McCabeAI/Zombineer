import {actors} from './driver.js';
import {digSite,openSite,x as homeX,z as homeZ} from './dig-site.js';
import {createSoil,REACH_MIN} from './soil.js';
import {startDig} from './earthwork.js';
import {prepare,startFill,startGraded,startPush} from './raise.js';
import {createHand,standby} from './crew-walk.js';
import {staffing as staffDirt} from './staffing.js';
import {sound,staffClearing,startClearing} from './clearing.js';
import {pairUp,partWays} from './teamwork.js';
import {bench} from './diggers.js';
import {CLIMB,guests,overhead,armAt,clash,freeSpot,heapAt,heapOf,person,leftAt,scenery,vehicle,walkPath,depth} from './solids.js';
import {createRidgePickup} from './ridge-pickup.js';
import {createHaul,loaders,parked,planHaul,tripMinutes,HEAP_KG} from './haul-truck.js';
import {createWorld,openStorage,nodeAt} from './world-save.js';
import {bed,createRidgeWater} from './ridge-water.js';
import {calm,changeAt,groundAt,wading} from './lay.js';
import {land as natural,shore} from './land.js';

// Iron Ridge belongs to the world. The editor plans and watches the work,
// but the ground, the piles and the crew carry on without it.
//
// The same worksite can stand anywhere else on the map. There it has no
// excavator in the middle, no spoil heap and no dump truck, only the land as
// it lies and the people who come. See sites.js.
const heapKey='thing/iron-ridge-heap',armKey='thing/iron-ridge-digger';
const finite=Number.isFinite,staffing=p=>p.fell?staffClearing(p):staffDirt(p);
const spot=p=>!!p&&finite(p.x)&&finite(p.z);

export const speeds=[1,4,12,48];
export function createWorksite(opening=openStorage(),place=null){
 const home=!place,rigged=home||!!place.rig,x=home?homeX:place.x,z=home?homeZ:place.z,key=home?'work/iron-ridge':'work/dig@'+nodeAt(x)+','+nodeAt(z);
 const nature=home?null:groundAt(x,z);
 // The creek bed is part of the original map, so the save never holds it.
 const water=home?createRidgeWater():place.water??calm;
 // Nobody works standing in deep water.
 const walls=place?.walls,wall=p=>{if(!walls)return false;const k=walls.at(x+p.x,z+p.z);return k>=0&&walls.berth[k]<.42||place.open?.(p.x,p.z)===false};
 const dry=p=>home||!(place.wet??wading)(x+p.x,z+p.z,soil.height(p.x,p.z));
 const land=saved=>{if(!home)return Object.assign(createSoil(saved,{inner:rigged?REACH_MIN:0,lie:nature.lie,beyond:(u,v)=>changeAt(world,x+u,z+v)}),{shut:place.shut??null});const soil=createSoil(saved);bed.forEach((d,n)=>{soil.layers.cut[n]+=d});return soil};
 // Loose wrecks lying here. See wrecks.js.
 let wrecks=null;
 const lay=soil=>Object.assign(home?digSite(soil):openSite(soil,x,z,rigged,nature.datum),{water,wrecks});
 let world=place?.world??createWorld(),soil=land(),site=lay(soil);
 const size=soil.size,x0=nodeAt(x)-(size-1)/2,z0=nodeAt(z)-(size-1)/2;
 // A machine parked here is drawn with the site. See ridge-dozer.js.
 let machine=null;
 // The character running the machine, once there has been a job for them.
 let hand=null;
 // A second one, ready in the excavator while the first drives the bulldozer.
 let mate=null;
 // Who drives the dump truck, away from Iron Ridge.
 let wheel=null;
 // The people with shovels. They stay about when the job is over.
 let gang=null;
 // People who walk over from a job close by.
 const carried=[];
 // Others who came along and have nothing to do while one drives a machine.
 let spare=[];
 // The spoil heap across the road, and the truck while a job needs it.
 const heap={kg:home?HEAP_KG:0};
 let truck=null,clock=0;
 // The last job's truck, still on its way home when a new job starts.
 let leaving=null,arm={yaw:-1.4,radius:4.3,height:.35,curl:.29},still=null,stillKey='';
 const hauler=()=>leaving??truck;
 // The driver and the operator are busy. Everyone else fills the truck.
 const diggers=()=>yard.idle?loaders(clock,heap.kg,4).filter((_,i)=>yard.shovelling.includes(i)):hauler()?.loading?loaders(clock,heap.kg,shovels()):[];
 const shovels=()=>ridge.plan?.haul&&!leaving?Math.max(1,Math.min(4,count()-2)):4;
 // Everything solid here that can move or be moved, at this moment. Rocks,
 // trees and parked vehicles are in scenery().
 function movers(){
  let n=0;const {job}=ridge,a=ridge.job?.machine?.arm??arm,k=a.yaw+','+a.radius+','+a.height+','+a.curl;
  if(k!==stillKey){stillKey=k;still=armAt(a)}
  const h=heapAt(heap.kg),list=[...rigged&&!site.away?still:[],...place?.hauler?place.hauler.solids.map(s=>({...s,x:s.x-x,z:s.z-z})):[],...home?[...ridge.truckOut?[]:vehicle('dumpTruck',hauler()?.pose??parked(),'truck'),...heapOf(h,h.r)]:[]];
  if(machine?.pose&&!ridge.lent){const p=machine.pose;list.push(...vehicle('bulldozer',{...p,x:p.x-x,z:p.z-z}))}
  // The bulldozer, when it is out at one of the digs.
  const out=home?null:actors.dozer;if(out&&Math.hypot(out.x-x,out.z-z)<70)list.push(...vehicle('bulldozer',{...out,x:out.x-x,z:out.z-z,lift:soil.height(out.x-x,out.z-z)},'bulldozer'));
  const rover=home?null:actors.rover,ra=rover?.at;if(ra&&Math.hypot(ra.x-x,ra.z-z)<70)list.push(...rover.shape({x:ra.x-x,z:ra.z-z,yaw:ra.yaw}));
  if(job?.solids&&!job.done)list.push(...job.solids());
  if(wrecks)list.push(...wrecks.solids);
  list.push(...yard.solids);
  if(actors.outing.length)list.push(...guests(actors.outing,{x,z}));
  for(const h of [hand,mate,wheel])if(h&&!h.inside&&!h.away)list.push(...person(h.person));
  for(const p of [...job&&!job.done?job.workers:[],...gang?.people??[],...spare.map(h=>h.person)])list.push(...person(p));
  diggers().forEach((p,i)=>list.push(...person(p,'loader'+i)));
  if(!home&&actors.folk)list.push(...folk(actors.folk.now));
  // Another crew at the next dig, or on its way home from it.
  if(!home)for(const o of actors.digs)if(o!==site&&Math.hypot(o.x-x,o.z-z)<45)for(const p of o.parts)if(p.type==='driver'&&Math.hypot(p.x-x,p.z-z)<40){const u=p.x-x,v=p.z-z;list.push(...person({x:u,z:v,lift:soil.height(u,v)},'crew '+o.x+','+o.z+(n++)))}
  const p=actors.person;if(p&&actors.dig===site)list.push(...person({x:p.x-x,z:p.z-z,lift:p.lift},'player'));
  return list;
 }
 // Camp's people and their pickup, when the dig is among them.
 const folk=all=>all.filter(p=>Math.hypot(p.x-x,p.z-z)<40).flatMap(p=>{
  const q={...p,x:p.x-x,z:p.z-z};q.lift=p.truck?0:soil.height(q.x,q.z);
  return p.truck?vehicle('pickup',q,'camp pickup'):person(q,'camp '+p.id);
 });
 // The bulldozer can't stop dead, so everyone else leaves it a margin.
 const give=(list,k)=>list.map(s=>s.of==='bulldozer'?{...s,w:s.w+k,d:s.d+k}:s);
 const things=of=>movers().filter(s=>s.of!==of&&typeof s.of==='string');
 // Somebody already standing about here takes the work first.
 const entry=b=>yard.take(b)??space.spot(b);
 const space={movers,entry:b=>yard.take(b),get gang(){return gang?.people.map(p=>({x:p.x,z:p.z,yaw:p.yaw}))},get arm(){return ridge.job?.machine?.arm??arm},
  // May it move from here to there? Never further into anything.
  free(now,next){
   // Give way to somebody about to come by, but never dither in their path.
   const soon=next[0].who&&!home&&actors.folk?folk(actors.folk.soon):[];
   const of=next[0].of,all=movers().filter(s=>s.of!==of),me=next[0],others=give(me.who?[...soon.length&&!clash(now,soon)?soon:[],...overhead(all),...scenery(site,62,me)]:[...all,...leftAt(x,z,70)],.15);
   if(me.who){
    if(wall(me)&&!wall(now[0]))return false;
    // Thing by thing. Close to one of them is no leave to walk into another.
    for(const o of others){const d=depth(me,o);if(d>.02&&d>depth(now[0],o)+1e-9)return false}
    return true;
   }
   const d=clash(next,others)?.depth??0;
   return d<=.02||d<=(clash(now,others)?.depth??0)+1e-9;
  },
  near:(p,r,of)=>movers().some(s=>s.of!==of&&s.of!=='heap'&&s.of!=='excavator'&&depth({x:p.x,z:p.z,r,lo:0,hi:2},s)>0),
  swing(was,next){
   const close=movers().filter(s=>s.of!=='excavator'&&Math.hypot(s.x,s.z)<14),others=give(close,.4).map(s=>s.who?{...s,hi:9}:s.of==='bulldozer'?{...s,hi:s.hi+CLIMB}:s);
   if(!others.length)return true;
   const d=clash(armAt(next).slice(1),others)?.depth??0;if(d<=.02)return true;
   const before=clash(armAt(was).slice(1),others)?.depth??0;
   // Already inside the margin, because the other one drove up. Any way out
   // will do that doesn't touch it.
   return d<=before+1e-9||before>.02&&!clash(armAt(next).slice(1),close.map(s=>s.who?{...s,hi:9}:s),.02);
  },
  step(p,q){return space.free(person(p,p),person(q,p))},
  // Would a person fit here, leaving other people out of it?
  stands:p=>dry(p)&&!wall(p)&&!clash(person({...p,lift:0},'someone'),scenery(site,62,p),.01)&&!clash(person({...p,lift:0},'someone'),give(overhead(things()),.15),.01),
  crew(people,from,to,loaded){
   const others=give(overhead(movers().filter(s=>!people.includes(s.of))),.15),was=clash(people.flatMap(p=>person(p)),others)?.depth??0;
   for(const p of people)p.pose(to,loaded);
   const d=clash(people.flatMap(p=>person(p)),others)?.depth??0;
   if(d<=.02||d<=was+1e-9)return true;
   for(const p of people)p.pose(from,loaded);
   return false;
  },
  spot(p,self){
   const others=[...!home&&actors.folk?give(folk(actors.folk.soon),.1):[],...give(overhead(movers().filter(s=>s.of!==self)),.2),...scenery(site)];
   const find=fit=>freeSpot(q=>person({...q,lift:0},self??'someone'),p,others,{step:.3,ok:q=>Math.abs(soil.height(q.x,q.z))<.6&&dry(q)&&!wall(q)&&fit(q)});
   // People may wade to get somewhere, but they wait on the bank if they can.
   return (home?null:find(q=>shore(x+q.x,z+q.z).d>.2))??find(()=>true)??p;
  },
  // The other side of a machine somebody is stuck behind, if that lets them out.
  over(a,b){
   if(!movers().some(s=>s.w&&!s.who&&Math.hypot(s.x-a.x,s.z-a.z)<Math.hypot(s.w,s.d)+1))return null;
   for(const r of [2.5,3.5,4.5,5.5,6.5])for(let i=0;i<12;i++){const t=i*Math.PI/6,q={x:a.x+r*Math.sin(t),z:a.z+r*Math.cos(t)};if(space.stands(q)&&space.path(q,b))return q}
   return null;
  },
  path(a,b){
   const solid=walls&&((u,v)=>wall({x:u,z:v})||!dry({x:u,z:v})),by=(k,r)=>[...give(overhead(movers().filter(s=>s.of!==a)),k),...scenery(site).map(s=>s.r?{...s,r:s.r+r}:s)];
   // With room to spare, or failing that the way a squeeze allows.
   return walkPath(a,b,by(.17,.15),solid)??(walls?walkPath(a,b,by(.155,-.02),solid,{cell:.2,pad:0}):null);
  }};
 const yard=createRidgePickup({space,soil:()=>soil,site:()=>site,haul:()=>truck,height:natural,change:(u,v)=>home&&(Math.abs(u-x)>10||Math.abs(v-z)>10)?changeAt(world,u,v):soil.height(u-x,v-z),...!home&&{gate:()=>place.gate?.()??{x:13,z:13},camp:{x:0,z:0},closed:place.closed}});
 // rig is the bulldozer, set by ridge-dozer.js. watched is set by main.js.
 // How many people the town's list wants here, and whether the work has got to
 // a point where someone can get on or off a machine.
 let want,safe=true,due=false;
 // lent is true while the bulldozer that belongs here is out somewhere.
 const ridge={rig:null,lent:false,watched:false,managed:false,staff,leave,pickup:{arrive:yard.arrive,enter(id,from){yard.enter(id,from);paint()},recall(id,on){yard.recall(id,on);paint()},drop(id){yard.drop(id);paint()},claim(id){const p=yard.claim(id);if(p)paint();return p},park:yard.park,scout:yard.scout,release(){const g=yard.release();if(g)paint();return g},accept(g){yard.accept(g);paint()},get reachable(){return yard.reachable},restore(r){yard.restore(r);paint()},get trapped(){return yard.trapped},get alone(){return yard.alone},advance(dt,heard,lie){const on=yard.advance(dt,heard,lie);if(on||drew)paint();drew=on;return on},
   get save(){return yard.save},get here(){return yard.here},get pose(){return yard.pose},get phase(){return yard.phase},get moving(){return yard.moving||drew},get people(){return yard.people}},get people(){return want},
  // How many are here, and how long the rest takes that many.
  get present(){const {job,plan}=ridge;return !job||job.done?0:operated(plan)?short()?0:plan.haul?count():(plan.single||plan.crew.touch)&&job.dozer?Math.min(2,count()):1:job.packers?.count??0},
  // How many can't leave yet: in a machine, at the wheel, or with a load.
  get tied(){const {job,plan}=ridge,seated=[hand,mate,wheel].filter(h=>h?.inside).length;return !job||job.done?+(yard.driver&&!!hauler()||!!place?.hauler&&(!!wheel?.inside||last(place.hauler))):operated(plan)?Math.max(seated,ridge.present):job.packers?.holding??0},
  get minutesLeft(){const {job,plan}=ridge;if(!job||job.done)return 0;return (1-Math.min(1,job.progress??job.moved/plan.kg))*staffing(plan).crew.minutesFor(Math.max(plan.crew.fewest,ridge.present))},
  job:null,plan:null,speed:1,x,z,home,rigged,
  // Is the dump truck out at another dig?
  truckOut:false,keepOpen:false,
  // Is the excavator out at another dig, or still on its way here?
  get away(){return !!site.away},set away(v){if(!rigged||!!site.away===!!v)return;site.away=v;paint()},carried,tick,begin,stop,pause,setSpeed,reset,heap,space,water,rest,get truck(){return hauler()},
  // Seconds the work has been held up by something standing in its way.
  get held(){const {job}=ridge;return Math.max(job&&!job.done?Math.max(job.held??0,job.machine.waited??job.machine.held??0):0,hauler()?.held??0)},
  // For the planner: can the truck do it, and how long is a trip?
  haulFor(plan,mode,dozer){
   // The heap may not grow into the rocks behind it.
   const grown=heapAt(heap.kg+plan.kg);if(mode==='out'&&clash(heapOf(grown,grown.r),scenery(site)))return null;
   const h=planHaul(soil,plan,mode,dozer);return h&&Object.assign(h,{minutes:tripMinutes(h),heap:heap.kg})},
  get site(){return site},get soil(){return soil},
  get world(){return world},
  get machine(){return machine},set machine(m){machine=site.dozer=m},
  get wrecks(){return wrecks},set wrecks(w){wrecks=site.wrecks=w},
  get boarding(){return !!hand&&!hand.inside&&hand.walking&&!ridge.job?.done},
  get edited(){return soil.revision>0||!!ridge.job||!!machine||!!wrecks},
  // Leave the original scenery alone until somebody has worked here.
  get shown(){return ridge.edited?site:null},
  get saving(){return !world.failed},
  // Everyone here moves on to other work close by. World metres.
  hand(){
   const all=[...gang?.hands??gang?.people??[],...hand&&!hand.away?[hand.person]:[],...spare.map(h=>h.person),...wheel&&!wheel.inside?[wheel.person]:[]];spare=[];hand=mate=wheel=null;truck=home?truck:null;for(let q;q=yard.take();)all.push(q);
   gang=null;if(!ridge.job||ridge.job.done)ridge.job=ridge.plan=null;want=undefined;settle();
   return all.map(p=>({x:p.x+x,z:p.z+z,yaw:p.yaw}));
  },
  // Somebody is here to drive the excavator. They ride in it from now on.
  get manned(){return !!hand&&!hand.away},
  // Which way the arm points before it starts.
  face(yaw){arm={yaw,radius:4.3,height:.9,curl:.4};if(ridge.job&&!ridge.job.done&&ridge.plan){const {plan,job}=ridge;if(!(job.moved>0))ridge.job=Object.assign(work(plan,null,[]),{paused:job.paused,stopped:job.stopped})}},
  // Whoever is to fetch the excavator walks off. True once they are out of sight.
  stroll(p,dt){
   if(!hand||hand.away)return false;if(hand.inside)return true;
   if(!hand.leaving){hand.leaving=true;hand.go(p)}
   hand.advance(dt);if(hand.walking){show();return false}hand.inside=true;show();return true;
  },
  board(){if(hand&&!hand.away)hand.inside=true;paint()},
  get empty(){return !ridge.keepOpen&&(!hand||hand.away)&&!wheel&&!gang?.people.length&&!spare.length&&!yard.people.length&&!yard.phase},
  // Somebody next door has dug on ground that is ours too.
  reread(){const saved=world.readGround(x0,z0,size),{cut,fill}=soil.layers;if(saved){cut.set(saved.cut);fill.set(saved.fill)}else{cut.fill(0);fill.fill(0)}soil.touch();written=soil.revision},
  // Save ground a machine has changed, unless a load is in the air.
  // Not when nothing has moved here: a dig next door may hold dirt it hasn't
  // written down yet, and would be set back to the last save.
  keep(){if((!ridge.job||ridge.job.done)&&(soil.revision!==written||world.get(key)))save()},
  settled:()=>world.flush()};

 ridge.ready=opening.then(async storage=>{
  if(home)world=createWorld(storage);
  if(!storage&&home)return;
  let saved,record;
  try{
   await world.load([...world.groundKeys(x0,z0,size),...water.keys(x0,z0),key,heapKey,armKey]);
   const a=world.get(armKey);if(a&&['yaw','radius','height','curl'].every(k=>finite(a[k])))arm=a;
   const left=home?world.get(heapKey)?.kg:0;if(finite(left)&&left>=0)heap.kg=left;
   saved=world.readGround(x0,z0,size);record=world.get(key);
  }catch(err){
   // Start fresh. Keep the damaged record until the player works here again.
   console.warn('Iron Ridge could not be restored',err);return;
  }
  if(saved){const {away}=site;soil=land(saved);site=lay(soil);site.away=away;water.reset();water.restore(world,x0,z0)}
  site.cleared=home&&heap.kg!==HEAP_KG;settle();
  if(record)try{resume(record)}catch(err){
   console.warn('The saved dig could not be resumed',err);ridge.job=ridge.plan=truck=null;settle();
  }
 }).catch(err=>console.warn('Saving is unavailable',err));

 function resume(r){
  const {plan:p}=r;
  if(p.fell&&!sound(p))throw Error('Damaged job');
  const raised=p.raise&&[p.level,p.source?.grown].every(finite)&&Array.isArray(p.source.pits)&&p.source.pits.every(q=>spot(q)&&finite(q.r)&&finite(q.depth)&&(q.side===undefined||finite(q.side)));
  if(p.raise&&!raised||!slope(p.finish)||p.clear&&!(Array.isArray(p.clear)&&p.clear.every(q=>spot(q)&&finite(q.yaw)))||[p.cuts,p.was].some(l=>l&&!(Array.isArray(l)&&l.every(q=>spot(q)&&finite(q.top))))||[p.bite,p.one,p.share,p.trim,p.sec,p.placed,r.spent,r.high].some(v=>v!==undefined&&!finite(v))||p.ramp&&(!slope(p.ramp)||!finite(p.bite)||!p.points.every(q=>finite(q.top)))||!Array.isArray(p.points)||!p.fell&&!p.points.length&&!p.cuts?.length||!p.points.every(q=>spot(q)&&(q.grade===undefined||finite(q.grade))&&(!p.steep||finite(q.top)))||
     !spot(p.to)||![p.kg,p.depth,p.radius,p.ft,r.moved,r.passes,p.crew?.minutes].every(finite)||p.haul&&(!spot(p.haul.stop)||!spot(p.haul.spot)||!r.truck||![p.haul.stop.yaw,p.haul.stop.turn,r.truck.time,r.truck.load].every(finite)))throw Error('Damaged job');
  if(![p.pair,p.single].every(way)||p.pit&&!hole(p.pit)||r.held!==undefined&&!finite(r.held))throw Error('Damaged job');
  if(r.people!==undefined&&!(Array.isArray(r.people)&&r.people.every(q=>spot(q)&&finite(q.load)&&q.load>=0)))throw Error('Damaged job');
  // A copy, because the job adds things to its plan that can't be saved.
  step={plan:structuredClone(p),moved:r.moved,passes:r.passes};
  ridge.plan=staffing(p);want=finite(r.want)?r.want:undefined;safe=true;ridge.speed=speeds[r.speed]?r.speed:1;
  ridge.job=work(p,r);ridge.job.paused=!!r.paused;if(finite(r.onward?.far)&&finite(r.onward.from))onward(r.onward);
  if(ridge.job.done)save();
  if(operated(p)){
   // With the excavator still on its way, they wait here on foot.
   hand=createHand(()=>soil,site.away?space.spot(standby):standby,space);hand.inside=!site.away;if(p.single&&ridge.job.dozer){mate=createHand(()=>soil,standby,space);mate.inside=mate.on=true}if(p.haul&&place?.hauler&&count()>1)place.hauler.manned=true;
  }
  show();
 }
 const hole=q=>spot(q)&&finite(q.r)&&finite(q.depth);
 const way=o=>!o||finite(o.crew?.minutes)&&Array.isArray(o.source?.pits)&&o.source.pits.every(hole)&&finite(o.source.grown)&&(!o.pit||hole(o.pit))&&[o.bite,o.one,o.placed,o.sec,o.share,o.trim].every(v=>v===undefined||finite(v));
 const slope=r=>!r||spot(r)&&[r.yaw,r.level,r.run].every(finite);
 const operated=p=>!p.fell&&(p.crew.name==='Bulldozer'||p.crew.name==='Excavator');
 function work(p,saved,about){
  if(p.fell)return startClearing(soil,p,saved&&{...saved.clearing,people:saved.people},space,about,{x,z,walls,...place.clearing});
  truck=p.haul?place?.hauler?borrowed():createHaul(soil,p,heap,saved?.truck,space):null;
  if(!p.raise)return startDig(soil,p,saved,truck,space,about);
  prepare(p,p.busy);
  if(p.finish&&ridge.rig)return startGraded(soil,p,ridge.rig,saved,truck,space);
  return p.crew.name==='Bulldozer'&&ridge.rig?startPush(soil,p,ridge.rig,saved,space):startFill(soil,p,saved,truck,space,about);
 }
 // The one truck there is, lent to this dig. It looks after itself.
 function borrowed(){
  const t=place.hauler;
  return {path:[],shovels:0,wanted:()=>0,more:()=>true,loading:false,home:true,save:{phase:'home',time:0,load:0},finish(){},advance(){},over:()=>false,
   get phase(){return t.phase},get load(){return t.load},get turns(){return t.turns},get held(){return t.held},get waiting(){return t.held>0},room:kg=>t.room(kg)&&near(t.at),add:kg=>t.add(kg),leave(){if(near(t.at))t.leave()},
   get pose(){const p=t.at;return p?{...p,x:p.x-x,z:p.z-z}:parked()}};
 }
 const near=p=>!!p&&Math.hypot(p.x-x,p.z-z)<9;
 // On their own, they get out of one and into the other. First they fold the
 // arm out of the truck's way.
 const lone=()=>!!place?.hauler&&!!ridge.plan?.haul&&!!ridge.job&&count()===1;
 // The dig is over, and there is still a load to tip.
 const last=t=>!!ridge.job?.done&&!t.idle&&(!!wheel||!!hand&&!hand.away);
 // Before the excavator can come over, only what is in the truck matters.
 const calls=t=>site.away?!t.idle:t.wanted;
 function turns(t){
  const {job,plan}=ridge;
  if(wheel?.inside&&!job.done&&!calls(t)&&t.parked()){
   const p=t.at,f=2.1;wheel.out(space.spot({x:p.x-x+.6*Math.sin(p.yaw)+f*Math.cos(p.yaw),z:p.z-z+.6*Math.cos(p.yaw)-f*Math.sin(p.yaw)}));t.manned=false;hand=wheel;wheel=null;hand.on=undefined;hand.go(door(plan));
  }else if(wheel&&!wheel.inside&&!hand&&!job.done&&!calls(t)){
   // It needed nobody after all.
   hand=wheel;wheel=null;hand.on=undefined;hand.go(door(plan));
  }else if(hand&&!hand.away&&!wheel&&calls(t)&&(job.done||!job.stopped)&&(job.done||site.away||hand.inside&&job.waiting&&job.machine.phase==='idle')){
   if(hand.inside)hand.out(space.spot({x:2.3,z:1.9}));wheel=hand;hand=null;wheel.on=false;
  }
 }
 // Somebody walks over to the truck when it stands still, gets in, and stays
 // in until the dirt is gone and it is back at its heap.
 function steer(left){
  const t=place?.hauler;if(!t)return false;
  const {job,plan}=ridge;if(lone()||last(t))turns(t);
  const need=!!plan?.haul&&!!job&&!job.done&&!job.stopped&&count()>1||!!wheel&&(lone()&&calls(t)&&!job.stopped||last(t));
  const door=f=>{const p=t.at;return {x:p.x-x+.6*Math.sin(p.yaw)+f*Math.cos(p.yaw),z:p.z-z+.6*Math.cos(p.yaw)-f*Math.sin(p.yaw)}};
  if(need&&!wheel){wheel=createHand(()=>soil,entry(bench(1)),space);if(t.manned)wheel.inside=true}
  if(!wheel)return false;
  if(wheel.inside){
   if(need||!t.parked()||job?.done&&!t.idle)return false;
   wheel.out(space.spot(door(2.1)));t.manned=wheel.on=false;wheel.go(bench(1),bench(1).yaw);return true;
  }
  if(need&&t.still&&!wheel.on){
   // Either door will do, whichever they can get to.
   const p=t.at,side=[2.1,-2.1].find(f=>space.stands(door(f))&&space.path(wheel.person,door(f)))??2.1;
   wheel.on=side;wheel.go(door(side),p.yaw-Math.sign(side)*Math.PI/2);
  }
  if(!need&&wheel.on){wheel.on=false;wheel.go(bench(1),bench(1).yaw)}
  if(!wheel.walking)return false;
  wheel.advance(left);if(wheel.on&&!wheel.walking){if(t.still&&Math.hypot(wheel.person.x-door(wheel.on).x,wheel.person.z-door(wheel.on).z)<1.6)t.manned=wheel.inside=true;else wheel.on=false}
  return true;
 }
 // Draw the site with nobody at work.
 function settle(){
  site.haul(hauler()?.pose??parked(),hauler()?.load??0,heap.kg,ridge.truckOut);
  site.pose({arm,bucket:0,fall:[]},[],yard.parts);
 }
 function show(){
  const {job}=ridge;arm=job.machine.arm;
  if(home&&(hauler()||heap.kg!==HEAP_KG))site.cleared=true;
  site.haul(hauler()?.pose??parked(),hauler()?.load??0,heap.kg,ridge.truckOut);
  site.pose(job.machine,job.done?[]:job.workers,[...[hand,mate,wheel].filter(onFoot).map(h=>h.person),...gang?.people??[],...spare.map(h=>h.person),...diggers(),...yard.parts]);
  if(job.parts&&!job.done)for(const p of job.parts())site.parts.push({...p,x:p.x+x,z:p.z+z});
 }
 let drew=false;
 const paint=()=>ridge.job?show():settle();
 // Called only between whole loads, when no soil is in a bucket or the air.
 function save(){
  // Without storage the ground is still written down for the digs next door.
  if(world.failed&&home)return;
  const {fill}=soil.layers,cut=home?soil.layers.cut.map((d,n)=>d-bed[n]):soil.layers.cut,{job,plan}=ridge;
  try{world.writeGround(x0,z0,size,cut,fill)}
  catch{world.clearGround(x0,z0,size);world.writeGround(x0,z0,size,cut,fill)}
  water.save(world,x0,z0);
  // Once the job is over, what is on the truck counts as back on the heap.
  const left=heap.kg+(leaving?.load??0)+(job?.done&&truck?truck.load:0);
  if(home&&(left!==HEAP_KG||world.get(heapKey)))world.set(heapKey,{kg:left});
  if(job&&home)world.set(armKey,{yaw:arm.yaw,radius:arm.radius,height:arm.height,curl:arm.curl});
  record(job,plan);written=soil.revision;ridge.saved?.();
 }
 let step,written=-1;
 function record(job,plan){
  if(!job||job.done){world.remove(key);return}
  const {points,to,kg,depth,radius,graded,crew,ft}=plan;
  step={plan:{points,to,kg,depth,radius,graded,crew:{...crew},ft},moved:job.moved,passes:job.passes};
  if(spot(plan.center))step.plan.center={x:plan.center.x,z:plan.center.z};
  // Dirt in people's hands is saved with the ground it came from.
  if(job.packers)step.people=job.packers.save;
  if(want!==undefined)step.want=want;
  if(job.onward)step.onward=job.onward;
  if(plan.raise){
   const {level,total,center,side,source:{pits,grown}}=plan;
   Object.assign(step.plan,{raise:true,level,total,center,source:{pits:pits.map(p=>({...p})),grown}});
   if(side!==undefined)step.plan.side=side;
   if(plan.steep)step.plan.steep=true;
   if(plan.cuts)step.plan.cuts=plan.cuts.map(({x,z,top})=>({x,z,top}));
   if(plan.clear)step.plan.clear=plan.clear;
   if(plan.easy)step.plan.easy=true;
   if(plan.bite)step.plan.bite=plan.bite;if(plan.one)step.plan.one=plan.one;
   if(plan.even)step.plan.even=true;
   if(plan.finish){step.plan.finish={...plan.finish};step.finishing=!!job.finishing}
   if(plan.ramp)Object.assign(step.plan,{ramp:{...plan.ramp},bite:plan.bite});
   if(plan.share!==undefined)step.plan.share=plan.share;
   if(plan.sec){step.plan.sec=plan.sec;step.plan.placed=plan.placed;step.spent=job.spent??0;if(job.high)step.high=job.high}
   if(plan.trim!==undefined)step.plan.trim=plan.trim;
   for(const k of ['pair','single','pit'])if(plan[k])step.plan[k]=structuredClone(plan[k]);
   // A load in the bucket goes back in the hole if the game closes now.
   if(job.aloft)step.held=job.aloft;
   if(plan.was)step.plan.was=plan.was;
   step.touching=!!job.touching;
  }
  if(plan.fell){for(const k of ['fell','by','stacks','from'])if(plan[k])step.plan[k]=structuredClone(plan[k]);step.clearing=structuredClone(job.save)}
  if(plan.haul){step.plan.haul={...plan.haul};step.truck=truck.save}
  note();
 }
 // Pausing or changing speed mid-load must not save a half-moved load.
 function note(){
  const {job,speed}=ridge;
  if(job&&!job.done&&step&&!world.failed)world.set(key,{...step,stopped:job.stopped,paused:!!job.paused,speed});
 }
 // `trial` is still working out how two people would do it. See rehearse().
 let trial=null;
 function begin(plan,rest=null){
  trial=rest;
  if(plan.crew.name==='Bulldozer')ridge.rig?.park();
  // Still on its way back from the last job.
  if(home&&truck&&(!truck.home||truck.load>1)){leaving=truck;leaving.finish()}
  arm={...space.arm};
  const mine=!!hand&&!hand.away,before=carried.length+(gang?.people.length??0)+[hand,mate].filter(h=>h&&!h.inside&&!h.away).length;
  want=undefined;safe=true;ridge.plan=staffing(plan);start(plan);
  // With a town to send people, nobody is here until they have come.
  if(ridge.managed){want=0;ridge.job.packers?.only(before);ridge.job.packers?.staff(0);if(hand&&!mine)hand.away=true;save()}
 }
 function start(plan){
  // Whoever is standing about picks up a shovel first.
  const about=[...[hand,mate].filter(h=>h&&!h.inside&&!h.away).map(h=>({...h.person,load:0,off:true})),...gang?.save??[],...carried.splice(0)].map(({x,z,yaw})=>({x,z,yaw,load:0,off:true}));
  ridge.job=work(plan,null,about);ridge.job.paused=false;gang=ridge.job.packers??gang;
  if(operated(plan)){
   if(!gang&&!hand&&about.length){const [first,...rest]=about;hand=createHand(()=>soil,first,space);spare=rest.map((q,i)=>{const h=createHand(()=>soil,q,space);h.go(bench(i+1),bench(i+1).yaw);return h})}
   hand??=createHand(()=>soil,gang?.release(true)??space.spot(standby),space);if(hand.inside)hand.out(space.spot(standby,hand.person));
   hand.go(door(plan));
  }else hand=mate=null;
  save();
  globalThis.navigator?.storage?.persist?.()?.catch?.(()=>{});
 }
 // Where to climb in.
 function door(plan){return !ridge.job?.touching&&(plan.crew.name==='Bulldozer'||ridge.job?.finishing)&&ridge.rig?ridge.rig.door():space.spot({x:2.3,z:1.9},hand?.person)}
 // How many people the job has now. The default is what the plan was made for.
 const count=()=>want??ridge.plan.crew.workers;
 // On foot at the site. Nobody stands there once the list has nobody here.
 const onFoot=h=>h&&!h.inside&&!h.away&&(h.walking||want!==0||!!ridge.job?.done);
 const short=()=>count()<ridge.plan.crew.fewest;
 // The town's list sends people or calls them away. Any number, at any time.
 // A load in hand is put down first, and a machine stops at a safe point.
 function staff(n){
  n=Math.max(0,Math.floor(n)||0);const {job,plan}=ridge;
  if(!job||job.done||n===want)return;
  want=n;
  // Before any dirt has moved, the crew can still pick other tools.
  const choice=n>0&&!job.stopped&&!(job.moved>1)&&(!job.passes||job.passes<2&&operated(plan)&&hand&&!hand.inside)&&!(job.packers?.load>0)&&plan.crew.pick(n);
  if(choice&&(choice.name!==plan.crew.name||!!choice.pair!==!!plan.single)){
   const paused=job.paused;change(choice);start(plan);ridge.job.paused=paused;
  }
  const {job:now}=ridge;
  if(now.packers&&!operated(plan))now.packers.staff(Math.min(n,Math.max(plan.crew.most,1)));
  else if(operated(plan)&&!short()&&hand&&!hand.inside){
   if(hand.away){hand.away=false;const {x,z,yaw}=entry(standby);Object.assign(hand.person,{x,z,yaw:yaw??standby.yaw})}
   hand.go(door(plan));
  }
  else if(operated(plan)&&short()&&hand&&!hand.inside)hand.go(standby,standby.yaw);
  // With a load on its way, the ground is only saved once that is down.
  if(now.packers||choice)save();else{if(step)step.want=want;note()}
 }
 // One of them goes home, from wherever they stand. Whoever has nothing to do
 // goes first. True when they ride.
 function leave(id,ride){
  const {job,plan}=ridge,over=!job||job.done;
  let from=yard.take()??spare.pop()?.person??gang?.release();
  if(!from&&mate&&(over||!mate.on)){from=mate.inside?space.spot({x:2.3,z:1.9}):mate.person;mate=null}
  if(!from&&wheel&&!wheel.inside&&(over||count()<2)){from=wheel.person;wheel=null}
  if(!from&&hand&&!hand.away&&!hand.inside&&(over||short())){from=hand.person;hand.away=true}
  const {x,z,yaw}=from??space.spot(standby),went=yard.leave(id,{x,z,yaw},ride);
  paint();return went;
 }
 // Other tools, or one machine instead of two, for the same piece of ground.
 function change(choice){
  const {plan}=ridge,was=plan.crew;
  if(plan.single)partWays(plan);if(choice.pair)pairUp(plan);else plan.crew=choice;
  plan.crew={...plan.crew};
  for(const k of ['fewest','most','pick','minutesFor','skills'])Object.defineProperty(plan.crew,k,Object.getOwnPropertyDescriptor(was,k));
  const tools=choice.name==='Shovels'||choice.name==='Hands'?[choice.name.toLowerCase()]:choice.pair?['bulldozer','excavator']:[choice.name.toLowerCase(),...choice.touch?['excavator']:[]];
  Object.defineProperty(plan.crew,'tools',{value:tools,enumerable:false});
 }
 // The share done carries on from where it was, whoever takes over.
 function onward(o){
  const {job,plan}=ridge;if(!o||job.progress!==undefined)return;
  job.onward=o;Object.defineProperty(job,'progress',{get:()=>o.far+(1-o.far)*Math.max(0,Math.min(1,(job.moved-o.from)/Math.max(1,plan.kg-o.from)))});
 }
 // One machine, or both at once? People come and go, so the crew goes over to
 // the other way of working at the next safe point, from the ground as it is.
 function regroup(){
  const {job,plan}=ridge;
  if(!plan.pair||job.touching||job.stopped||job.done||!operated(plan))return false;
  const choice=plan.crew.pick(Math.max(1,count())),far=Math.min(1,job.progress??job.moved/plan.kg);
  if(job.parting){if(!job.parted)return false}
  else{
   if(!!choice.pair===!!plan.single&&(count()||!plan.single)||far>.9)return false;
   if(choice.pair&&!hand?.inside)return false;
   if(plan.single){job.parting=plan.single.crew.name==='Excavator'?'home':'feed';return false}
  }
  const digging=plan.crew.name==='Excavator',home=job.parting==='home',next=home||job.parting?plan.crew.pick(1):choice,{paused}=job;
  if(job.parting)next.pair=false;
  arm={...space.arm};change(next);
  prepare(plan,plan.busy);
  ridge.job=work(plan,{passes:job.passes,high:job.high,spent:Math.min(.98,far/(plan.share??1))*(plan.sec??0)});ridge.job.paused=paused;onward({far,from:ridge.job.moved});
  if(digging){
   // Whoever digs stays put. The other one takes the bulldozer.
   if(mate?.inside)mate=null;
   const other=mate??createHand(()=>soil,entry(bench(0)),space);mate=hand;mate.on=true;hand=other;hand.on=undefined;ridge.rig.park();hand.go(ridge.rig.door());
  }else if(home){
   const out=hand;hand=mate;mate=out;mate.on=false;mate.out(ridge.rig.door());mate.go(bench(0),bench(0).yaw);
  }
  save();return true;
 }
 // Nobody to run the machine: the operator climbs out and waits at the side.
 function vacate(dt){
  if(hand?.inside){hand.out(door(ridge.plan));hand.go(standby,standby.yaw);save()}
  const driving=home&&truck&&['there','back','drop'].includes(truck.phase);if(driving)truck.advance(dt*speeds[ridge.speed]);
  const going=hand?.walking&&!hand.away;if(going)hand.advance(dt);if(going||driving)show();return !!(going||driving);
 }
 // The second person, for a job that ends with a trim in the excavator.
 function second(left){
  const {job,plan}=ridge,need=job.dozer&&!job.stopped&&(plan.single?!job.parted||!job.parting:plan.crew.touch&&count()>1);
  if(need&&!mate?.on&&safe){mate??=createHand(()=>soil,entry(bench(0)),space);mate.on=true;if(mate.inside)return false;mate.go(space.spot({x:2.3,z:1.9},mate.person))}
  if(!need&&mate?.on&&mate.inside&&safe){mate.on=false;mate.out(space.spot({x:2.3,z:1.9}));mate.go(bench(0),bench(0).yaw)}
  if(!mate||mate.inside)return false;
  const was=mate.walking;mate.advance(left);
  if(mate.on&&!mate.walking)mate.inside=true;
  return was;
 }
 function stop(){ridge.job.stopped=true;ridge.job.paused=false;note()}
 function pause(){ridge.job.paused=!ridge.job.paused;note()}
 function setSpeed(n){ridge.speed=n;note()}
 function reset(){
  const show=actors.dig===site;
  arm={...space.arm};ridge.job=ridge.plan=hand=mate=wheel=gang=truck=leaving=null;want=undefined;heap.kg=home?HEAP_KG:0;{const {away}=site;soil=land();site=lay(soil);site.away=away}water.reset();site.dozer=machine;
  if(show)actors.dig=site;
  if(!world.failed){world.clearGround(x0,z0,size);water.keys(x0,z0).forEach(world.remove);world.remove(key);world.remove(heapKey);world.remove(armKey)}
  settle();
 }
 // The work is finished. The truck still has to drive home and empty itself.
 function homeward(dt){
  const t=hauler();if(!t)return false;if(!home){truck=null;return false}
  t.finish();t.advance(dt);clock+=dt;
  if(t.home&&t.load<1){if(leaving)leaving=null;else truck=null}
  if(ridge.job)show();else settle();
  return true;
 }
 // Where people with shovels wait for the truck: by the heap, off its way.
 let asides=null;
 function clearOf(t){
  if(asides?.truck===t)return asides;
  const h=heapAt(heap.kg),path=t.path.filter((p,i)=>i%6===0).map(p=>vehicle('dumpTruck',p,'truck')),still=[...scenery(site),...heapOf(h,h.r)],found=[];found.truck=t;
  for(let r=h.r+1;r<11&&found.length<4;r+=.8)for(let i=0;i<20&&found.length<4;i++){
   const a=i*Math.PI/10,q={x:h.x+r*Math.sin(a),z:h.z+r*Math.cos(a),yaw:a+Math.PI},me=[{...person({...q,lift:0},'someone')[0],r:1}];
   if(!clash(me,still)&&!path.some(b=>clash(me,b))&&found.every(p=>Math.hypot(p.x-q.x,p.z-q.z)>1.4))found.push(q);
  }
  return asides=found;
 }
 // A job with the dump truck needs a driver, and people at the heap.
 function posts(){
  if(!home||!yard.idle)return;
  const t=hauler(),{job,plan}=ridge,p=t?.pose??parked(),side=f=>({x:p.x+.6*Math.sin(p.yaw)+f*Math.cos(p.yaw),z:p.z+.6*Math.cos(p.yaw)-f*Math.sin(p.yaw)});
  const close=!t||['home','load'].includes(t.phase),needed=plan?.haul&&job&&!job.done&&!job.stopped&&truck&&!leaving,work=[{...side(2.1),yaw:-Math.PI/2},...plan?.haul?.mode!=='in'?[]:close?loaders(0,heap.kg,4):clearOf(t)];
  yard.crew(needed?work.slice(0,Math.max(1,Math.min(5,count()-1))):null,{at:side(2.1),home:!t||t.home});
  yard.shovel(t?.loading&&loaders(0,heap.kg,4));
 }
 // The same steps run on and off screen, so returning never shows a guess.
 function tick(dt){
  const {job}=ridge;posts();
  for(const h of spare)if(h.walking&&!job?.paused){h.advance(dt*speeds[ridge.speed]);if(job)show()}
  // Nobody starts before the excavator is here.
  if((rigged&&site.away||ridge.lent)&&job&&!job.done&&operated(ridge.plan)){if(job.stopped&&!hand?.inside)job.done=true;if(!steer(dt*speeds[ridge.speed]))return false;show();return true}
  if(trial){const since=performance.now();do if(!job||job.done||trial.advance(1)){trial=null;break}while(performance.now()-since<4)}
  // Nor before the truck is back, when it is wanted here.
  if(home&&ridge.truckOut&&job&&!job.done&&ridge.plan.haul)return false;
  let left=dt*speeds[ridge.speed];
  if(!job)return homeward(left);
  if(job.paused)return false;
  gang=job.packers??gang;const strolling=!!gang?.walking;
  // They come and go while the operator does.
  if(strolling&&(gang.leaving||hand&&!hand.inside))gang.advance(job.done?dt:left);
  if(steer(job.done?dt:left)&&(!hand||hand.inside||job.done))show();
  // One person can't do both at once.
  if(wheel&&lone()&&!job.done&&!job.stopped){show();return true}
  // The last truck clears out before anyone starts.
  if(leaving){homeward(left);if(leaving&&Math.hypot(leaving.pose.x,leaving.pose.z)<14&&!(leaving.held>6))return true}
  const moving=operated(ridge.plan)&&second(job.done?dt:left);
  if(hand&&!hand.inside){
   if(job.done){
    const driving=homeward(left);
    if(!hand.walking){if(strolling||moving)show();return driving||strolling||moving}
    hand.advance(dt);show();return true;
   }
   if(job.stopped)hand.go({x:hand.person.x,z:hand.person.z});
   const need=hand.walking;hand.advance(left);show();
   if(hand.walking)return true;
   // Nobody to take it. Whoever called for the job has sent no one yet.
   if(short()&&!job.stopped)return strolling||moving;
   hand.inside=true;if(need&&!job.stopped){show();return true}
  }
  if(job.done){if(strolling||moving)show();return homeward(left)||strolling||moving}
  if(operated(ridge.plan)&&safe&&!moving&&regroup())return true;
  if(operated(ridge.plan)&&short()&&safe&&!job.stopped&&!ridge.plan.single)return vacate(dt);
  // Nothing heavy moves until the second person is in, or out of the way.
  if(moving){show();if(job.dozer)return true}
  // Nothing heavy starts until the people who packed are out of its way.
  if(gang?.leaving&&gang.walking&&gang.gone<60){show();return true}
  // A sliver of a step would pass for progress and reset every wait.
  while(left>1e-6&&!job.done){
   const delta=Math.min(.12,left),before=job.turn??job.moved;
   // People who came here drive it and fill it. Otherwise it is taken as read.
   const stage=truck?.turns;if(!leaving&&truck){truck.shovels=yard.idle?Math.min(4,yard.loading):shovels();if(!yard.idle||yard.driver)truck.advance(delta)}clock+=delta;
   job.advance(delta);left-=delta;due||=(job.turn??job.moved)!==before;
   // A load is never cut off halfway out of the bucket.
   const full=!job.packers&&job.aloft===undefined&&job.machine.bucket+job.machine.air>0;safe=due&&!full;
   // Out of one machine and across to the next.
   if(job.swap){
    job.swap=false;
    // Somebody is already sitting in the excavator. They take over.
    if(job.touching&&mate?.on&&mate.inside){
     const out=hand;hand=mate;mate=out;mate.on=false;mate.out(ridge.rig.door());mate.go(bench(0),bench(0).yaw);save();break;
    }
    const seat=space.spot({x:2.3,z:1.9},hand?.person),from=job.touching?ridge.rig.door():seat;if(!job.touching)ridge.rig.park();
    hand??=createHand(()=>soil,from,space);hand.out(from);hand.go(door(ridge.plan));save();break;
   }
   // With the bucket empty, every stop the truck makes is safe to save.
   if(safe||job.done||job.waiting&&truck.turns!==stage)save();
   if(!full)due=false;
   if(safe&&operated(ridge.plan)&&(short()||job.parting||ridge.plan.pair&&count()>1!==!!ridge.plan.single||job.dozer&&ridge.plan.crew.touch&&count()>1!==!!mate?.on))break;
  }
  if(job.done&&hand){hand.out(door(ridge.plan));hand.go(standby,standby.yaw)}
  show();
  return true;
 }
 // Water keeps running with or without a job, on the same clock.
 const crew=ridge.tick;let unsaved=0;
 ridge.tick=(dt,budget)=>{
  const flowing=water.tick(soil,dt*speeds[ridge.speed],budget);
  if(flowing&&soil.revision)unsaved+=dt;
  if(unsaved>20||unsaved&&water.asleep)rest();
  return crew(dt);
 };
 // Between loads the crew saves the water. After that it saves itself.
 function rest(){unsaved=0;if(!world.failed&&soil.revision)water.save(world,x0,z0)}
 return ridge;
}
export const ridge=createWorksite();
