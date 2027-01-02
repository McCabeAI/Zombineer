import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoil} from '../src/soil.js';
import {createWorksite} from '../src/worksite.js';
import {createRidgeDozer} from '../src/ridge-dozer.js';
import {planRaise,rehearse,spilled,startFill,strip as blades} from '../src/raise.js';
import {missing} from '../src/dozer-plan.js';
import {createHand} from '../src/crew-walk.js';
import {paint} from '../src/earthwork.js';
import {memory} from './memory-store.js';

const yard={pad:{west:-13,east:15,north:-9.5,south:13},blocks:[{x:0,z:0,w:3,h:2.8,d:4.5,yaw:-1.2}],home:{x:6.5,z:10.6,yaw:-Math.PI/2}};
const near=(a,b,e=.05)=>assert(Math.abs(a-b)<e,a+' vs '+b);
const strip=(a,b)=>{const c=new Map();paint(c,a,b,.25);return c};
const wall=()=>strip({x:-5.5,z:-2},{x:-5.5,z:2});
// A wide patch in front of the excavator.
function patch(half=.5){
 const c=new Map();
 for(let x=-7.25;x<=7.25;x+=.25)for(let z=0;z<=7.25;z+=.25){const r=Math.hypot(x,z);if(r>=3.3&&r<=7.2&&Math.abs(Math.atan2(x,z))<=half)c.set(x+','+z,{x,z})}
 return c;
}
const think=(soil,plan)=>{const r=rehearse(soil,plan,yard.home,yard);while(!r.advance(30));return plan};
const finish=job=>{for(let n=0;!job.done&&n<60000;n++)job.advance(.1);assert(job.done);return job};
const balance=s=>s.looseKg-s.dugKg;
function hole(soil,cells,depth=.6){for(const p of cells.values())soil.cutTo(p.x,p.z,depth,1e9)}

test('a wall goes up to the height asked for, from dirt that was already there',()=>{
 for(const ft of [1,3,5]){
  const soil=createSoil(),plan=planRaise(soil,wall(),ft);
  assert.equal(plan.error,undefined);
  const job=finish(startFill(soil,plan));
  assert.equal(job.note,'');near(balance(soil),0,.01);
  assert(missing(soil,plan)<plan.kg*.03,ft+' ft short by '+missing(soil,plan));
  const top=Math.max(...plan.points.map(p=>soil.height(p.x,p.z)));
  assert(top<ft*.3048+.06,ft+' ft wall came out '+top);
 }
});

test('the crew says so when there is not enough dirt, or nothing to do',()=>{
 assert.match(planRaise(createSoil(),patch(1.4),5).error,/more dirt/);
 assert.equal(planRaise(createSoil(),wall(),0).error,'Already level');
 assert.match(planRaise(createSoil(),new Map(),2).error,/Draw/);
});

test('whichever machine is really quicker gets the job, and one person does it',()=>{
 let soil=createSoil(),cells=patch();hole(soil,cells);
 let plan=think(soil,planRaise(soil,cells,0));
 assert.equal(plan.crew.name,'Bulldozer');assert.equal(plan.crew.workers,1);
 soil=createSoil();plan=think(soil,planRaise(soil,patch(),1));assert.equal(plan.crew.name,'Bulldozer');
 for(const ft of [1,2]){soil=createSoil();plan=think(soil,planRaise(soil,wall(),ft));assert.equal(plan.crew.name,'Bulldozer',ft+' ft');assert.equal(plan.crew.workers,1);assert.equal(plan.crew.touch,false,'no second machine')}
  // Both are timed on a copy of the same ground.
 soil=createSoil();plan=think(soil,planRaise(soil,patch(.6),3,null,'all',()=>false,true));assert.equal(plan.crew.name,'Excavator','steep sides need pressing, and it does that as it goes');assert.equal(plan.tries.length,2,'the bulldozer was tried');
 soil=createSoil();plan=think(soil,planRaise(soil,wall(),5,null,'all',()=>false,true));
 assert.equal(plan.crew.name,'Excavator','too thin and tall to drive on');assert.equal(plan.crew.workers,1);
});

test('the excavator takes as long on the job as the plan said, and digs the pit it planned',()=>{
 for(const [cells,ft] of [[patch(.6),3],[wall(),5]]){
  const soil=createSoil(),plan=think(soil,planRaise(soil,cells,ft,null,'all',()=>false,true));
  assert.equal(plan.crew.name,'Excavator');assert.equal(plan.source.grown,0,'the trial left the pit alone');
  const job=startFill(soil,plan);let t=0;while(!job.done&&t<5000){job.advance(.05);t+=.05}
  near(t/48+16,plan.crew.minutes,.5);
 }
});

