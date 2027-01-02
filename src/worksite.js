import {actors} from './driver.js';
import {digSite,x,z} from './dig-site.js';
import {createSoil} from './soil.js';
import {startDig} from './earthwork.js';
import {prepare,startFill,startGraded,startPush} from './raise.js';
import {createHand,standby} from './crew-walk.js';
import {CLIMB,overhead,armAt,clash,freeSpot,heapAt,heapOf,person,scenery,vehicle,walkPath,depth} from './solids.js';
import {createHaul,loaders,parked,planHaul,tripMinutes,HEAP_KG} from './haul-truck.js';
import {createWorld,openStorage,nodeAt} from './world-save.js';
import {bed,createRidgeWater,fixtures} from './ridge-water.js';

// Iron Ridge belongs to the world. The editor plans and watches the work,
// but the ground, the piles and the crew carry on without it.
const key='work/iron-ridge',heapKey='thing/iron-ridge-heap',armKey='thing/iron-ridge-digger';
const finite=Number.isFinite;
const spot=p=>!!p&&finite(p.x)&&finite(p.z);

export const speeds=[1,4,12,48];
export function createWorksite(opening=openStorage()){
 // The creek bed is part of the original map, so the save never holds it.
 const water=createRidgeWater();
 const land=saved=>{const soil=createSoil(saved);bed.forEach((d,n)=>{soil.layers.cut[n]+=d});return soil};
 const lay=soil=>Object.assign(digSite(soil),{water});
 let world=createWorld(),soil=land(),site=lay(soil);
 const size=soil.size,x0=nodeAt(x)-(size-1)/2,z0=nodeAt(z)-(size-1)/2;
 // A machine parked here is drawn with the site. See ridge-dozer.js.
 let machine=null;
 // The character running the machine, once there has been a job for them.
 let hand=null;
 // The people packing dirt. They stay about when the job is over.
 let gang=null;
 // The spoil heap across the road, and the truck while a job needs it.
 const heap={kg:HEAP_KG};
 let truck=null,clock=0;
 // The last job's truck, still on its way home when a new job starts.
 let leaving=null,arm={yaw:-1.4,radius:4.3,height:.35,curl:.29},still=null,stillKey='';
 const hauler=()=>leaving??truck;
 // Everything solid here that can move or be moved, at this moment. Rocks,
 // trees and parked vehicles are in scenery().
 function movers(){
  const {job}=ridge,a=ridge.job?.machine?.arm??arm,k=a.yaw+','+a.radius+','+a.height+','+a.curl;
  if(k!==stillKey){stillKey=k;still=armAt(a)}
  const h=heapAt(heap.kg),list=[...still,...vehicle('dumpTruck',hauler()?.pose??parked(),'truck'),...heapOf(h,h.r)];
  if(machine?.pose){const p=machine.pose;list.push(...vehicle('bulldozer',{...p,x:p.x-x,z:p.z-z}))}
  if(hand&&!hand.inside)list.push(...person(hand.person));
  for(const p of [...job&&!job.done?job.workers:[],...gang?.people??[]])list.push(...person(p));
  if(hauler()?.loading)loaders(clock,heap.kg).forEach((p,i)=>list.push(...person(p,'loader'+i)));
  const p=actors.person;if(p&&actors.dig===site)list.push(...person({x:p.x-x,z:p.z-z,lift:p.lift},'player'));
  return list;
 }
 // The bulldozer can't stop dead, so everyone else leaves it a margin.
 const give=(list,k)=>list.map(s=>s.of==='bulldozer'?{...s,w:s.w+k,d:s.d+k}:s);
 const things=of=>movers().filter(s=>s.of!==of&&typeof s.of==='string');
 const space={movers,get gang(){return gang?.people.map(p=>({x:p.x,z:p.z,yaw:p.yaw}))},get arm(){return ridge.job?.machine?.arm??arm},
  // May it move from here to there? Never further into anything.
  free(now,next){
   const of=next[0].of,all=movers().filter(s=>s.of!==of),me=next[0],others=give(me.who?[...overhead(all),...scenery(site).filter(s=>Math.hypot(s.x-me.x,s.z-me.z)<(s.r??5)+1)]:all,.15),d=clash(next,others)?.depth??0;
   return d<=.02||d<=(clash(now,others)?.depth??0)+1e-9;
  },
  near:(p,r,of)=>movers().some(s=>s.of!==of&&s.of!=='heap'&&s.of!=='excavator'&&depth({x:p.x,z:p.z,r,lo:0,hi:2},s)>0),
  swing(was,next){
   const others=give(movers().filter(s=>s.of!=='excavator'&&Math.hypot(s.x,s.z)<14),.4).map(s=>s.who?{...s,hi:9}:s.of==='bulldozer'?{...s,hi:s.hi+CLIMB}:s);
   if(!others.length)return true;
   const d=clash(armAt(next).slice(1),others)?.depth??0;return d<=.02||d<=(clash(armAt(was).slice(1),others)?.depth??0)+1e-9;
  },
  step(p,q){return space.free(person(p,p),person(q,p))},
  // Would a person fit here, leaving other people out of it?
  stands:p=>!clash(person({...p,lift:0},'someone'),give(overhead(things()),.15),.01),
  // Nor wait in the corner behind a headwall, where the arm can pin them.
  room(p){return fixtures.every(s=>Math.hypot(s.x-p.x,s.z-p.z)>1.9)&&space.stands(p)},
  crew(people,from,to,loaded){
   const others=give(overhead(movers().filter(s=>!people.includes(s.of))),.15),was=clash(people.flatMap(p=>person(p)),others)?.depth??0;
   for(const p of people)p.pose(to,loaded);
   const d=clash(people.flatMap(p=>person(p)),others)?.depth??0;
   if(d<=.02||d<=was+1e-9)return true;
   for(const p of people)p.pose(from,loaded);
   return false;
  },
  spot(p,self){
   const others=[...give(overhead(movers().filter(s=>s.of!==self)),.2),...scenery(site)];
   return freeSpot(q=>person({...q,lift:0},self??'someone'),p,others,{step:.3,ok:q=>Math.abs(soil.height(q.x,q.z))<.6})??p;
  },
  path:(a,b)=>walkPath(a,b,[...give(overhead(movers().filter(s=>s.of!==a)),.17),...scenery(site).map(s=>s.r?{...s,r:s.r+.15}:s)])};
 // rig is the bulldozer, set by ridge-dozer.js. watched is set by main.js.
 const ridge={rig:null,watched:false,job:null,plan:null,speed:1,tick,begin,stop,pause,setSpeed,reset,heap,space,water,rest,get truck(){return hauler()},
  // Seconds the work has been held up by something standing in its way.
  get held(){const {job}=ridge;return Math.max(job&&!job.done?Math.max(job.held??0,job.machine.held??0):0,hauler()?.held??0)},
  // For the planner: can the truck do it, and how long is a trip?
  haulFor(plan,mode,dozer){
   // The heap may not grow into the rocks behind it.
   const grown=heapAt(heap.kg+plan.kg);if(mode==='out'&&clash(heapOf(grown,grown.r),scenery(site)))return null;
   const h=planHaul(soil,plan,mode,dozer);return h&&Object.assign(h,{minutes:tripMinutes(h),heap:heap.kg})},
  get site(){return site},get soil(){return soil},
  get world(){return world},
  get machine(){return machine},set machine(m){machine=site.dozer=m},
  get boarding(){return !!hand&&!hand.inside&&hand.walking&&!ridge.job?.done},
  get edited(){return soil.revision>0||!!ridge.job||!!machine},
  // Leave the original scenery alone until somebody has worked here.
  get shown(){return ridge.edited?site:null},
  get saving(){return !world.failed},
  // Save ground a machine has changed, unless a load is in the air.
  keep(){if(!ridge.job||ridge.job.done)save()},
  settled:()=>world.flush()};

 ridge.ready=opening.then(async storage=>{
  world=createWorld(storage);
  if(!storage)return;
  let saved,record;
  try{
   await world.load([...world.groundKeys(x0,z0,size),...water.keys(x0,z0),key,heapKey,armKey]);
   const a=world.get(armKey);if(a&&['yaw','radius','height','curl'].every(k=>finite(a[k])))arm=a;
   const left=world.get(heapKey)?.kg;if(finite(left)&&left>=0)heap.kg=left;
   saved=world.readGround(x0,z0,size);record=world.get(key);
  }catch(err){
   // Start fresh. Keep the damaged record until the player works here again.
   console.warn('Iron Ridge could not be restored',err);return;
  }
  if(saved){soil=land(saved);site=lay(soil);water.reset();water.restore(world,x0,z0)}
  site.cleared=heap.kg!==HEAP_KG;settle();
  if(record)try{resume(record)}catch(err){
   console.warn('The saved dig could not be resumed',err);ridge.job=ridge.plan=truck=null;settle();
  }
 }).catch(err=>console.warn('Saving is unavailable',err));

 function resume(r){
  const {plan:p}=r;
  const raised=p.raise&&[p.level,p.source?.grown].every(finite)&&Array.isArray(p.source.pits)&&p.source.pits.every(q=>spot(q)&&finite(q.r)&&finite(q.depth)&&(q.side===undefined||finite(q.side)));
  if(p.raise&&!raised||!slope(p.finish)||p.clear&&!(Array.isArray(p.clear)&&p.clear.every(q=>spot(q)&&finite(q.yaw)))||[p.cuts,p.was].some(l=>l&&!(Array.isArray(l)&&l.every(q=>spot(q)&&finite(q.top))))||[p.bite,p.one,p.share,p.trim,p.sec,p.placed,r.spent,r.high].some(v=>v!==undefined&&!finite(v))||p.ramp&&(!slope(p.ramp)||!finite(p.bite)||!p.points.every(q=>finite(q.top)))||!Array.isArray(p.points)||!p.points.length&&!p.cuts?.length||!p.points.every(q=>spot(q)&&(q.grade===undefined||finite(q.grade))&&(!p.steep||finite(q.top)))||
     !spot(p.to)||![p.kg,p.depth,p.radius,p.ft,r.moved,r.passes,p.crew?.minutes].every(finite)||p.haul&&(!spot(p.haul.stop)||!spot(p.haul.spot)||!r.truck||![p.haul.stop.yaw,p.haul.stop.turn,r.truck.time,r.truck.load].every(finite)))throw Error('Damaged job');
  step={plan:p,moved:r.moved,passes:r.passes};
  ridge.plan=p;ridge.speed=speeds[r.speed]?r.speed:1;
  ridge.job=work(p,r);ridge.job.paused=!!r.paused;
  if(ridge.job.done)save();
  if(operated(p)){hand=createHand(()=>soil,standby,space);hand.inside=true}
  show();
 }
 const slope=r=>!r||spot(r)&&[r.yaw,r.level,r.run].every(finite);
 const operated=p=>p.crew.name==='Bulldozer'||p.crew.name==='Excavator';
 function work(p,saved){
  truck=p.haul?createHaul(soil,p,heap,saved?.truck,space):null;
  if(!p.raise)return startDig(soil,p,saved,truck,space);
  prepare(p,p.busy);
  if(p.finish&&ridge.rig)return startGraded(soil,p,ridge.rig,saved,truck,space);
  return p.crew.name==='Bulldozer'&&ridge.rig?startPush(soil,p,ridge.rig,saved,space):startFill(soil,p,saved,truck,space);
 }
 // Draw the site with nobody at work.
 function settle(){
  site.haul(hauler()?.pose??parked(),hauler()?.load??0,heap.kg);
  site.pose({arm,bucket:0,fall:[]});
 }
 function show(){
  const {job}=ridge;arm=job.machine.arm;
  if(hauler()||heap.kg!==HEAP_KG)site.cleared=true;
  site.haul(hauler()?.pose??parked(),hauler()?.load??0,heap.kg);
  site.pose(job.machine,job.done?[]:job.workers,[...hand&&!hand.inside?[hand.person]:[],...gang?.people??[],...hauler()?.loading?loaders(clock,heap.kg):[]]);
 }
 // Called only between whole loads, when no soil is in a bucket or the air.
 function save(){
  if(world.failed)return;
  const {fill}=soil.layers,cut=soil.layers.cut.map((d,n)=>d-bed[n]),{job,plan}=ridge;
  try{world.writeGround(x0,z0,size,cut,fill)}
  catch{world.clearGround(x0,z0,size);world.writeGround(x0,z0,size,cut,fill)}
  water.save(world,x0,z0);
  // Once the job is over, what is on the truck counts as back on the heap.
  const left=heap.kg+(leaving?.load??0)+(job?.done&&truck?truck.load:0);
  if(left!==HEAP_KG||world.get(heapKey))world.set(heapKey,{kg:left});
  if(job)world.set(armKey,{yaw:arm.yaw,radius:arm.radius,height:arm.height,curl:arm.curl});
  record(job,plan);
 }
 let step;
 function record(job,plan){
  if(!job||job.done){world.remove(key);return}
  const {points,to,kg,depth,radius,graded,crew,ft}=plan;
  step={plan:{points,to,kg,depth,radius,graded,crew,ft},moved:job.moved,passes:job.passes};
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
   if(plan.was)step.plan.was=plan.was;
   step.touching=!!job.touching;
  }
  if(plan.haul){step.plan.haul={...plan.haul};step.truck=truck.save}
  note();
 }
 // Pausing or changing speed mid-load must not save a half-moved load.
 function note(){
  const {job,speed}=ridge;
  if(job&&!job.done&&step&&!world.failed)world.set(key,{...step,stopped:job.stopped,paused:!!job.paused,speed});
 }
 function begin(plan){
  if(plan.crew.name==='Bulldozer')ridge.rig?.park();
  // Still on its way back from the last job.
  if(truck&&(!truck.home||truck.load>1)){leaving=truck;leaving.finish()}
  arm={...space.arm};
  ridge.plan=plan;ridge.job=work(plan);ridge.job.paused=false;gang=ridge.job.packers??gang;
  if(operated(plan)){
   hand??=createHand(()=>soil,space.spot(standby),space);if(hand.inside)hand.out(space.spot(standby,hand.person));
   hand.go(door(plan));
  }else hand=null;
  save();
  globalThis.navigator?.storage?.persist?.()?.catch?.(()=>{});
 }
 // Where to climb in.
 function door(plan){return !ridge.job?.touching&&(plan.crew.name==='Bulldozer'||ridge.job?.finishing)&&ridge.rig?ridge.rig.door():space.spot({x:2.3,z:1.9},hand?.person)}
 function stop(){ridge.job.stopped=true;ridge.job.paused=false;note()}
 function pause(){ridge.job.paused=!ridge.job.paused;note()}
 function setSpeed(n){ridge.speed=n;note()}
 function reset(){
  const show=actors.dig===site;
  arm={...space.arm};ridge.job=ridge.plan=hand=gang=truck=leaving=null;heap.kg=HEAP_KG;soil=land();site=lay(soil);water.reset();site.dozer=machine;
  if(show)actors.dig=site;
  if(!world.failed){world.clearGround(x0,z0,size);water.keys(x0,z0).forEach(world.remove);world.remove(key);world.remove(heapKey);world.remove(armKey)}
  settle();
 }
 // The work is finished. The truck still has to drive home and empty itself.
 function homeward(dt){
  const t=hauler();if(!t)return false;
  t.finish();t.advance(dt);clock+=dt;
  if(t.home&&t.load<1){if(leaving)leaving=null;else truck=null}
  if(ridge.job)show();else settle();
  return true;
 }
 // The same steps run on and off screen, so returning never shows a guess.
 function tick(dt){
  const {job}=ridge;
  let left=dt*speeds[ridge.speed];
  if(!job)return homeward(left);
  if(job.paused)return false;
  gang=job.packers??gang;const strolling=!!gang?.walking;
  // They come and go while the operator does.
  if(strolling&&(gang.leaving||hand&&!hand.inside))gang.advance(job.done?dt:left);
  // The last truck clears out before anyone starts.
  if(leaving){homeward(left);if(leaving&&Math.hypot(leaving.pose.x,leaving.pose.z)<14)return true}
  if(hand&&!hand.inside){
   if(job.done){
    const driving=homeward(left);
    if(!hand.walking){if(strolling)show();return driving||strolling}
    hand.advance(dt);show();return true;
   }
   if(job.stopped)hand.go({x:hand.person.x,z:hand.person.z});
   const need=hand.walking;hand.advance(left);show();
   if(hand.walking)return true;
   hand.inside=true;if(need&&!job.stopped){show();return true}
  }
  if(job.done){if(strolling)show();return homeward(left)||strolling}
  // Nothing heavy starts until the people who packed are out of its way.
  if(gang?.leaving&&gang.walking&&gang.gone<60){show();return true}
  // A sliver of a step would pass for progress and reset every wait.
  while(left>1e-6&&!job.done){
   const delta=Math.min(.12,left),before=job.turn??job.moved;
   const stage=truck?.turns;if(!leaving)truck?.advance(delta);clock+=delta;
   job.advance(delta);left-=delta;
   // Out of one machine and across to the next.
   if(job.swap){
    job.swap=false;const seat=space.spot({x:2.3,z:1.9},hand?.person),from=job.touching?ridge.rig.door():seat;if(!job.touching)ridge.rig.park();
    hand??=createHand(()=>soil,from,space);hand.out(from);hand.go(door(ridge.plan));save();break;
   }
   // With the bucket empty, every stop the truck makes is safe to save.
   if((job.turn??job.moved)!==before||job.done||job.waiting&&truck.turns!==stage)save();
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
