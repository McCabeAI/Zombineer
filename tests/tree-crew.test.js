import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld} from '../src/world-save.js';
import {PACE,SITE,YARD,siteKeys,treeCrew,woods,choose,slots,treeKey,stockKey,workKey} from '../src/tree-crew.js';
import {stops,stacks,bulk,drive,walk} from '../src/camp-ways.js';
import {standing,working} from '../src/crew-art.js';
import {WALK,PATH} from '../src/pace.js';
import {quickest} from '../src/crew-choice.js';
import {actors,simulatedWild} from '../src/driver.js';
import {fleet,vehicleSizes} from '../src/fleet.js';
import {box,intersects} from '../src/districts.js';
import {faults} from './crew-solid-check.js';
import {memory} from './memory-store.js';

async function open(store=memory()){
 const world=createWorld(store);await world.load(siteKeys());
 return Object.assign(treeCrew(world),{world});
}
// The trees by Camp are quickest by hand. With those gone, the next job goes to
// the pickup when there is one.
const NEAR=24;
async function start(pickup,logs=12,store){
 const crew=await open(store);
 if(pickup){crew.order(NEAR);crew.advance(5000);crew.equip(true)}
 crew.order(logs);assert.equal(crew.job.method,pickup?'truck':'foot');
 crew.before=pickup?NEAR:0;return crew;
}
// Every cut tree is at Camp, waiting in the woods, on the truck or in hand.
const balanced=crew=>assert.equal(crew.cut.size,crew.logs+crew.waiting+crew.job.truck.load+crew.held);
const far=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

test('logs count only once they have reached Camp',async()=>{
 for(const pickup of [false,true]){
  const crew=await start(pickup);
  let first;
  for(let t=0;t<2000&&!crew.finished;t++){
   const before=crew.logs;crew.advance(1);balanced(crew);
   if(crew.logs===before)continue;
   first??={t,cut:crew.cut.size-crew.before};
   // Whoever adds a log is standing at the rack, not out in the woods.
   assert(crew.job.workers.some(w=>far(crew.pose(w),YARD)<8));
  }
  assert(first.t>20&&first.cut>1,'first delivery after '+first.t+' s');
  assert.equal(crew.logs,12+crew.before);assert.equal(crew.cut.size,crew.logs);assert.equal(crew.waiting,0);
  assert(crew.job.workers.every(w=>far(w.at,YARD)<8||far(w.at,stops.camp)<6));
 }
});

test('the crew takes the quickest way it has the tools for',async()=>{
 const way=(id,minutes,...needs)=>({id,minutes,needs});
 const ways=[way('hands',90),way('shovels',20,'shovels'),way('digger',4,'digger')];
 assert.equal(quickest(ways,new Set()).id,'hands');
 assert.equal(quickest(ways,new Set(['shovels'])).id,'shovels');
 assert.equal(quickest(ways,new Set(['shovels','digger'])).id,'digger');
 const crew=await open();
 assert.equal(crew.plan(12).best.id,'foot');
 assert.equal(crew.plan(12,true).best.id,'foot','the nearest trees are a short carry');
 assert(!crew.cut.size&&!crew.job.on,'planning changes nothing');
 crew.order(NEAR);crew.advance(5000);
 const {ways:both,best}=crew.plan(12,true);
 assert.equal(best.id,'truck');assert.equal(both.length,2);
 assert(best.minutes<both.find(w=>w.id==='foot').minutes);
});

test('the time shown before starting is the time it takes',async()=>{
 for(const pickup of [false,true]){
  const crew=await open();crew.equip(pickup);
  const {minutes}=crew.plan(12).best;
  crew.order(12);crew.advance(minutes*60-1);assert(!crew.finished);
  assert(Math.abs(crew.left()*60-1)<.01);
  crew.advance(1.01);assert(crew.finished);
 }
});

test('time away does the same work as time spent watching',async()=>{
 const watched=await open(),away=await open();
 for(const c of [watched,away]){c.equip(true);c.order(24)}
 for(let i=0;i<9000;i++){watched.advance(1/30);if(i%50===0)working(watched)}
 away.advance(300);
 assert(away.cut.size>10&&away.logs>0);
 assert.deepEqual([...away.cut.keys()],[...watched.cut.keys()]);
 for(const k of ['logs','waiting'])assert.equal(away[k],watched[k]);
 assert.deepEqual(away.job.truck,watched.job.truck);
 away.job.workers.forEach((w,i)=>{
  const p=away.pose(w),q=watched.pose(watched.job.workers[i]);
  assert.equal(w.step,watched.job.workers[i].step);
  assert(far(p,q)<1e-5);
 });
});

