import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorksite} from '../src/worksite.js';
import {planRaise} from '../src/raise.js';
import {paint,planDig} from '../src/earthwork.js';
import {HEAP_KG,TRUCK_KG,createHaul} from '../src/haul-truck.js';
import {missing} from '../src/dozer-plan.js';
import {memory} from './memory-store.js';

const wall=()=>{const c=new Map();paint(c,{x:-5.5,z:-2},{x:-5.5,z:2},.25);return c};
const open=async disk=>{const w=createWorksite(Promise.resolve(disk));await w.ready;return w};
const fetch=w=>planRaise(w.soil,wall(),3,{x:-12,z:3},'all',()=>false,true,(p,m)=>w.haulFor(p,m,null));
const away=w=>Object.assign(planDig(w.soil,wall(),3,{x:-12,z:4},'all',(p,m)=>w.haulFor(p,m,null)),{ft:3});
// Every pound is in the ground, loose, on the heap or on the truck.
const total=w=>w.soil.looseKg-w.soil.dugKg+w.heap.kg+(w.truck?.load??0);
const near=(a,b,e=1)=>assert(Math.abs(a-b)<e,a+' vs '+b);
const run=(w,stop,limit=40000)=>{let n=0;while(!stop()&&n++<limit)w.tick(.1);assert(n<limit,'never got there')};
const begin=(w,p)=>{assert.equal(p.error,undefined);assert(p.haul);p.ft=3;w.begin(p);w.setSpeed(1)};

test('the truck is only used when the dirt or the room is out of reach',async()=>{
 const w=await open(memory()),truck=(p,m)=>w.haulFor(p,m,null);
 assert.equal(planRaise(w.soil,wall(),3,null,'all',()=>false,true,truck).haul,undefined);
 assert.equal(planDig(w.soil,wall(),1,null,'all',truck).haul,undefined);
 const p=fetch(w);assert.equal(p.haul.mode,'in');assert(p.haul.trips>=1);
 assert(p.crew.minutes>planRaise(w.soil,wall(),3,null,'all',()=>false,true).crew.minutes,'trips take time');
 assert.equal(away(w).haul.mode,'out');
});

test('the truck brings dirt for a wall, and no dirt is made or lost',async()=>{
 const w=await open(memory()),p=fetch(w);begin(w,p);
 const was=total(w);let most=0;
 run(w,()=>{most=Math.max(most,w.truck?.load??0);return w.job.done});
 assert.equal(w.job.note,'');assert(missing(w.soil,p)<p.kg*.04);
 assert(most<=TRUCK_KG+1&&most>TRUCK_KG*.9);near(total(w),was);
 run(w,()=>!w.truck);assert(w.heap.kg<HEAP_KG-p.kg*.9);near(total(w),was);
});

test('the truck takes dirt away, across a closed game',async()=>{
 const disk=memory();let w=await open(disk);begin(w,away(w));
 const was=total(w);run(w,()=>w.job.moved>4000&&w.truck.load>0);
 await w.settled();w=await open(disk);
 assert(w.job&&w.truck,'the job and the truck came back');near(total(w),was);
 run(w,()=>w.job.done);run(w,()=>!w.truck);near(total(w),was);
 assert(w.heap.kg>HEAP_KG+5000);
 await w.settled();const again=await open(disk);near(again.heap.kg,w.heap.kg);
});

test('stopping, or starting another job, sends the truck home with what is on it',async()=>{
 const w=await open(memory());begin(w,fetch(w));const was=total(w);
 run(w,()=>w.truck.phase==='there');w.stop();run(w,()=>w.job.done);
 near(total(w),was);assert(w.truck.load>0);
 w.begin(Object.assign(planRaise(w.soil,wall(),1),{ft:1}));
 assert(w.truck,'it does not vanish');near(total(w),was);
 run(w,()=>!w.truck);assert(w.heap.kg>HEAP_KG-1);run(w,()=>w.job.done);near(total(w),was);
});

test('the truck arrives and returns without jumping',async()=>{
 const w=await open(memory()),p=away(w),t=createHaul(w.soil,p,{kg:0});
 let last=t.pose,far=0;t.advance(.05);
 for(let n=0;n<8000&&!(t.turns>2&&t.home);n++){
  if(t.phase==='wait')t.leave();t.advance(.05);const q=t.pose;far=Math.max(far,Math.hypot(q.x-last.x,q.z-last.z));last=q;
 }
 assert(t.turns>2);assert(far<1.2,'jumped '+far+' m');
});
