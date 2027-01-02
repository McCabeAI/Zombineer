import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld} from '../src/world-save.js';
import {PACE,SITE,YARD,GATE,CREW_MAX,siteKeys,treeCrew,pull,woods,choose,slots,treeKey,stockKey,workKey} from '../src/tree-crew.js';
import {stops,stacks,sites,bulk,drive,walk} from '../src/camp-ways.js';
import {standing,working} from '../src/crew-art.js';
import {WALK,PATH} from '../src/pace.js';
import {quickest,best,onFoot,riders} from '../src/crew-choice.js';
import {seats,freeSeats,PERSON_KG} from '../src/seats.js';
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
const NEAR=30;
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
  assert(crew.job.workers.every(w=>far(w.at,YARD)<8||far(w.at,stops.camp)<10));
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
 for(const at of [20,60,110,150,200,240])for(const first of [true,false]){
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
 for(const k of sites)for(const b of slots.piles[k])assert([...slots.camp,...slots.rest,...slots.bed[k]].some(a=>walk(a,b)&&walk(b,a)),k);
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
 for(const [pickup,logs] of [[false,6],[false,24],[true,12]]){
  const crew=await start(pickup,logs);watch(crew);
  assert.equal(crew.logs,pickup?NEAR+logs:logs);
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
  Object.assign(b,structuredClone(a),{id:b.id});if(old)job.v=2;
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
  const logs=standing(crew).filter(p=>p.type==='log').length+moving.filter(p=>p.type==='log'||p.type==='driver'&&p.variant>=50&&p.variant<60).length+(moving.find(p=>p.type==='crewPickup')?.variant??0)%8;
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
 const [a,b]=[slots.rest[0],slots.piles.woods[0]],way=walk(a,b);
 const metres=way.path.slice(1).reduce((n,p,i)=>n+far(p,way.path[i]),0);
 assert(metres/way.seconds>=WALK*.97&&metres/way.seconds<=PATH*1.01,(metres/way.seconds).toFixed(2));
});

test('nobody stands about for long with work to do',async()=>{
 const crew=await open();crew.order(12);const idle=[0,0,0];
 while(!crew.finished){
  crew.advance(.25);crew.job.workers.forEach((w,i)=>{idle[i]=w.step==='wait'?idle[i]+.25:0;assert(idle[i]<=5,w.want+' held up '+idle[i]+' s')});
 }
});

const crewOf=n=>Array.from({length:n},(_,i)=>'p'+i);
test('any number of people can do the job, in the time shown',async()=>{
 const took={};
 for(const n of [1,2,4,6,CREW_MAX])for(const pickup of [false,true]){
  const crew=await open();crew.staff(crewOf(n));
  if(pickup){crew.order(NEAR);crew.advance(20000);crew.equip(true)}
  const {minutes,workers}=crew.plan(6).best;assert.equal(workers,n);
  crew.order(6);let t=0;
  for(;!crew.finished;t+=.25){crew.advance(.25);balanced(crew);assert.deepEqual(faults(crew),[],n+' people after '+t+' s')}
  assert(Math.abs(t-minutes*60)<=.5,n+' people took '+t+' s, not '+minutes*60);
  took[n+(pickup?'p':'')]=t;
 }
 assert(took[2]<took[1]*.7&&took[4]<took[2]&&took['2p']<took['1p']);
});

test('a log is heavy, and a big one slows its carrier more',()=>{
 const pace=scale=>pull({kg:PACE.log*scale**2})*WALK;
 assert(pace(.9)<1&&pace(.9)>.7&&pace(1.2)<pace(.7)-.3);
});

test('near trees go home by hand and far ones on the pickup',async()=>{
 const spare=async metres=>{
  const store=memory(),first=await open(store);
  for(const {type,x,z,scale} of woods().filter(p=>far(p,YARD)<metres)){
   const k=treeKey({x,z});first.world.set(k,[...first.world.get(k)??[],{type,x,z,scale}]);
  }
  first.start();first.pause();await first.world.flush();return open(store);
 };
 assert.equal((await spare(0)).plan(6,true).best.id,'foot');
 const crew=await spare(30),{best,ways}=crew.plan(12,true);
 assert.equal(best.id,'truck');assert(best.minutes<ways.find(w=>w.id==='foot').minutes*.85);
 crew.equip(true);crew.order(12);let most=0,ahead=0;
 while(!crew.finished){
  const was=crew.cut.size,away=most&&(crew.job.truck.at==='camp'||crew.job.workers.some(w=>w.step==='drive'));crew.advance(.5);
  most=Math.max(most,crew.job.truck.load);if(away&&crew.cut.size>was)ahead++;
 }
 assert.equal(most,PACE.bed,'goes home full');assert(ahead,'others keep cutting while it is away');
});

