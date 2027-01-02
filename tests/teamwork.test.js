import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorksite} from '../src/worksite.js';
import {createRidgeDozer} from '../src/ridge-dozer.js';
import {planRaise,rehearse} from '../src/raise.js';
import {paint} from '../src/earthwork.js';
import {memory} from './memory-store.js';
import {faults} from './solid-check.js';

// Two people raising ground: one lifts dirt with the excavator while the
// other shapes it with the bulldozer.
const open=async(disk=memory())=>{const w=createWorksite(Promise.resolve(disk)),d=createRidgeDozer(w);await w.ready;await d.ready;d.park();return {w,d}};
const no=()=>false;
const north=[4.3,5.3,6.3,7].map(z=>[{x:-2.5,z},{x:2.5,z}]),east=[4.3,5.3,6.3,7].map(x=>[{x,z:-2.5},{x,z:2.5}]);
const plan=(w,ft=3,lines=north)=>{const c=new Map();for(const [a,b] of lines)paint(c,a,b,.25);
 const p=planRaise(w.soil,c,ft,null,'all',no,ft>2),r=rehearse(w.soil,p,w.rig.yard.home,w.rig.yard);while(!r.advance(60));p.ft=ft;return p};
const dirt=w=>w.soil.looseKg-w.soil.dugKg+(w.job?w.job.machine.bucket+w.job.machine.air:0);
// Nothing overlaps and no dirt goes missing, checked all the way.
function run({w,d},until,each=()=>{},limit=40000){
 const was=dirt(w);let n=0;
 for(;!until()&&n<limit;n++){w.tick(.05);d.tick(.05);each(n);if(n%3===0)assert.deepEqual(faults(w.site),[],'step '+n);assert(Math.abs(dirt(w)-was)<.05,'dirt changed by '+(dirt(w)-was)+' at step '+n)}
 assert(until(),'it never happened');return n;
}

test('two people run both machines at once and finish sooner, as they were told',async()=>{
 const g=await open(),{w}=g,p=plan(w);
 assert(p.pair,'worth two people');assert(p.pair.crew.minutes<p.crew.minutes*.95);
 w.begin(p);w.setSpeed(1);w.staff(2);assert.equal(p.crew.most,2);assert.deepEqual(p.crew.tools,['bulldozer','excavator']);
 let both=0,spent=0,last=null;
 run(g,()=>w.job.done,()=>{
  const a=w.job.machine.arm,q=g.d.spot,now=a.yaw+','+q.x+','+q.z;
  if(w.job.dozer){spent=w.job.spent;if(last&&a.yaw!==last.yaw&&Math.hypot(q.x-last.x,q.z-last.z)>.02)both++}
  last={yaw:a.yaw,x:q.x,z:q.z,now};
 });
 assert(both>100,'they work at the same time: '+both);assert.equal(w.job.note,'');
 assert(spent/p.pair.sec>.7&&spent/p.pair.sec<1.3,'said '+p.pair.sec+', took '+spent);
});

test('the second person can leave and come back, and one carries on alone',async()=>{
 const g=await open(),{w}=g;w.begin(plan(w));w.setSpeed(1);w.staff(2);
 const at=[[400,1],[800,2],[1200,0],[1700,2]],seen=new Set();let n=0,top=0,still=null;
 run(g,()=>w.job.done,()=>{
  n++;for(const [t,k] of at)if(n===t)w.staff(k);
  const pct=w.job.progress??w.job.moved/w.plan.kg;assert(pct>top-.05,'progress went back from '+top+' to '+pct);top=Math.max(top,pct);
  seen.add(!!w.plan.single);if(n===1600)still=w.job.moved;if(n===1699)assert.equal(w.job.moved,still,'nobody is there');
 });
 assert.equal(seen.size,2);assert.equal(w.job.note,'');
});

test('both machines pick up where they were after the game closes',async()=>{
 const disk=memory();let g=await open(disk);g.w.begin(plan(g.w));g.w.setSpeed(1);g.w.staff(2);
 const was=dirt(g.w);run(g,()=>g.w.job.passes>=5);await g.w.settled();
 g=await open(disk);assert(g.w.plan.single&&g.w.plan.pair);assert.equal(g.w.present,2);assert(Math.abs(dirt(g.w)-was)<1,'dirt '+(dirt(g.w)-was));
 run(g,()=>g.w.job.done);assert.equal(g.w.job.note,'');
});

test('the machines never end up waiting for each other on the near side of the tracks',async()=>{
 const g=await open(),{w}=g,p=plan(w,3,east);assert(p.pair);w.begin(p);w.setSpeed(2);w.staff(2);
 run(g,()=>w.job.done,()=>{},16000);assert.equal(w.job.note,'');
});

test('two people beat one on screen too, by the clock and not only on the card',async()=>{
 const took=async k=>{const {w,d}=await open(),p=plan(w);w.begin(p);w.setSpeed(1);w.staff(k);let t=0;for(;!w.job.done&&t<20000;t++){w.tick(.05);d.tick(.05)}assert(w.job.done);return {t:t*.2,said:(p.single?.crew??p.crew).minutes,both:p.pair.crew.minutes}};
 const one=await took(1),two=await took(2);
 assert(two.t<one.t*.95,'one '+one.t+', two '+two.t);
 // A minute on the card is 48 seconds of work, after 16 minutes getting started.
 for(const [t,said] of [[one.t,one.said],[two.t,two.both]])assert(Math.abs(t/((said-16)*48)-1)<.3,'said '+said+', took '+t);
});

test('a second person is not offered where two would be no quicker',async()=>{
 const {w}=await open(),p=plan(w,3,[[{x:-5.5,z:-2},{x:-5.5,z:2}]]);w.begin(p);assert(!p.pair);assert.equal(p.crew.most,1);
});

test('two people are worth it on most wide raises, whichever side of the excavator they are on',async()=>{
 // With the creek there, only the sides clear of it.
 let offered=0;
 for(const turn of [30,60,300,330]){
  const {w}=await open(),s=Math.sin(turn*Math.PI/180),c=Math.cos(turn*Math.PI/180),at=({x,z})=>({x:x*c+z*s,z:z*c-x*s});
  if(plan(w,3,north.map(l=>l.map(at))).pair)offered++;
 }
 assert(offered>=3,offered+' of 4');
});
