import test from 'node:test';
import assert from 'node:assert/strict';
import {driveBounds,planTrip} from '../src/drive-route.js';
import {fleet} from '../src/fleet.js';
import {sites} from '../src/region.js';

const {x,z}=sites.city;
const taxi=fleet.groups.cars.find(p=>p.area==='city'&&p.type==='taxi'&&p.condition==='functioning');

test('a free slide can leave the taxi route but cannot pass through the pileup or out of Eastport',()=>{
 const {points,clear}=planTrip(taxi,{x:x+320,z});
 for(const p of points)assert(clear(p.x,p.z));
 for(let i=0;i<360;i++){
  const east=225+i*35/120;
  if(east<250||east>290)assert(clear(x+east,z));
  if(east>=258&&east<=280)assert(!clear(x+east,z));
 }
 const {west,east,north,south}=driveBounds;
 assert(clear(east,z));
 assert(!clear(east+.01,z)&&!clear(west-.01,z));
 assert(!clear(x,north-.01)&&!clear(x,south+.01));
});

test('crash clearance uses moved vehicle poses and fractional positions within a grid cell',()=>{
 const start={x:x+300,z},wreck=fleet.vehicles.find(p=>p.type==='roofCar');
 const moved=new Map([[taxi,start],[wreck,{x:x+320,z:z+3.8,yaw:Math.PI/2}]]);
 const {clear}=planTrip(taxi,{x:x+340,z},moved);
 assert(clear(x+320,z+.1));
 assert(!clear(x+320,z+.4));
 assert.equal(planTrip({x:x+304,z},{x:x+316,z},moved,true).clear,undefined);
});
