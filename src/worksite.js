import {actors} from './driver.js';
import {digSite,x,z} from './dig-site.js';
import {createSoil} from './soil.js';
import {startDig} from './earthwork.js';
import {createWorld,openStorage,nodeAt} from './world-save.js';

// Iron Ridge belongs to the world. The editor plans and watches the work,
// but the ground, the piles and the crew carry on without it.
const key='work/iron-ridge';
const finite=Number.isFinite;
const spot=p=>!!p&&finite(p.x)&&finite(p.z);

export const speeds=[1,4,12,48];
export function createWorksite(opening=openStorage()){
 let world=createWorld(),soil=createSoil(),site=digSite(soil);
 const size=soil.size,x0=nodeAt(x)-(size-1)/2,z0=nodeAt(z)-(size-1)/2;
 // A machine parked here is drawn with the site. See ridge-dozer.js.
 let machine=null;
 const ridge={job:null,plan:null,speed:1,tick,begin,stop,pause,setSpeed,reset,
  get site(){return site},get soil(){return soil},
  get world(){return world},
  get machine(){return machine},set machine(m){machine=site.dozer=m},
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
   await world.load([...world.groundKeys(x0,z0,size),key]);
   saved=world.readGround(x0,z0,size);record=world.get(key);
  }catch(err){
   // Start fresh. Keep the damaged record until the player works here again.
   console.warn('Iron Ridge could not be restored',err);return;
  }
  if(saved){soil=createSoil(saved);site=digSite(soil)}
  if(record)try{resume(record)}catch(err){
   console.warn('The saved dig could not be resumed',err);ridge.job=ridge.plan=null;
  }
 }).catch(err=>console.warn('Saving is unavailable',err));

 function resume(r){
  const {plan:p}=r;
  if(!Array.isArray(p.points)||!p.points.length||!p.points.every(q=>spot(q)&&(q.grade===undefined||finite(q.grade)))||
     !spot(p.to)||![p.kg,p.depth,p.radius,p.ft,r.moved,r.passes,p.crew?.minutes].every(finite))throw Error('Damaged job');
  step={plan:p,moved:r.moved,passes:r.passes};
  ridge.plan=p;ridge.speed=speeds[r.speed]?r.speed:1;
  ridge.job=startDig(soil,p,r);ridge.job.paused=!!r.paused;
  if(ridge.job.done)save();
  site.pose(ridge.job.machine,ridge.job.done?[]:ridge.job.workers);
 }
 // Called only between whole loads, when no soil is in a bucket or the air.
 function save(){
  if(world.failed)return;
  const {cut,fill}=soil.layers,{job,plan}=ridge;
  try{world.writeGround(x0,z0,size,cut,fill)}
  catch{world.clearGround(x0,z0,size);world.writeGround(x0,z0,size,cut,fill)}
  record(job,plan);
 }
 let step;
 function record(job,plan){
  if(!job||job.done){world.remove(key);return}
  const {points,to,kg,depth,radius,graded,crew,ft}=plan;
  step={plan:{points,to,kg,depth,radius,graded,crew,ft},moved:job.moved,passes:job.passes};
  note();
 }
 // Pausing or changing speed mid-load must not save a half-moved load.
 function note(){
  const {job,speed}=ridge;
  if(job&&!job.done&&step&&!world.failed)world.set(key,{...step,stopped:job.stopped,paused:!!job.paused,speed});
 }
 function begin(plan){
  ridge.plan=plan;ridge.job=startDig(soil,plan);ridge.job.paused=false;
  save();
  globalThis.navigator?.storage?.persist?.()?.catch?.(()=>{});
 }
 function stop(){ridge.job.stopped=true;ridge.job.paused=false;note()}
 function pause(){ridge.job.paused=!ridge.job.paused;note()}
 function setSpeed(n){ridge.speed=n;note()}
 function reset(){
  const show=actors.dig===site;
  ridge.job=ridge.plan=null;soil=createSoil();site=digSite(soil);site.dozer=machine;
  if(show)actors.dig=site;
  if(!world.failed){world.clearGround(x0,z0,size);world.remove(key)}
 }
 // The same steps run on and off screen, so returning never shows a guess.
 function tick(dt){
  const {job}=ridge;
  if(!job||job.done||job.paused)return false;
  let left=dt*speeds[ridge.speed];
  while(left>0&&!job.done){
   const delta=Math.min(.12,left),before=job.moved;
   job.advance(delta);left-=delta;
   if(job.moved!==before||job.done)save();
  }
  site.pose(job.machine,job.done?[]:job.workers);
  return true;
 }
 return ridge;
}
export const ridge=createWorksite();