test('trying a job out first leaves the real ground alone',()=>{
 const soil=createSoil(),cells=patch();hole(soil,cells);
 const was=soil.revision,plan=think(soil,planRaise(soil,cells,0));
 assert.equal(soil.revision,was);assert.equal(plan.source.grown,0);assert(!plan.checking);
});

test('without machines people do it, and it takes far longer',()=>{
 const soil=createSoil(),all=planRaise(soil,wall(),1),shovels=planRaise(soil,wall(),1,null,'shovels'),hands=planRaise(soil,wall(),1,null,'hands');
 assert.equal(shovels.crew.name,'Shovels');assert(!shovels.checking);
 assert(all.crew.minutes<shovels.crew.minutes&&shovels.crew.minutes<hands.crew.minutes);
});

for(const watched of [false,true])
test('a character fills a hole with the bulldozer '+(watched?'on':'off')+' screen, through closing the game half way',async()=>{
 const disk=memory();
 const open=async()=>{const w=createWorksite(Promise.resolve(disk)),d=createRidgeDozer(w);await w.ready;await d.ready;w.watched=watched;return [w,d]};
 let [w,d]=await open();
 const cells=patch();hole(w.soil,cells);const net=balance(w.soil);
 const plan=planRaise(w.soil,cells,0);think(w.soil,plan);assert.equal(plan.crew.name,'Bulldozer');
 const before=createSoil(w.soil.layers);
 w.begin(plan);w.setSpeed(1);assert(w.boarding);
 let reopened=false;
 for(let n=0;!w.job.done&&n<16000;n++){
  w.tick(.05);d.tick(.05);
  if(n%200===0)await new Promise(r=>setTimeout(r,1));
  if(!reopened&&w.job.turn>=2){
   reopened=true;assert(d.busy);await w.settled();const moved=w.job.moved;
   [w,d]=await open();near(w.job.moved,moved,2);near(balance(w.soil),net,2);assert(w.job.dozer);
  }
 }
 assert(reopened&&w.job.done);near(balance(w.soil),net,3);
 assert(missing(w.soil,w.plan)<plan.kg*.06);assert(spilled(before,w.soil,w.plan)<plan.total*.6);
 // It drives clear of the work when it's done.
 assert(w.plan.points.every(p=>!d.overlaps(p)));assert(!d.busy);
});

test('stopping the bulldozer finishes the pass and keeps what was done',async()=>{
 const disk=memory(),w=createWorksite(Promise.resolve(disk)),d=createRidgeDozer(w);await w.ready;await d.ready;
 const cells=patch();hole(w.soil,cells);const net=balance(w.soil),plan=think(w.soil,planRaise(w.soil,cells,0));
 w.begin(plan);w.setSpeed(1);
 for(let n=0;w.job.turn<2&&n<8000;n++)w.tick(.05);
 w.stop();const moved=w.job.moved;
 for(let n=0;!w.job.done&&n<4000;n++)w.tick(.05);
 assert(w.job.done&&w.job.stopped);assert(w.job.moved>=moved-5);assert(w.job.moved<plan.kg*.9);near(balance(w.soil),net,1);
});

test('the operator walks round a pit when there is a way round',()=>{
 const soil=createSoil();for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++)if(Math.hypot(i,j)<8)soil.cutTo(3+i/4,4.25+j/4,1.4,1e9);
 const hand=createHand(()=>soil);hand.out({x:-.5,z:2.6});hand.go({x:9.9,z:12.2});
 let low=0,t=0;for(;hand.walking&&t<60;t+=.05){hand.advance(.05);low=Math.min(low,hand.person.lift)}
 assert(t<20);assert(low>-.25,'went down '+low);
});

test('both machines take the dirt from where the player puts the marker',()=>{
 const soil=createSoil(),c=new Map();paint(c,{x:-5.5,z:-1.5},{x:-5.5,z:1.5},.25);
 const from={x:4.25,z:-3.75},p=planRaise(soil,c,2,from),near=q=>Math.hypot(q.x-from.x,q.z-from.z);
 assert.equal(p.error,undefined);assert(near(p.source.pits[0])<.3);
 const s=blades(soil,p);assert(near(s.pits[0])<1.5,JSON.stringify(s.pits[0]));assert(near(blades(soil,planRaise(soil,c,2)).pits[0])>6);
});
