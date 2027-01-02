import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorksite} from '../src/worksite.js';
import {createRidgeDozer} from '../src/ridge-dozer.js';
import {loadPhysics} from '../src/physics.js';
import {LANDING,crestHeight,place,pushPlan} from '../src/ramp.js';
import {rehearse} from '../src/raise.js';
import {HEAP_KG} from '../src/haul-truck.js';
const PILE={kg:0};
import {memory} from './memory-store.js';
import {faults} from './solid-check.js';

const open=async(disk=memory())=>{const w=createWorksite(Promise.resolve(disk)),d=createRidgeDozer(w);await d.ready;return {w,d}};
const mound={x:4.5,z:5.5},top={x:-3.2,z:5.5};
const pile=(w,kg,at)=>{for(let n=0;n<20;n++)w.soil.dump(at.x,at.z,kg/20);PILE.kg=kg;return true};
// A slope straight out from a pile, with its low end where the pile stops.
function draw(w,ft,b=top,a=mound){
 const level=ft*.3048,yaw=Math.atan2(b.x-a.x,b.z-a.z),far=Math.hypot(b.x-a.x,b.z-a.z);let s=0;
 for(let d=0;d<5;d+=.25)for(const l of [-1,0,1]){const p=place({...a,yaw},d,l);if(w.soil.looseHeight(p.x,p.z)>.08)s=d+.5}
 return pushPlan(w.soil,{...place({...a,yaw},s),yaw,level,run:Math.max(level/.33,Math.min(level/.16,far-s-LANDING))},w.rig.yard)??{error:'no'};
}
function plan(w,...args){
 const p=draw(w,...args);assert.equal(p.error,undefined);
 const r=rehearse(w.soil,p,w.rig.yard.home,w.rig.yard);while(!r.advance(60));
 assert.equal(p.error,undefined);return p;
}
// Loose dirt left lying behind the low end and off its corners.
const scraps=(w,r)=>{let kg=0;for(let s=-5;s<-.3;s+=.25)for(let l=-4;l<=4;l+=.25){const q=place(r,s,l);kg+=w.soil.looseHeight(q.x,q.z)*.0625*1300}return kg};
const dirt=w=>w.soil.looseKg-w.soil.dugKg+w.heap.kg;

// The real machine in 3D, watched from start to finish.
test('a character pushes a mound into a ramp and drives up it',async()=>{
 const {w,d}=await open();await loadPhysics();d.park();w.watched=true;
 assert(pile(w,20000,mound));assert(Math.abs(dirt(w)-HEAP_KG-PILE.kg)<1e-6);
 const p=plan(w,3);assert.deepEqual([p.crew.name,p.crew.workers],['Bulldozer',1]);assert(p.crew.minutes>0);
 w.begin(p);w.setSpeed(0);assert(w.boarding);
 let n=0,load=0,high=0,slow=0,last=null;
 for(;(!w.job.done||w.boarding)&&n<15000;n++){
  await null;if(n%20===0)await new Promise(setImmediate);
  w.tick(1/30);d.tick(1/30);load=Math.max(load,d.load);
  const q=d.pose,at={x:d.spot.x,z:d.spot.z};
  if(last)assert(Math.hypot(at.x-last.x,at.z-last.z)<.2,'it jumped at step '+n);last=at;
  if(w.job.testing)high=Math.max(high,q.lift);
  if(d.load>5000&&q.speed>0)slow=Math.max(slow,q.speed);
  if(n%3===0){assert.deepEqual(faults(w.site),[],'step '+n);assert(Math.abs(dirt(w)-HEAP_KG-PILE.kg)<.01)}
 }
 assert(w.job.done&&w.job.note==='',w.job.note);
 assert(w.job.passes>=4&&w.job.passes<=22,w.job.passes+' passes');
 assert(load>4000&&slow<2.8,'a full blade slows it, '+slow);
 const h=crestHeight(w.soil,p.ramp);assert(Math.abs(h-.914)<.12,'it came out '+h+' m high');
 // The slope is even all the way, and the machine stood near the top of it.
 for(let s=.5;s<p.ramp.run;s+=.5)for(const l of [-1,0,1]){const q=place(p.ramp,s,l);assert(Math.abs(w.soil.height(q.x,q.z)-s*p.level/p.ramp.run)<.15)}
 // The spilled ridges went in, and it is level from side to side.
 assert(scraps(w,p.ramp)<300,Math.round(scraps(w,p.ramp))+' kg left lying about');
 for(let s=.5;s<p.ramp.run;s+=.25){const y=[-1.25,-.5,0,.5,1.25].map(l=>{const q=place(p.ramp,s,l);return w.soil.height(q.x,q.z)});assert(Math.max(...y)-Math.min(...y)<.1,'uneven at '+s)}
 assert(high>.35,'it only got '+high+' m up');
});

