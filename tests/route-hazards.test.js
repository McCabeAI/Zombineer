import test from 'node:test';
import assert from 'node:assert/strict';
import {planTrip} from '../src/drive-route.js';
import {fleet} from '../src/fleet.js';
import {sites} from '../src/region.js';

const {x,z}=sites.city;
const at=(east,south=0)=>({x:x+east,z:z+south});
const taxi=fleet.groups.cars.find(p=>p.area==='city'&&p.type==='taxi'&&p.condition==='functioning');

test('the Eastport bypass distinguishes open grass, dodging the pileup and returning to asphalt',()=>{
 const {points}=planTrip(taxi,at(320),new Map([[taxi,at(225)]]));
 let dirt=0,dodging=0;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],length=Math.hypot(b.x-a.x,b.z-a.z);
  assert.equal(typeof b.offroad,'boolean');
  assert.equal(typeof b.avoiding,'boolean');
  if(b.offroad)dirt+=length;
  if(b.avoiding&&b.offroad)dodging+=length;
  if(b.offroad||b.avoiding)assert(a.x>=x+245&&b.x<x+295);
 }
 assert(dirt>30&&dodging>5&&dodging<dirt);
 assert(Math.abs(points.at(-1).speed*3.6-30)<.01);
});

test('a close pass adds a local hazard on clear pavement without changing the route',()=>{
 const start=at(300),stop=at(340),moved=new Map([[taxi,start]]);
 const clear=planTrip(taxi,stop,moved);
 assert(clear.points.slice(1).every(p=>!p.avoiding&&!p.offroad));
 const wreck=fleet.vehicles.find(p=>p.type==='roofCar');
 moved.set(wreck,{...at(320,3.9),yaw:Math.PI/2});
 const pass=planTrip(taxi,stop,moved);
 assert.equal(pass.metres,clear.metres);
 assert.equal(pass.seconds,clear.seconds);
 assert(pass.points.slice(1).every(p=>!p.offroad));
 assert(pass.points.some((p,i)=>p.avoiding&&pass.points[i-1].x<=x+320&&p.x>=x+320));
 assert(pass.points.filter(p=>p.avoiding).every(p=>Math.abs(p.x-x-320)<6));
 const walk=planTrip(at(304),stop,moved,true);
 assert(walk.points.every(p=>!('avoiding' in p||'offroad' in p)));
});
