import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorksite} from '../src/worksite.js';
import {paint,planDig} from '../src/earthwork.js';
import {memory} from './memory-store.js';

const open=async disk=>{const r=createWorksite(Promise.resolve(disk));await r.ready;return r};
function plan(r,ft=3,tools='all'){
 const cells=new Map();paint(cells,{x:-5,z:-1},{x:-5,z:1},r.soil.step);
 return {...planDig(r.soil,cells,ft,null,tools),ft};
}
const run=(r,s)=>{for(let t=0;t<s&&!r.job.done;t+=.1)r.tick(.1)};
const near=(a,b,e=.05)=>assert(Math.abs(a-b)<e,a+' vs '+b);

for(const tools of ['all','shovels','hands'])
test('closing part way through with '+tools+' keeps every pound and the job finishes after reopening',async()=>{
 const disk=memory();let r=await open(disk);
 const p=plan(r,3,tools);r.begin(p);r.setSpeed(3);
 run(r,tools==='all'?.3:2);
 assert(r.job.moved>0&&!r.job.done);
 await r.settled();
 const moved=r.job.moved;
 r=await open(disk);
 near(r.job.moved,moved);near(r.soil.looseKg,moved);near(r.soil.dugKg,moved+(r.job.packers?.load??0));
 assert.equal(r.speed,3);assert.equal(r.plan.ft,3);
 run(r,4000);await r.settled();
 assert(r.job.done);near(r.job.moved,p.kg,.2);near(r.soil.looseKg,p.kg,.2);
 near(r.soil.depth(-5,0),.9144,1e-6);
 r=await open(disk);
 assert.equal(r.job,null);assert(r.edited);near(r.soil.looseKg,p.kg,.2);
 assert.equal(plan(r,3).error,'Already at this depth');
});

test('pausing and stopping survive a reopen, and never save a half-moved load',async()=>{
 const disk=memory();let r=await open(disk);
 r.begin(plan(r));run(r,3);r.pause();await r.settled();
 r=await open(disk);
 assert(r.job.paused);near(r.soil.looseKg,r.soil.dugKg);
 const before=r.job.moved;assert.equal(r.tick(5),false);assert.equal(r.job.moved,before);
 r.stop();await r.settled();
 r=await open(disk);assert(r.job.done);
});

test('untouched ground stores nothing and reset clears the save',async()=>{
 const disk=memory();let r=await open(disk);
 assert.equal(r.shown,null);assert.equal(disk.disk.size,0);
 r.begin(plan(r));r.setSpeed(3);run(r,30);await r.settled();
 assert(disk.disk.size>0);assert(r.shown);
 r.reset();await r.settled();
 assert.equal(disk.disk.size,0);assert.equal(r.shown,null);
});

test('damaged ground or a damaged job opens a usable worksite',async()=>{
 const disk=memory();let r=await open(disk);
 r.begin(plan(r));run(r,20);await r.settled();
 const work=disk.disk.get('work/iron-ridge');
 disk.disk.set('work/iron-ridge',{...work,plan:{}});
 r=await open(disk);assert.equal(r.job,null);assert(r.soil.looseKg>0);
 for(const k of disk.disk.keys())disk.disk.set(k,'junk');
 r=await open(disk);assert.equal(r.soil.looseKg,0);
 const p=plan(r);r.begin(p);r.setSpeed(3);run(r,60);await r.settled();
 r=await open(disk);near(r.soil.looseKg,p.kg,.2);
});

test('the game still digs where storage is refused',async()=>{
 const r=await open(null);assert.equal(r.saving,false);
 r.begin(plan(r));r.setSpeed(3);run(r,60);assert(r.job.done);
});