test('people join and leave at any moment without a log lost',async()=>{
 const sizes=[1,4,2,6,3,0,5,1,2,8,1];
 for(const pickup of [false,true])for(const every of [9,23,41]){
  const crew=await open();
  if(pickup){crew.order(NEAR);crew.advance(20000);crew.equip(true)}
  crew.order(18);
  let t=0,n=0;const from=crew.logs;
  for(;t<4000&&(crew.short||!crew.finished);t+=.25){
   if(t%every===0&&n<sizes.length)crew.staff(crewOf(sizes[n++]));
   crew.advance(.25);balanced(crew);assert.deepEqual(faults(crew),[],'after '+t+' s');
  }
  assert.equal(crew.logs,from+18,'stuck after '+t);assert.equal(crew.waiting,0);
  assert.deepEqual(crew.people.filter(p=>p.state!=='leaving').map(p=>p.id).sort(),crewOf(sizes[n-1]));
 }
});

test('whoever is called away finishes what they hold and goes',async()=>{
 const crew=await open();crew.staff(['ann','bo']);crew.order(6);
 while(!crew.held)crew.advance(.5);
 const {id}=crew.job.workers.find(w=>['fall','trim','carry'].includes(w.step)),stay=id==='ann'?'bo':'ann',freed=[];
 const had=crew.cut.size;crew.staff([stay]);
 assert.equal(crew.people.find(p=>p.id===id).state,'leaving');
 let last;
 while(crew.people.length>1){last=crew.pose(crew.job.workers.find(w=>w.id===id));crew.advance(.25,e=>{if(e.kind==='free')freed.push(e.id)})}
 assert.deepEqual(freed,[id]);assert(far(last,GATE)<1);assert(crew.cut.size<=had+2);
 crew.staff([]);crew.advance(500);
 assert.equal(crew.people.length,0);assert(crew.short);assert.equal(crew.left(),Infinity);balanced(crew);
 crew.staff(['cy']);crew.advance(5000);assert.equal(crew.short,0);balanced(crew);
});

test('somebody called back as they reach the gate still comes',async()=>{
 const crew=await open();crew.staff(['ann','bo']);crew.order(6);crew.advance(5);crew.staff(['ann']);
 const bo=()=>crew.job.workers.find(w=>w.id==='bo');
 while(bo().step!=='leave')crew.advance(.25);
 while(bo().left>.3)crew.advance(.1);
 crew.staff(['ann','bo']);crew.advance(20);
 assert.deepEqual(crew.people.map(p=>p.id).sort(),['ann','bo']);assert(!bo().off);
});

test('crew changes land at the same moment on and off screen',async()=>{
 // Three people until six logs are in, then one.
 const run=async step=>{
  const crew=await open();crew.staff(crewOf(3));crew.order(12);const seen=[];
  for(let t=0;t<300-1e-6;t+=step)crew.advance(step,e=>{seen.push(e.kind+(e.id??''));if(e.kind==='stock')crew.staff(crewOf(crew.logs<6?3:1))});
  return [crew.logs,crew.waiting,[...crew.cut.keys()],crew.people,seen];
 };
 const jump=await run(300);assert.deepEqual(await run(.25),jump);assert.equal(jump[3].length,1);
});

test('people take whichever choice costs least, and share the work of a load',()=>{
 assert.equal(best([{kind:'walk',cost:onFoot(5)},{kind:'ride',cost:14}]).kind,'walk');
 assert.equal(best([{kind:'walk',cost:onFoot(15)},{kind:'ride',cost:20}]).kind,'ride');
 assert.equal(best([null,{kind:'no',cost:Infinity}]),null);
 const load={seats:2,left:9,there:20,load:7,room:7,each:40,alone:6.5,helped:4.5};
 assert.equal(riders({...load,crew:1}),1);assert.equal(riders({...load,crew:3}),2);
 assert.equal(riders({...load,crew:6,left:0,seats:6}),6,'with nothing left to cut everybody rides home');
});

