import {fleet} from './fleet.js';
import {createDigger} from './digger.js';
import {location} from './dig-field.js';

const rig=fleet.vehicles.find(p=>p.area==='mine'&&p.type==='excavator');
// The crew's dump truck starts here and works from the spoil heap.
const truck=fleet.vehicles.find(p=>p.area==='mine'&&p.type==='dumpTruck'&&p.x<rig.x-20);
export const site={rig,truck};
const hidden=new Set([rig,truck,...fleet.jobs.filter(p=>p.machine===rig)]);
// Move the test machine clear of the parked hauler without editing the fleet.
export const x=rig.x+10.5,z=rig.z+3.6;
export const bounds={west:x-60,east:x+60,north:z-60,south:z+60};

export function digSite(soil){
 const machine=createDigger(x,z);
 const clods=Array.from({length:16},()=>({type:'digClod',variant:0,scale:0,yaw:0,footprint:[.21,.21,0]}));
 const heap={type:'spoilHeap',variant:0,scale:0,yaw:.4,footprint:[1,1,0]},hauler={type:'dumpTruck',variant:truck.variant,scale:1,yaw:0,x,z},load={type:'dirtLoad',variant:0,scale:0,yaw:0,x,z,footprint:[1,1,0]};
 const parts=[...machine.parts,...clods,heap,hauler,load],fixed=parts.length;
 const site={x,z,hidden,soil,parts,clods,pose,haul};
 // Where the truck is, what it carries and how big the heap has grown.
 function haul(at,kg,spot,heapKg){
  Object.assign(hauler,location(site,at),{yaw:at.yaw});Object.assign(load,location(site,at),{yaw:at.yaw,scale:kg>2500?1:0,lift:kg>7000?0:-.3});
  Object.assign(heap,location(site,spot),{scale:heapKg>50?Math.cbrt(heapKg/(1300*.72)):0});
 }
 function pose(job,workers=[],people=[]){
  if(!workers.length)machine.pose({...job.arm,kg:job.bucket});
  clods.forEach((p,i)=>{
   const clod=job.fall[i];
   if(clod)Object.assign(p,clod,location(site,clod),{depth:z+clod.z+.7});
   else p.scale=0;
  });
  parts.length=fixed;
  for(const p of [...workers,...people])parts.push({...p,...location(site,p)});
 }
 return site;
}
