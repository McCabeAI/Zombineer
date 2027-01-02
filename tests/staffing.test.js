import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorksite} from '../src/worksite.js';
import {createRidgeDozer} from '../src/ridge-dozer.js';
import {planRaise,rehearse} from '../src/raise.js';
import {paint,planDig} from '../src/earthwork.js';
import {staffing} from '../src/staffing.js';
import {memory} from './memory-store.js';
import {faults} from './solid-check.js';

const open=async(disk=memory())=>{const w=createWorksite(Promise.resolve(disk)),d=createRidgeDozer(w);await w.ready;await d.ready;return {w,d}};
const strip=(...lines)=>{const c=new Map();for(const [a,b,e,f] of lines)paint(c,{x:a,z:b},{x:e,z:f},.25);return c};
const wall=()=>strip([-5.5,-2,-5.5,2]),no=()=>false;
const small=w=>planDig(w.soil,strip([-5.5,-.25,-5.5,.25]),1);
const dirt=w=>w.soil.looseKg-w.soil.dugKg+w.heap.kg+(w.truck?.load??0)+(w.job?.packers?.load??0);
const tried=(w,p)=>{const r=rehearse(w.soil,p,w.rig.yard.home,w.rig.yard);while(!r.advance(60));return p};
const begin=(w,p)=>{assert.equal(p.error,undefined);p.ft??=3;w.begin(p);w.setSpeed(1)};
// Run until `until` says so. Nothing overlaps and no dirt goes missing.
function run({w,d},until,each=()=>{},limit=40000){
 const was=dirt(w);let n=0;
 for(;!until()&&n<limit;n++){w.tick(.05);d.tick(.05);each(n);if(n%3===0)assert.deepEqual(faults(w.site),[],'step '+n);if(w.job.packers||w.job.done)assert(Math.abs(dirt(w)-was)<.05,'dirt changed by '+(dirt(w)-was))}
 assert(until(),'it never happened');return n;
}

test('a job takes one person or many, and more people finish sooner',async()=>{
 const took=[];
 for(const n of [1,3,6]){
  const g=await open(),p=planDig(g.w.soil,wall(),1,null,'shovels');begin(g.w,p);g.w.staff(n);assert.equal(g.w.present,n);
  took.push(run(g,()=>g.w.job.done));assert.equal(g.w.job.note,'');assert(Math.abs(g.w.job.moved-p.kg)<1);
 }
 assert(took[1]<took[0]*.5&&took[2]<took[1]*.8,took.join());
});

test('the minutes for a number of people match how the work really goes',async()=>{
 for(const [name,make] of [['dig',w=>planDig(w.soil,wall(),1,null,'shovels')],['raise',w=>planRaise(w.soil,wall(),1,null,'shovels',no,true)]]){
  const took={},said={};
  for(const n of [1,2,5]){
   const g=await open(),p=staffing(make(g.w));said[n]=p.crew.minutesFor(n);begin(g.w,p);g.w.staff(n);took[n]=run(g,()=>g.w.job.done);
  }
  for(const n of [1,5]){const a=said[n]/said[2],b=took[n]/took[2];assert(a/b>.75&&a/b<1.34,name+' with '+n+': said '+a+', took '+b)}
 }
});

test('people join and leave partway, and put down what they carry first',async()=>{
 const g=await open(),{w}=g,p=planRaise(w.soil,wall(),1,null,'shovels',no,true);begin(w,p);
 const at=[[200,5],[700,1],[1100,0],[1500,4],[1900,2]];let n=0,idle=0,was=null;
 run(g,()=>w.job.done,()=>{
  n++;for(const [t,k] of at)if(n===t){w.staff(k);assert.equal(w.present,k)}
  if(n===1400)was=w.job.moved;if(n===1499){assert.equal(w.job.moved,was,'nobody is there to work');assert.equal(w.job.packers.load,0);idle++}
 });
 assert(idle);assert.equal(w.job.note,'');assert(w.space.gang.length>=5,'nobody vanishes');
});

