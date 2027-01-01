import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld} from '../src/world-save.js';
import {PACE,SITE,siteKeys,treeCrew,route,woods,treeKey,stockKey,workKey} from '../src/tree-crew.js';
import {standing,working} from '../src/crew-art.js';
import {actors,simulatedWild} from '../src/driver.js';

function memory(disk=new Map()){
 return {disk,writes:[],async read(keys){return keys.map(k=>structuredClone(disk.get(k)))},
  async write(batch){this.writes.push(batch.map(b=>b[0]));for(const [k,v] of batch)v===undefined?disk.delete(k):disk.set(k,structuredClone(v))}};
}
async function open(store){
 const world=createWorld(store);await world.load(siteKeys());
 return Object.assign(treeCrew(world),{world});
}
// Every cut tree is a log in the pile or still with the worker who cut it.
const inHand=crew=>crew.job.workers.filter(w=>['fall','trim','carry','stack'].includes(w.step)).length;
const balanced=crew=>assert.equal(crew.cut.size,crew.logs+inHand(crew));

test('time away cuts the same trees as time spent watching',async()=>{
 const watched=await open(memory()),away=await open(memory());
 watched.start();away.start();
 for(let i=0;i<6000;i++){watched.advance(1/30);if(i%50===0)working(watched)}
 away.advance(200);
 assert(away.cut.size>10,'cut '+away.cut.size);
 assert.deepEqual([...away.cut.keys()],[...watched.cut.keys()]);
 assert.equal(away.logs,watched.logs);balanced(away);
 away.job.workers.forEach((w,i)=>{
  const p=away.pose(w),q=watched.pose(watched.job.workers[i]);
  assert.equal(w.step,watched.job.workers[i].step);
  assert(Math.hypot(p.x-q.x,p.z-q.z)<1e-6);
 });
});

test('closing at any moment resumes without losing or doubling a log',async()=>{
 const store=memory();let crew=await open(store);crew.start();
 for(let i=0;i<40;i++){
  crew.advance(3.7);await crew.world.flush();
  const {cut,logs}=crew;
  crew=await open(store);
  assert.deepEqual([...crew.cut.keys()].sort(),[...cut.keys()].sort());
  assert.equal(crew.logs,logs);assert(crew.job.on);balanced(crew);
 }
 assert(crew.logs>5);
});

test('a tree and the job that cut it land in one write',async()=>{
 const store=memory(),crew=await open(store);crew.start();await crew.world.flush();
 while(!crew.cut.size)crew.advance(.5);
 await crew.world.flush();
 const [tree]=crew.cut.values(),batch=store.writes.at(-1);
 assert(batch.includes(treeKey(tree))&&batch.includes(workKey(SITE)));
});

test('cut trees leave the scenery, and stumps and logs take their place',async()=>{
 const crew=await open(memory());crew.start();crew.advance(120);
 actors.cut=crew.has;
 const all=woods(),gone=all.filter(simulatedWild);
 actors.cut=null;
 assert.equal(gone.length,crew.cut.size);
 const list=standing(crew);
 assert.equal(list.filter(p=>p.type==='stump').length,crew.cut.size);
 assert.equal(list.filter(p=>p.type==='log').length,crew.logs);
});

test('the crew stops when the woods are used up, and pausing holds the work',async()=>{
 const crew=await open(memory()),total=woods().length;
 crew.start();crew.advance(60);crew.pause();
 const before=structuredClone(crew.job);crew.advance(500);
 assert.deepEqual(crew.job,before);
 crew.start();crew.advance(20000);
 assert(crew.finished);assert.equal(crew.logs,total);assert.equal(crew.cut.size,total);
 assert.equal(crew.job.workers.length,PACE.workers);
});

test('starting over clears only this crew, and a damaged save opens fresh',async()=>{
 const store=memory(),crew=await open(store);
 store.disk.set('ground/0,0',new Uint16Array(8192));
 crew.start();crew.advance(100);await crew.world.flush();
 crew.reset();await crew.world.flush();
 assert.deepEqual([...store.disk.keys()],['ground/0,0']);
 for(const [key,bad] of [[workKey(SITE),{v:1,on:true,workers:[{step:'dance'}]}],[stockKey(SITE),'junk'],[treeKey(woods()[0]),[null]]]){
  const next=await open(store);next.start();next.advance(100);await next.world.flush();
  store.disk.set(key,bad);
  const again=await open(store);
  assert.equal(again.cut.size,0);assert.equal(again.logs,0);assert(!again.job.on);
  await again.world.flush();assert.equal(store.disk.size,1);
 }
});

test('workers walk around the log pile, never through it',()=>{
 const c=Math.cos(SITE.yaw),n=Math.sin(SITE.yaw);
 for(let i=0;i<24;i++){
  const at=r=>a=>({x:SITE.x+r*Math.cos(a),z:SITE.z+r*Math.sin(a)}),path=route(SITE,at(9)(i*.26),at(12)(i*.26+2.9));
  for(let j=1;j<path.length;j++)for(let u=0;u<=1;u+=.02){
   const x=path[j-1].x+u*(path[j].x-path[j-1].x)-SITE.x,z=path[j-1].z+u*(path[j].z-path[j-1].z)-SITE.z;
   assert(Math.hypot((x*c-z*n)/3.35,(x*n+z*c)/2)>.95);
  }
 }
});
