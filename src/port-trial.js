import {busStop} from './port-queue.js';
import {fleet} from './fleet.js';
import {regionChunk} from './wilds.js';
import {TILE} from './valley.js';
import {pushTrial} from './dozer.js';

// The small gap between the accident and the next wave of traffic is
// the eastern edge. No change to the map, condition mix or wreck poses.
const {x}=busStop,z=busStop.z-.28;
export const portBounds={west:x-56,east:x+22.5,north:z-20,south:z+21};
export const firstPush={x:x-20.8,z:z-10};
export function portTrial(){
 const {west,east,north,south}=portBounds;
 const start={x:firstPush.x,z:z+10.45,yaw:Math.PI,roadZ:z};
 const vehicles=fleet.vehicles.filter(p=>p.x>west&&p.x<east&&p.z>north&&p.z<south);
 const obstacles=[];
 for(let i=Math.floor((west-2)/TILE);i<=Math.floor((east+2)/TILE);i++)
  for(let j=Math.floor((north-2)/TILE);j<=Math.floor((south+2)/TILE);j++)
   for(const p of regionChunk(i,j)){
    if(!['tree','fir','pine','rock'].includes(p.type))continue;
    const r=(p.type==='rock'?1:.48)*p.scale;
    if(p.x+r>west&&p.x-r<east&&p.z+r>north&&p.z-r<south)obstacles.push({x:p.x,z:p.z,r});
   }
 return pushTrial({start,vehicles,obstacles,bounds:portBounds});
}
