import test from 'node:test';
import assert from 'node:assert/strict';
import {box,intersects} from '../src/districts.js';
import {driveBounds,planTrip} from '../src/drive-route.js';
import {fleet,vehicleSizes} from '../src/fleet.js';
import {sites} from '../src/region.js';

const {x,z}=sites.city;
const at=(dx,dz)=>({x:x+dx,z:z+dz});
const cars=fleet.groups.cars.filter(p=>p.area==='city'&&p.condition==='functioning');
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test('both working cars can cross Eastport and bypass the highway pileup',()=>{
 const wrecks=fleet.vehicles.filter(p=>p.area==='city'&&p.scene==='pileup').map(p=>{
  const [w,d]=vehicleSizes[p.type];
  return box(p.x,p.z,p.yaw,w/2,d/2);
 });
 assert.equal(wrecks.length,13);
 assert.equal(cars.length,2);
 const stop=at(320,0);
 for(const car of cars){
  const [w,d]=vehicleSizes[car.type];
  const {points}=planTrip(car,stop);
  assert.equal(distance(points.at(-1),stop),0);
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i];
   const swept=box((a.x+b.x)/2,(a.z+b.z)/2,Math.atan2(b.x-a.x,b.z-a.z),w/2,(d+distance(a,b))/2);
   assert(!wrecks.some(p=>intersects(swept,p)),car.type);
  }
  const moved=new Map([[car,stop]]);
  const back=planTrip(car,sites.city,moved);
  assert.deepEqual(back.points[0],stop);
  assert.equal(distance(back.points.at(-1),sites.city),0);
 }
});

test('a longer highway detour beats a straight crossing on open grass',()=>{
 const start=at(295,8),end=at(345,8),car=cars[0];
 const direct=planTrip(start,end,new Map(),true);
 assert.equal(direct.metres,distance(start,end));
 const trip=planTrip(car,end,new Map([[car,start]]));
 assert(trip.metres>direct.metres);
 assert(trip.seconds<direct.metres/2.1);
 assert(trip.points.some(p=>Math.abs(p.z-z)<3));
});

test('taps outside Eastport and walks into a building have no route',()=>{
 assert.equal(planTrip(cars[0],{x:driveBounds.east+1,z}),null);
 assert.equal(planTrip(sites.city,at(65,-12),new Map(),true),null);
});