test('dirt in people’s hands survives closing the game',async()=>{
 const disk=memory();let g=await open(disk);begin(g.w,planDig(g.w.soil,wall(),1,null,'shovels'));g.w.staff(4);
 const was=dirt(g.w);run(g,()=>g.w.job.moved>600&&g.w.job.packers.load>40);g.w.staff(3);await g.w.settled();
 const held=g.w.job.packers.load,moved=g.w.job.moved;assert(held>40);
 g=await open(disk);assert(Math.abs(g.w.job.packers.load-held)<.01);assert(Math.abs(g.w.job.moved-moved)<.01);assert.equal(g.w.present,3);assert(Math.abs(dirt(g.w)-was)<1);
 run(g,()=>g.w.job.done);assert.equal(g.w.job.note,'');
});

test('enough people with shovels beat waiting for a machine to start',async()=>{
 const g=await open(),p=staffing(small(g.w));
 assert.equal(p.crew.pick(1).name,'Excavator');assert.equal(p.crew.pick(6).name,'Shovels');assert(p.crew.most>2);
 const big=staffing(planDig(g.w.soil,wall(),3));assert.equal(big.crew.name,'Excavator');assert.equal(big.crew.pick(1).name,'Excavator');
 assert.equal(big.crew.pick(6).name,'Excavator');assert.equal(big.crew.most,1,'others are more use elsewhere');
});

test('the crew changes tools when enough people come before the work starts',async()=>{
 const g=await open(),p=small(g.w);begin(g.w,p);assert.equal(g.w.plan.crew.name,'Excavator');
 g.w.staff(8);assert.equal(g.w.plan.crew.name,'Shovels');run(g,()=>g.w.job.moved>300);
 g.w.staff(1);assert.equal(g.w.plan.crew.name,'Shovels','no switching halfway');g.w.staff(8);run(g,()=>g.w.job.done);assert.equal(g.w.job.note,'');
});

test('the operator climbs out when called away, and someone carries on later',async()=>{
 for(const make of [w=>planDig(w.soil,wall(),3),w=>tried(w,planRaise(w.soil,wall(),2))]){
  const disk=memory();let g=await open(disk);begin(g.w,make(g.w));assert.equal(g.w.present,1);
  run(g,()=>g.w.job.moved>1500);g.w.staff(0);assert.equal(g.w.present,0);
  let m;for(let n=0;n<1500;n++){g.w.tick(.05);g.d.tick(.05);if(n%3===0)assert.deepEqual(faults(g.w.site),[]);if(n===1000)m=g.w.job.moved}
  assert.equal(g.w.job.moved,m,'the machine stands still');assert(!g.w.job.done);
  await g.w.settled();g=await open(disk);for(let n=0;n<100;n++)g.w.tick(.05);assert.equal(g.w.present,0);
  g.w.staff(1);run(g,()=>g.w.job.done);assert.equal(g.w.job.note,'');
 }
});

test('a second person waits in the excavator and saves the walk between machines',async()=>{
 const g=await open(),q=planRaise(g.w.soil,strip([-4.4,-2,-4.4,2],[-5.4,-2,-5.4,2],[-6.4,-2,-6.4,2]),3,null,'all',no,true);
 // As if the excavator alone were far slower, so the bulldozer starts and the bucket finishes.
 q.crew={...q.crew,name:'Slow',minutes:999};const p=tried(g.w,q);delete p.pair;
 assert(p.crew.touch);begin(g.w,p);assert.equal(p.crew.most,2);assert(p.crew.minutesFor(2)<p.crew.minutesFor(1));
 g.w.staff(2);assert.equal(g.w.present,2);run(g,()=>g.w.job.done&&!g.w.boarding);assert.equal(g.w.job.note,'');
});

test('fewer people fill the truck more slowly, and the job waits without a driver',async()=>{
 const g=await open(),p=planRaise(g.w.soil,wall(),3,{x:-12,z:3},'all',no,true,(q,m)=>g.w.haulFor(q,m,null));
 begin(g.w,p);assert.deepEqual([p.crew.fewest,p.crew.most],[3,6]);assert(p.crew.minutesFor(3)>p.crew.minutesFor(6));
 g.w.staff(2);assert.equal(g.w.present,0);g.w.staff(3);run(g,()=>g.w.job.done);assert.equal(g.w.job.note,'');
});