test('closing at any moment resumes without losing or doubling a log',async()=>{
 const store=memory();let crew=await start(true,12,store);
 const steps=new Set();
 for(let i=0;i<160&&!crew.finished;i++){
  crew.advance(3.7);await crew.world.flush();
  const {cut,logs,waiting,job}=crew,was=job.workers.map(w=>crew.pose(w));
  job.workers.forEach(w=>steps.add(w.step));
  crew=await open(store);
  assert.deepEqual([...crew.cut.keys()].sort(),[...cut.keys()].sort());
  assert.equal(crew.logs,logs);assert.equal(crew.waiting,waiting);balanced(crew);
  // At most a second of work is repeated.
  crew.job.workers.forEach((w,j)=>assert(far(crew.pose(w),was[j])<10));
 }
 assert(crew.finished);assert.equal(crew.logs,12+NEAR);
 for(const s of ['drive','unload','carry'])assert(steps.has(s),s);
});

test('gaining or losing the pickup midway still brings every log home',async()=>{
 for(const at of [20,60,100,150,205,240])for(const first of [true,false]){
  const crew=await open();crew.order(NEAR);crew.advance(5000);crew.equip(first);crew.order(12);
  crew.advance(at);crew.equip(!first);
  assert.equal(crew.job.method,first?'foot':crew.job.method);
  crew.advance(5000);
  assert(crew.finished,'stuck after '+at);assert.equal(crew.logs,12+NEAR);balanced(crew);
 }
});

test('the pickup drives clear of everything and never spins on the spot',()=>{
 const [width,length]=vehicleSizes.pickup;
 const parked=fleet.vehicles.filter(p=>Math.hypot(p.x,p.z)<30).map(p=>{const [w,d]=vehicleSizes[p.type];return box(p.x,p.z,p.yaw,w/2,d/2)});
 const rack=box(YARD.x,YARD.z,YARD.yaw,...bulk.camp),trees=woods().filter(p=>far(p,SITE)<26);
 for(const to of ['woods','camp']){
  const leg=drive(to);let last=leg.at(0);
  assert(far(last,stops[to==='camp'?'woods':'camp'])<.01);
  for(let t=.1;t<=leg.seconds;t+=.1){
   const p=leg.at(t),turn=Math.abs(Math.atan2(Math.sin(p.yaw-last.yaw),Math.cos(p.yaw-last.yaw)));
   assert(far(p,last)<1,'jumped');assert(turn<=far(p,last)*.55+.02,to+' turns on the spot at '+t.toFixed(1));
   const body=box(p.x,p.z,p.yaw,width/2,length/2);
   for(const b of [...parked,rack])assert(!intersects(body,b),to+' hits something at '+t.toFixed(1));
   for(const q of trees)assert(!intersects(body,box(q.x,q.z,0,.3,.3)));
   last=p;
  }
  const end=leg.at(leg.seconds),goal=stops[to];
  assert(far(end,goal)<.01&&Math.cos(end.yaw-goal.yaw)>.99,'parks facing out');
 }
});

test('people find a clear way between Camp, the woods and every tree',()=>{
 for(const a of slots.camp)for(const b of slots.woods)assert(walk(a,b)&&walk(b,a));
 assert.deepEqual(woods(),choose().map(p=>({...p})),'run choose() again and save its answer in crew-trees.js');
 assert(woods().length>=24,woods().length+' trees');
});

test('a tree and the job that cut it land in one write',async()=>{
 const store=memory(),crew=await open(store);crew.order(6);await crew.world.flush();
 while(!crew.cut.size)crew.advance(.5);
 await crew.world.flush();
 const [tree]=crew.cut.values(),batch=store.writes.at(-1);
 assert(batch.includes(treeKey(tree))&&batch.includes(workKey(SITE)));
});

test('cut trees leave the scenery, and stumps and logs take their place',async()=>{
 const crew=await open();crew.order(12);crew.advance(300);
 actors.cut=crew.has;
 const gone=woods().filter(simulatedWild);
 actors.cut=null;
 assert.equal(gone.length,crew.cut.size);
 const list=standing(crew);
 assert.equal(list.filter(p=>p.type==='stump').length,crew.cut.size);
 assert(crew.logs>0);
 assert.equal(list.filter(p=>p.type==='log').length,crew.logs+crew.waiting);
});

test('the crew stops when the woods are used up, and pausing holds the work',async()=>{
 const crew=await open(),total=crew.most;
 crew.order(1000);crew.advance(60);crew.pause();
 const before=structuredClone(crew.job);crew.advance(500);
 assert.deepEqual(crew.job,before);
 crew.start();crew.advance(20000);
 assert(crew.finished);assert.equal(crew.logs,total);assert.equal(crew.most,0);
 assert.equal(crew.job.workers.length,PACE.workers);
});

test('starting over clears only this crew, and a damaged save opens fresh',async()=>{
 const store=memory(),crew=await open(store);
 store.disk.set('ground/0,0',new Uint16Array(8192));
 crew.order(12);crew.advance(300);await crew.world.flush();
 crew.reset();await crew.world.flush();
 assert.deepEqual([...store.disk.keys()],['ground/0,0']);
 for(const [key,bad] of [[workKey(SITE),{v:3,on:true,workers:[{step:'dance'}]}],[stockKey(YARD),'junk'],[treeKey(woods()[0]),[null]]]){
  const next=await open(store);next.order(12);next.advance(300);await next.world.flush();
  store.disk.set(key,bad);
  const again=await open(store);
  assert.equal(again.cut.size,0);assert.equal(again.logs,0);assert(!again.job.on);
  await again.world.flush();assert.equal(store.disk.size,1);
 }
});