test('people sit in the cab and the bed, never where logs lie',()=>{
 const free=o=>freeSeats('pickup',o).map(p=>p.i);
 assert.deepEqual(free(),[0,1,2,3,4,5],'two in the cab and four in the bed');
 assert.deepEqual(free({logs:7,kg:7*PACE.log}),[0,1],'a full load leaves the cab');
 assert(seats.pickup.payload>=7*PACE.log+2*PERSON_KG);
 assert.deepEqual(free({kg:seats.pickup.payload}),[],'and no more than it can carry');
 assert(!free({taken:[0,1,3]}).includes(2),'nobody climbs over somebody else');
});

test('the crew works round the pickup, rides with it and moves on with it',async()=>{
 const parked=new Set();
 for(const [n,gone,logs] of [[1,2,20],[2,4,30],[3,14,16],[6,14,12]]){
  const crew=await open();crew.staff(crewOf(n));crew.order(gone);crew.advance(20000);crew.equip(true);
  const from=crew.logs;Object.assign(crew.job,{goal:from+logs,method:'truck'});crew.start();
  let helped=0,bed=0,cab=0,both=0;
  for(let t=0;t<3000&&!crew.finished;t+=.25){
   crew.advance(.25);balanced(crew);assert.deepEqual(faults(crew),[],n+' people after '+t+' s');
   const {workers,truck}=crew.job,driver=workers.find(w=>w.step==='drive'),riders=workers.filter(w=>['drive','ride'].includes(w.step));
   if(truck.at!=='camp')parked.add(truck.at);
   assert(!riders.length||driver,'it never rolls without a driver');
   assert(riders.length*PERSON_KG+truck.load*PACE.log<=seats.pickup.payload);
   for(const w of riders){assert.equal(w.to,driver.to);const p=seats.pickup.places[w.seat];p.cab?cab++:(bed++,assert(truck.load<=p.logs,'somebody sits where the logs are'))}
   assert.equal(new Set(workers.filter(w=>w.seat!==undefined).map(w=>w.seat)).size,workers.filter(w=>w.seat!==undefined).length);
   both+=riders.length>1;helped+=workers.some(w=>w.step==='help')&&workers.some(w=>w.step==='unload');
   // Out by the trees, nobody strays from where the work is.
   if(truck.at!=='camp'&&!driver)for(const w of workers)if(w.tree?.site===truck.at)assert(far(w.tree,stops[truck.at])<31);
  }
  assert(crew.finished,n+' people got stuck');assert.equal(crew.logs,from+logs);assert.equal(crew.job.truck.at,'camp','the pickup comes home');
  assert(cab);
  if(n>1){assert(both,n+' people never rode together');assert(helped,'one hands down while another stacks')}
  if(n>2)assert(bed,'there is room in the bed');
 }
 assert(parked.size>1,'it moves on to other trees');
});

test('the pickup is never left in the woods when its people are called away',async()=>{
 for(const at of [3,12,40,90,118,150]){
  const crew=await open();crew.order(NEAR-6);crew.advance(20000);crew.equip(true);
  Object.assign(crew.job,{goal:crew.logs+12,method:'truck'});crew.start();
  crew.advance(at);crew.staff([]);
  for(let t=0;t<600&&crew.people.length;t+=.25){crew.advance(.25);balanced(crew);assert.deepEqual(faults(crew),[],'left at '+at+', after '+t+' s')}
  assert.equal(crew.people.length,0,'left at '+at);assert.equal(crew.job.truck.at,'camp','left at '+at);
  crew.staff(['cy']);crew.advance(5000);assert.equal(crew.short,0);balanced(crew);
 }
});

test('a save from before the pickup had seats opens and carries on',async()=>{
 const store=memory(),crew=await open(store);crew.order(NEAR-6);crew.advance(20000);crew.equip(true);
 Object.assign(crew.job,{goal:crew.logs+12,method:'truck'});crew.start();
 while(!crew.job.workers.some(w=>w.step==='drive'))crew.advance(.5);
 crew.pause();await crew.world.flush();
 const job=structuredClone(store.disk.get(workKey(SITE))),driver=job.workers.find(w=>w.step==='drive');
 delete driver.seat;delete driver.from;delete job.trip;delete job.site;driver.to='woods';driver.total=driver.left=drive('woods','camp').seconds;
 job.workers=job.workers.filter(w=>w===driver);store.disk.set(workKey(SITE),job);
 const again=await open(store);assert.equal(again.job.workers[0].seat,0);assert.equal(again.logs,crew.logs);
 again.start();watch(again);assert.equal(again.logs,crew.job.goal);
});
