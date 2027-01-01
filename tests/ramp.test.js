import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorksite} from '../src/worksite.js';
import {createRidgeDozer} from '../src/ridge-dozer.js';
import {loadPhysics} from '../src/physics.js';
import {crestHeight,place,planRamp} from '../src/ramp.js';
import {rehearse} from '../src/raise.js';
import {HEAP_KG} from '../src/haul-truck.js';
import {memory} from './memory-store.js';
import {faults} from './solid-check.js';

const open=async(disk=memory())=>{const w=createWorksite(Promise.resolve(disk)),d=createRidgeDozer(w);await d.ready;return {w,d}};
const mound={x:4.5,z:5.5},top={x:-3.2,z:5.5};
const draw=(w,ft,b=top,a=mound,tools='all')=>planRamp(w.soil,a,b,ft,tools,w.rig.yard);
function plan(w,...args){
 const p=draw(w,...args);assert.equal(p.error,undefined);
 const r=rehearse(w.soil,p,w.rig.yard.home,w.rig.yard);while(!r.advance(60));
 assert.equal(p.error,undefined);return p;
}
const dirt=w=>w.soil.looseKg-w.soil.dugKg+w.heap.kg;

// The real machine in 3D, watched from start to finish.
test('a character pushes a mound into a ramp and drives up it',async()=>{
 const {w,d}=await open();await loadPhysics();d.park();w.watched=true;
 assert(w.mound(20000,mound));assert(Math.abs(dirt(w)-HEAP_KG)<1e-6);
 const p=plan(w,3);assert.deepEqual([p.crew.name,p.crew.workers],['Bulldozer',1]);assert(p.crew.minutes>0);
 w.begin(p);w.setSpeed(0);assert(w.boarding);
 let n=0,load=0,high=0,slow=0,last=null;
 for(;(!w.job.done||w.boarding)&&n<6000;n++){
  await null;if(n%20===0)await new Promise(setImmediate);
  w.tick(1/30);d.tick(1/30);load=Math.max(load,d.load);
  const q=d.pose,at={x:d.spot.x,z:d.spot.z};
  if(last)assert(Math.hypot(at.x-last.x,at.z-last.z)<.2,'it jumped at step '+n);last=at;
  if(w.job.testing)high=Math.max(high,q.lift);
  if(d.load>5000&&q.speed>0)slow=Math.max(slow,q.speed);
  if(n%3===0){assert.deepEqual(faults(w.site),[],'step '+n);assert(Math.abs(dirt(w)-HEAP_KG)<.01)}
 }
 assert(w.job.done&&w.job.note==='',w.job.note);
 assert(w.job.passes>=4&&w.job.passes<=12);
 assert(load>4000&&slow<2.6,'a full blade slows it, '+slow);
 const h=crestHeight(w.soil,p.ramp);assert(Math.abs(h-.914)<.12,'it came out '+h+' m high');
 // The slope is even all the way, and the machine stood near the top of it.
 for(let s=.5;s<p.ramp.run;s+=.5)for(const l of [-1,0,1]){const q=place(p.ramp,s,l);assert(Math.abs(w.soil.height(q.x,q.z)-s*p.level/p.ramp.run)<.15)}
 assert(high>.35,'it only got '+high+' m up');
});

test('a ramp needs a mound that is big enough, room, and the bulldozer',async()=>{
 const {w}=await open();
 assert.match(draw(w,3).error,/mound/);w.mound(6000,mound);
 assert(draw(w,3).short>1000);assert.equal(draw(w,1).error,undefined);
 assert.match(draw(w,1,top,mound,'shovels').error,/bulldozer/);
 assert.match(draw(w,1,{x:0,z:0}).error,/excavator|room/);
});

test('a ramp job carries on after the game closes, with every pound still there',async()=>{
 const disk=memory();let {w}=await open(disk);w.mound(20000,mound);w.begin(plan(w,3));w.setSpeed(2);
 while(w.job.passes<3)w.tick(.1);
 assert(w.job.moved<w.plan.kg*.9);await w.settled();const passes=w.job.passes;
 ({w}=await open(disk));assert(w.job&&!w.job.done&&w.plan.ramp);assert.equal(w.job.passes,passes);assert(Math.abs(dirt(w)-HEAP_KG)<.05);
 for(let n=0;!w.job.done&&n<9000;n++)w.tick(.1);
 assert(w.job.done);assert.equal(w.job.note,'');assert(Math.abs(crestHeight(w.soil,w.plan.ramp)-.914)<.14);
});

test('it works from other sides and at other heights, off screen',async()=>{
 for(const [at,b,ft,kg] of [[{x:-4.1,z:5.3},{x:4,z:5.3},3,20000],[mound,top,1,6000],[mound,{x:-2.5,z:6.3},2,14000],[{x:5.9,z:0},{x:2.4,z:-6.1},1,6000]]){
  const {w}=await open();w.mound(kg,at);const p=plan(w,ft,b,at);w.begin(p);w.setSpeed(3);
  for(let n=0;!w.job.done&&n<9000;n++){w.tick(.05);assert.deepEqual(faults(w.site),[])}
  assert.equal(w.job.note,'');assert(Math.abs(crestHeight(w.soil,p.ramp)-p.level)<.15,ft+' ft');
 }
});
