import test from 'node:test';
import assert from 'node:assert/strict';
import {journey} from '../src/drive-motion.js';
import {planTrip} from '../src/drive-route.js';
import {wreckMotion} from '../src/crash.js';
import {fleet} from '../src/fleet.js';
import {sites} from '../src/region.js';

const car=fleet.groups.cars.find(p=>p.area==='city'&&p.type==='taxi'&&p.condition==='functioning');
const target={x:sites.city.x+320,z:sites.city.z};
const route=planTrip(car,target);
const run=(level=4)=>journey(route,{x:car.x,z:car.z,yaw:car.yaw},false,
 {level,topKph:car.topKph,random:()=>.999999});

test('full throttle at the highway pileup launches the taxi even with a lucky roll',()=>{
 const ride=run(),p=ride.pose;
 assert(ride.advance(90));
 assert(ride.crashed&&ride.impact.launch&&ride.segment.offroad);
 assert(ride.impact.speed>22&&ride.impact.speed<car.topKph/3.6);
 assert(Math.abs(p.skid)>.8);
 const hit={...p};
 const w=wreckMotion(p,ride.impact);
 let peak=0,contacts=0;
 for(let i=0;i<600;i++){
  const finished=w.advance(1/120);
  if(p.impact)contacts++;
  peak=Math.max(peak,p.lift);
  assert(p.lift>=0&&route.clear(p.x,p.z));
  if(finished)break;
 }
 assert.equal(w.kind,'Rollover');
 assert(peak>3&&peak<6&&contacts>=2);
 assert(Math.hypot(hit.x-p.x,hit.z-p.z)>20);
 assert(!p.airborne&&p.crashed&&Math.abs(Math.cos(p.roll))<1e-8);
 assert.equal(w.speed,0);
 const q={...hit},other=wreckMotion(q,ride.impact);
 assert(other.advance(9));
 // Impact is a one-frame particle cue, so compare settled poses after it clears.
 assert(other.advance(0)&&w.advance(0));
 assert.deepEqual(p,q);
});

test('brake before the highway detour to regain control, last-second taps cannot erase momentum',()=>{
 for(const lead of [125,15]){
  const t=run();
  while(!(t.segment.shoulder<=lead))assert(!t.advance(.05));
  t.setLevel(0);
  assert(t.advance(180));
  assert.equal(t.crashed,lead===15);
  if(t.crashed)assert(t.impact.launch);
  else assert.deepEqual([t.pose.x,t.pose.z],[target.x,target.z]);
 }
 const slow=run(0);
 slow.advance(180);
 assert(!slow.crashed);
});

test('a fast bend can cause a recoverable drift or a spinout, never a launch on pavement',()=>{
 const speed=30/3.6;
 const route={metres:320,points:[{x:0,z:0},{x:0,z:160,speed},{x:160,z:160,speed}]};
 for(const [level,roll] of [[0,0],[4,.999],[4,.05]]){
  const p={...route.points[0],yaw:0};
  const t=journey(route,p,false,{level,random:()=>roll,topKph:120});
  let slip=0;
  while(!t.advance(.05))slip=Math.max(slip,Math.abs(p.skid));
  assert.equal(slip>.6,!!level);
  if(!level||roll>.5){
   assert(!t.crashed&&!p.skid&&p.x===160&&p.z===160);
  }else{
   assert(t.crashed&&!t.impact.launch&&t.segment.turn);
   const w=wreckMotion(p,t.impact);
   assert.equal(w.kind,'Spinout');
   assert(w.advance(10));
   assert(p.crashed&&!p.airborne&&p.roll===0);
  }
 }
});

test('minor hits stay upright and spinning cars cannot pass through a wall',()=>{
 for(const speed of [6,23]){
  const p={x:0,z:0,yaw:0};
  const w=wreckMotion(p,{speed,heading:0,clear:(x,z)=>z<=3});
  assert.equal(w.kind,speed===6?'Fender bender':'Spinout');
  for(let i=0;i<120&&!w.advance(1/24);i++)assert(!p.airborne&&p.z<=3);
  assert(p.crashed&&p.z<=3&&w.speed===0);
  assert.equal(p.lift,0);
 }
});
