import {fleet} from './fleet.js';
import {createDigger} from './digger.js';
import {location} from './dig-field.js';

const rig=fleet.vehicles.find(p=>p.area==='mine'&&p.type==='excavator');
const hidden=new Set([rig,...fleet.jobs.filter(p=>p.machine===rig)]);
// Move the test machine clear of the parked hauler without editing the fleet.
export const x=rig.x+10.5,z=rig.z+3.6;
export const bounds={west:x-60,east:x+60,north:z-60,south:z+60};

export function digSite(soil){
 const machine=createDigger(x,z);
 const clods=Array.from({length:16},()=>({type:'digClod',variant:0,scale:0,yaw:0,footprint:[.21,.21,0]}));
 const parts=[...machine.parts,...clods],fixed=parts.length;
 const site={x,z,hidden,soil,parts,clods,pose};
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