// Watch a whole job and stop at the first thing found inside another.
function watch(crew,step=.2){
 for(let t=0;t<3000&&!crew.finished;t+=step){
  crew.advance(step);assert.deepEqual(faults(crew),[],'after '+t.toFixed(1)+' s');
 }
 assert(crew.finished,'the job never ends');
}
test('nobody and nothing shares a space through whole jobs',async()=>{
 for(const pickup of [false,true])for(const logs of [6,24]){
  const crew=await start(pickup,pickup?Math.min(12,logs):logs);watch(crew);
  assert.equal(crew.logs,pickup?NEAR+Math.min(12,logs):logs);
 }
});

test('nothing overlaps when the pickup comes or goes midway',async()=>{
 for(const at of [47,131,203])for(const first of [true,false]){
  const crew=await open();crew.order(NEAR);crew.advance(5000);crew.equip(first);crew.order(12);
  crew.advance(at);crew.equip(!first);assert.deepEqual(faults(crew),[]);watch(crew);
  assert.equal(crew.logs,12+NEAR);
 }
});

test('coming back after any time away finds nothing overlapping',async()=>{
 const store=memory();let crew=await start(true,12,store);
 while(!crew.finished){
  crew.advance(7.3);await crew.world.flush();crew=await open(store);
  assert.deepEqual(faults(crew),[]);
 }
 assert.equal(crew.logs,12+NEAR);
});

test('a save with people inside each other is put right when it loads',async()=>{
 for(const old of [true,false]){
  const store=memory(),crew=await open(store);crew.order(12);
  while(!crew.held)crew.advance(1);
  crew.advance(5);crew.pause();await crew.world.flush();
  const job=structuredClone(store.disk.get(workKey(SITE))),[a,b]=job.workers,{cut,logs,waiting,held}=crew;
  Object.assign(b,structuredClone(a));if(old)job.v=2;
  store.disk.set(workKey(SITE),job);
  const again=await open(store);
  assert.deepEqual(faults(again),[]);assert.equal(again.cut.size,cut.size);assert.equal(again.logs,logs);
  assert(again.waiting>=waiting);
  again.start();watch(again);assert(again.logs>=12);
 }
});

test('the crew works the same when the browser refuses storage',async()=>{
 const refuse=async()=>{throw Error('refused')};
 const world=createWorld({read:refuse,write:refuse});
 await world.load(siteKeys()).catch(()=>{});
 const crew=treeCrew(world);crew.equip(true);crew.order(12);watch(crew);
 assert.equal(crew.logs,12);await world.flush().catch(()=>{});
});

test('every log stays in sight from the stump to the rack',async()=>{
 const crew=await start(true);
 for(let t=0;t<2000&&!crew.finished;t+=.25){
  crew.advance(.25);
  const moving=working(crew),trees=moving.filter(p=>p.pivot).length,both=moving.filter(p=>p.pivot&&p.scale<.99*woods().find(q=>q.x===p.x&&q.z===p.z).scale).length;
  const logs=standing(crew).filter(p=>p.type==='log').length+moving.filter(p=>p.type==='log'||p.variant>=50&&p.variant<60).length+(moving.find(p=>p.type==='crewPickup')?.variant??0);
  assert.equal(logs+trees-both,crew.cut.size,'after '+t+' s');
 }
});

test('the crew cuts the closest tree it can get a log out of',async()=>{
 const crew=await open(),left=woods().map(p=>p.x);
 assert(woods().every((p,i,all)=>!i||all[i-1].far.camp<=p.far.camp));
 assert(far(woods()[0],YARD)<4.5,'starts with the tree beside the rack');
 crew.order(18);crew.advance(5000);
 // Three people at work, so one may have to leave room and take the next.
 [...crew.cut.values()].forEach((p,i)=>{const n=left.indexOf(p.x);assert(n<6,'tree '+i+' was '+n+' further than needed');left.splice(n,1)});
 assert(!left.includes(woods()[0].x));
});

test('everyone walks at the shared speed',()=>{
 const [a,b]=[slots.rest[0],slots.woods[0]],way=walk(a,b);
 const metres=way.path.slice(1).reduce((n,p,i)=>n+far(p,way.path[i]),0);
 assert(metres/way.seconds>=WALK*.97&&metres/way.seconds<=PATH*1.01,(metres/way.seconds).toFixed(2));
});

test('nobody stands about for long with work to do',async()=>{
 const crew=await open();crew.order(12);const idle=[0,0,0];
 while(!crew.finished){
  crew.advance(.25);crew.job.workers.forEach((w,i)=>{idle[i]=w.step==='wait'?idle[i]+.25:0;assert(idle[i]<=5,w.want+' held up '+idle[i]+' s')});
 }
});
