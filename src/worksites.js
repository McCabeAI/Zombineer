// Scenery around an interrupted job. A machine, its drawbar implement and
// the ground it has worked retain separate footprints.
import {earthModels} from './earthworks.js';
import {fieldModels} from './working-fields.js';
import {box} from './districts.js';

export const workModels={...earthModels,...fieldModels};
// Width and front/back extents in the equipment's local frame. Forklift loads
// overhang the forks. Gravel remains within the existing truck bed.
const pads={halfPlowed:[22,-14,14],halfReaped:[22,-14,14],
 digSite:[9.6,-4.8,8.5],bladeHeap:[5.5,-6,5.3],forkLoad:[2.6,.78,1.9]};

export function workScene(machine){
 const {x,z,yaw,variant,job:type}=machine;
 const job={x,z,yaw,variant,type,scale:1,unlisted:true,machine};
 if(pads[type]){
  const [width,min,max]=pads[type],mid=(min+max)*.5;
  job.pad=box(x+mid*Math.sin(yaw),z+mid*Math.cos(yaw),yaw,width/2,(max-min)/2);
  job.cull=job.pad.rad;
 }
 return job;
}
