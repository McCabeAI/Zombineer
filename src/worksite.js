import {actors} from './driver.js';
import {digSite,x,z} from './dig-site.js';
import {createSoil} from './soil.js';
import {startDig} from './earthwork.js';
import {prepare,startFill,startPush} from './raise.js';
import {createHand,standby} from './crew-walk.js';
import {createHaul,loaders,parked,heapAt,planHaul,tripMinutes,HEAP_KG} from './haul-truck.js';
import {createWorld,openStorage,nodeAt} from './world-save.js';

// Iron Ridge belongs to the world. The editor plans and watches the work,
// but the ground, the piles and the crew carry on without it.
const key='work/iron-ridge',heapKey='thing/iron-ridge-heap';
const finite=Number.isFinite;
const spot=p=>!!p&&finite(p.x)&&finite(p.z);

export const speeds=[1,4,12,48];
export function createWorksite(opening=openStorage()){
 let world=createWorld(),soil=createSoil(),site=digSite(soil);
 const size=soil.size,x0=nodeAt(x)-(size-1)/2,z0=nodeAt(z)-(size-1)/2;
 // A machine parked here is drawn with the site. See ridge-dozer.js.
 let machine=null;
 // The character running the machine, once there has been a job for them.
 let hand=null;
 // The spoil heap across the road, and the truck while a job needs it.
 const heap={kg:HEAP_KG};
 let truck=null,clock=0;
 // rig is the bulldozer, set by ridge-dozer.js. watched is set by main.js.
 const ridge={rig:null,watched:false,job:null,plan:null,speed:1,tick,begin,stop,pause,setSpeed,reset,heap,get truck(){return truck},
  // For the planner: can the truck do it, and how long is a trip?
  haulFor(plan,mode,dozer){const h=planHaul(soil,plan,mode,dozer);return h&&Object.assign(h,{minutes:tripMinutes(h),heap:heap.kg})},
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
   await world.load([...world.groundKeys(x0,z0,size),key,heapKey]);
   const left=world.get(heapKey)?.kg;if(finite(left)&&left>=0)heap.kg=left;
   saved=world.readGround(x0,z0,size);record=world.get(key);
  }catch(err){
   // Start fresh. Keep the damaged record until the player works here again.
   console.warn('Iron Ridge could not be restored',err);return;
  }
  if(saved){soil=createSoil(saved);site=digSite(soil)}
  site.cleared=heap.kg!==HEAP_KG;site.haul(parked(),0,heapAt,heap.kg);
  if(record)try{resume(record)}catch(err){
   console.warn('The saved dig could not be resumed',err);ridge.job=ridge.plan=truck=null;
  }
 }).catch(err=>console.warn('Saving is unavailable',err));

 function resume(r){
  const {plan:p}=r;
  const raised=p.raise&&[p.level,p.source?.grown].every(finite)&&Array.isArray(p.source.pits)&&p.source.pits.length&&p.source.pits.every(q=>spot(q)&&finite(q.r)&&finite(q.depth)&&(q.side===undefined||finite(q.side)));
  if(p.raise&&!raised||!Array.isArray(p.points)||!p.points.length||!p.points.every(q=>spot(q)&&(q.grade===undefined||finite(q.grade))&&(!p.steep||finite(q.top)))||
     !spot(p.to)||![p.kg,p.depth,p.radius,p.ft,r.moved,r.passes,p.crew?.minutes].every(finite)||p.haul&&(!spot(p.haul.stop)||!spot(p.haul.spot)||!r.truck||![p.haul.stop.yaw,p.haul.stop.turn,r.truck.time,r.truck.load].every(finite)))throw Error('Damaged job');
  step={plan:p,moved:r.moved,passes:r.passes};
  ridge.plan=p;ridge.speed=speeds[r.speed]?r.speed:1;
  ridge.job=work(p,r);ridge.job.paused=!!r.paused;
  if(ridge.job.done)save();
  if(operated(p)){hand=createHand(()=>soil);hand.inside=true}
  show();
 }
 const operated=p=>p.crew.name==='Bulldozer'||p.crew.name==='Excavator';
 function work(p,saved){
  truck=p.haul?createHaul(soil,p,heap,saved?.truck):null;
  if(!p.raise)return startDig(soil,p,saved,truck);
  prepare(p,p.busy);
  return p.crew.name==='Bulldozer'&&ridge.rig?startPush(soil,p,ridge.rig,saved):startFill(soil,p,saved,truck);
 }
 function show(){
  const {job}=ridge;
  if(truck||heap.kg!==HEAP_KG)site.cleared=true;
  site.haul(truck?.pose??parked(),truck?.load??0,heapAt,heap.kg);
  site.pose(job.machine,job.done?[]:job.workers,[...hand&&!hand.inside?[hand.person]:[],...job.done?[]:job.helpers??[],...truck?.loading?loaders(clock):[]]);
 }
 // Called only between whole loads, when no soil is in a bucket or the air.
 function save(){
  if(world.failed)return;
  const {cut,fill}=soil.layers,{job,plan}=ridge;
  try{world.writeGround(x0,z0,size,cut,fill)}
  catch{world.clearGround(x0,z0,size);world.writeGround(x0,z0,size,cut,fill)}
  // Once the job is over, what is on the truck counts as back on the heap.
  const left=heap.kg+(job?.done&&truck?truck.load:0);
  if(left!==HEAP_KG||world.get(heapKey))world.set(heapKey,{kg:left});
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
  // Still on its way back from the last job.
  if(truck){heap.kg+=truck.load;truck=null}
  ridge.plan=plan;ridge.job=work(plan);ridge.job.paused=false;
  if(operated(plan)){
   hand??=createHand(()=>soil);if(hand.inside)hand.out(standby);
   hand.go(door(plan));
  }else hand=null;
  save();
  globalThis.navigator?.storage?.persist?.()?.catch?.(()=>{});
 }
 // Where to climb in.
 function door(plan){return plan.crew.name==='Bulldozer'&&ridge.rig?ridge.rig.door():{x:2.1,z:1.5}}
 function stop(){ridge.job.stopped=true;ridge.job.paused=false;note()}
 function pause(){ridge.job.paused=!ridge.job.paused;note()}
 function setSpeed(n){ridge.speed=n;note()}
 function reset(){
  const show=actors.dig===site;
  ridge.job=ridge.plan=hand=truck=null;heap.kg=HEAP_KG;soil=createSoil();site=digSite(soil);site.dozer=machine;
  if(show)actors.dig=site;
  if(!world.failed){world.clearGround(x0,z0,size);world.remove(key);world.remove(heapKey)}
  site.haul(parked(),0,heapAt,heap.kg);
 }
 // The work is finished. The truck still has to drive home and empty itself.
 function homeward(dt){
  if(!truck)return false;
  truck.finish();truck.advance(dt);clock+=dt;
  if(ridge.job)show();else site.haul(truck.pose,truck.load,heapAt,heap.kg);
  if(truck.home&&truck.load<1)truck=null;
  return true;
 }
 // The same steps run on and off screen, so returning never shows a guess.
 function tick(dt){
  const {job}=ridge;
  let left=dt*speeds[ridge.speed];
  if(!job)return homeward(left);
  if(job.paused)return false;
  if(hand&&!hand.inside){
   if(job.done){
    const driving=homeward(left);
    if(!hand.walking)return driving;
    hand.advance(dt);show();return true;
   }
   if(job.stopped)hand.go({x:hand.person.x,z:hand.person.z});
   const need=hand.walking;hand.advance(left);show();
   if(hand.walking)return true;
   hand.inside=true;if(need&&!job.stopped){show();return true}
  }
  if(job.done)return homeward(left);
  while(left>0&&!job.done){
   const delta=Math.min(.12,left),before=job.turn??job.moved;
   const stage=truck?.turns;truck?.advance(delta);clock+=delta;
   job.advance(delta);left-=delta;
   // With the bucket empty, every stop the truck makes is safe to save.
   if((job.turn??job.moved)!==before||job.done||job.waiting&&truck.turns!==stage)save();
  }
  if(job.done&&hand){hand.out(door(ridge.plan));hand.go(standby,standby.yaw)}
  show();
  return true;
 }
 return ridge;
}
export const ridge=createWorksite();