test('a pile is only pushed up where there is enough of it, and room',async()=>{
 const {w}=await open();assert(draw(w,3).error);pile(w,6000,mound);
 assert(draw(w,3).error);assert.equal(draw(w,1).error,undefined);assert(draw(w,1,{x:0,z:0}).error);
});

test('a ramp job carries on after the game closes, with every pound still there',async()=>{
 const disk=memory();let {w}=await open(disk);pile(w,20000,mound);w.begin(plan(w,3));w.setSpeed(2);
 while(w.job.passes<3)w.tick(.1);
 assert(w.job.moved<w.plan.kg*.9);await w.settled();const passes=w.job.passes;
 ({w}=await open(disk));assert(w.job&&!w.job.done&&w.plan.ramp);assert.equal(w.job.passes,passes);assert(Math.abs(dirt(w)-HEAP_KG-PILE.kg)<.05);
 for(let n=0;!w.job.done&&n<9000;n++)w.tick(.1);
 assert(w.job.done);assert.equal(w.job.note,'');assert(Math.abs(crestHeight(w.soil,w.plan.ramp)-.914)<.14);
});

test('it works from other sides and at other heights, off screen',async()=>{
 for(const [at,b,ft,kg] of [[{x:-4.1,z:5.3},{x:4,z:5.3},3,20000],[mound,top,1,6000],[mound,{x:-2.5,z:6.3},2,14000],[{x:5.9,z:0},{x:2.4,z:-6.1},1,6000]]){
  const {w}=await open();pile(w,kg,at);const p=plan(w,ft,b,at);w.begin(p);w.setSpeed(3);
  for(let n=0;!w.job.done&&n<9000;n++){w.tick(.05);assert.deepEqual(faults(w.site),[])}
  assert.equal(w.job.note,'');assert(Math.abs(crestHeight(w.soil,p.ramp)-p.level)<.15,ft+' ft');
 }
});

test('the promised time takes boulders and the parked excavator into account',async()=>{
 const spot=i=>({x:5.9*Math.sin(i*Math.PI/6),z:5.9*Math.cos(i*Math.PI/6)});let built=0;
 for(const [i,k] of [[2,10],[3,7],[5,9],[9,1],[4,0]]){
  const at=spot(i),{w}=await open();w.soil.layers.cut.fill(0); // level, without the creek
  pile(w,20000,at);
  const p=draw(w,3,{x:at.x+7*Math.sin(k*Math.PI/6),z:at.z+7*Math.cos(k*Math.PI/6)},at);if(p.error)continue;
  const r=rehearse(w.soil,p,w.rig.yard.home,w.rig.yard);while(!r.advance(60));if(p.error)continue;
  w.begin(p);w.setSpeed(3);for(let n=0;!w.job.done&&n<9000;n++)w.tick(.05);
  assert.equal(w.job.note,'');assert(Math.abs(crestHeight(w.soil,p.ramp)-p.level)<.15,i+'/'+k);built++;
 }
 assert(built>=3);
});
