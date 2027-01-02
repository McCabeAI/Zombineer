import {fleet} from './fleet.js';
import {createDigger} from './digger.js';
import {location} from './dig-field.js';
import {heapAt} from './solids.js';

const rig=fleet.vehicles.find(p=>p.area==='mine'&&p.type==='excavator');
// The crew's dump truck starts here and works from the spoil heap.
const truck=fleet.vehicles.find(p=>p.area==='mine'&&p.type==='dumpTruck'&&p.x<rig.x-20);
export const site={rig,truck};
// Where the truck waits, in worksite metres. Nothing is ever drawn before it
// has a place of its own.
export const truckHome={x:-25.6,z:9.6,yaw:Math.PI,turn:1};
const hidden=new Set([rig,truck,...fleet.jobs.filter(p=>p.machine===rig)]);
// Move the test machine clear of the parked hauler without editing the fleet.
export const x=rig.x+10.5,z=rig.z+3.6;
export const bounds={west:x-60,east:x+60,north:z-60,south:z+60};

// A worksite away from the mine: bare ground, and whoever is working on it.
// With `rig`, the excavator has been driven here and stands in the middle.
export function openSite(soil,x,z,rig=false,ground=0){
 const machine=rig?createDigger(x,z):null,clods=rig?lumps():[];
 const parts=[],site={x,z,hidden:new Set(),soil,parts,open:true,haul(){},pose(job,workers=[],people=[]){
  parts.length=0;
  if(machine&&!site.away){
   // The arm reaches down or up to where the ground lies on a slope.
   const {arm}=job,lie=soil.lieAt(arm.radius*Math.sin(arm.yaw),arm.radius*Math.cos(arm.yaw));
   machine.pose({...arm,height:arm.height+lie,kg:job.bucket});
   if(site.heading!==undefined)machine.parts[0].yaw=site.heading;
   for(const p of machine.parts)parts.push(Object.assign(p,{on:ground}));
   clods.forEach((p,i)=>{const clod=job.fall[i];if(clod)parts.push(Object.assign(p,clod,location(site,clod),{depth:z+clod.z+.7,bare:true}))});
  }
  for(const p of [...workers,...people])parts.push({...p,...location(site,p),bare:true})}};
 if(rig)site.away=true;
 return site;
}

const lumps=()=>Array.from({length:16},()=>({type:'digClod',variant:0,scale:0,yaw:0,footprint:[.21,.21,0]}));
export function digSite(soil){
 const machine=createDigger(x,z);
 const clods=lumps();
 const heap={type:'spoilHeap',variant:0,scale:0,yaw:.4,footprint:[1,1,0]},hauler={type:'dumpTruck',variant:truck.variant,scale:1,...truckHome,x:x+truckHome.x,z:z+truckHome.z},load={type:'dirtLoad',variant:0,scale:0,yaw:0,x,z,footprint:[1,1,0]};
 const parts=[...machine.parts,...clods,heap,hauler,load],fixed=parts.length;
 const site={x,z,hidden,soil,parts,clods,pose,haul};
 // Where the truck is, what it carries and how big the heap has grown.
 function haul(at,kg,heapKg,out=false){
  const spot=heapAt(heapKg);hauler.scale=out?0:1;
  Object.assign(hauler,location(site,at),{yaw:at.yaw});Object.assign(load,location(site,at),{yaw:at.yaw,scale:kg>2500&&!out?1:0,lift:kg>7000?0:-.3});
  Object.assign(heap,location(site,spot),{scale:spot.r});
 }
 function pose(job,workers=[],people=[]){
  machine.pose({...job.arm,kg:job.bucket});
  // Out at another dig.
  for(const p of machine.parts)if(p.type!=='digLoad'||site.away)p.scale=site.away?0:1;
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
