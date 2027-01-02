import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld} from '../src/world-save.js';
import {createTown} from '../src/town.js';
import {campPeople} from '../src/camp-people.js';
import {siteKeys,treeCrew} from '../src/tree-crew.js';
import {createWorksite} from '../src/worksite.js';
import {planRaise} from '../src/raise.js';
import {paint,planDig} from '../src/earthwork.js';
import {faults} from './solid-check.js';
import {faults as campFaults} from './crew-solid-check.js';
import {memory} from './memory-store.js';

// Camp, the list and Iron Ridge together, with the pickup going between them.
async function open(store=memory()){
 const world=createWorld(store);await world.load([...siteKeys(),'work/town']);
 const ridge=createWorksite(Promise.resolve(store));await ridge.ready;const crew=treeCrew(world);
 return {store,world,crew,ridge,town:createTown(world,campPeople(crew),ridge)};
}
const dig=(r,x=2,tool='shovels')=>{const c=new Map();paint(c,{x:-x,z:6},{x,z:6},r.soil.step);return Object.assign(planDig(r.soil,c,3,null,tool),{ft:3})};
const wall=()=>{const c=new Map();paint(c,{x:-3,z:5.5},{x:3,z:5.5},.25);return c};
const sites=g=>g.town.state.people.map(p=>p.site).join();
const drawn=g=>g.ridge.site.parts.filter(p=>p.type==='driver'||p.type==='crewPickup');
let n=0;
function run(g,until,limit=900){
 for(let i=0;i<limit*5;i++){
  if(until())return i/5;
  g.town.advance(.2);g.ridge.tick(.2);if(n++%2===0){assert.deepEqual(faults(g.ridge.site),[],'ridge at '+i/5);assert.deepEqual(campFaults(g.crew),[],'camp at '+i/5)}
 }
 assert.fail('it never happened: '+sites(g)+' '+g.ridge.pickup.phase);
}
const mended=async(free=true)=>{const g=await open();g.town.mend();if(free)for(const id of ['wood','water','garden'])g.town.drop(id);run(g,()=>g.crew.job.workers.every(w=>!free||w.step==='idle'));return g};

test('people ride out, the pickup parks by the dig, and everyone gets out and digs',async()=>{
 const g=await mended(),{ridge,town,crew}=g,p=dig(ridge);assert.equal(p.error,undefined);ridge.begin(p);
 run(g,()=>ridge.pickup.phase==='in');const far=ridge.pickup.pose;assert(Math.hypot(far.x,far.z)>80,'it comes in from down the road');
 const aboard=town.state.people.filter(p=>p.site==='road').length;assert(aboard>1);
 const model=()=>drawn(g).find(p=>p.type==='crewPickup');assert(model());assert.equal(model().riders.length,Math.max(0,aboard-2),'whoever isn’t in the cab is seen in the bed');
 run(g,()=>ridge.pickup.phase==='parked');
 // Close by, outside the machines' room, and not in the middle of the road.
 const spot=ridge.pickup.pose,away=Math.hypot(spot.x,spot.z),off=Math.abs(-spot.x*.48752+(spot.z-15.52)*.87311);assert(away>13&&away<30,'parked '+away);assert(off>1,'off the road by '+off);
 run(g,()=>town.state.people.filter(p=>p.site==='ridge').length===aboard);run(g,()=>ridge.job.moved>200);
 // Nobody is drawn twice and nobody is missing.
 assert.equal(drawn(g).filter(p=>p.type==='driver').length,aboard);
 // All of them go home in it together.
 town.drop('ground');run(g,()=>ridge.pickup.phase==='out');assert.equal(drawn(g).filter(p=>p.type==='driver').length,0);
 run(g,()=>town.state.people.every(p=>p.site==='camp')&&crew.job.workers.every(w=>w.step==='idle'));
 assert(!ridge.pickup.here&&!crew.job.lent&&crew.job.pickup);
});

test('a dig above wood on the list gets the pickup, even with the wood crew using it',async()=>{
 for(const wait of [151,262]){
  const g=await open(),{ridge,town}=g;town.mend();town.advance(wait);ridge.begin(dig(ridge));
  run(g,()=>ridge.pickup.phase==='parked',240);assert(town.state.people.some(p=>p.job==='wood'),'others carry on with wood');
 }
 // With wood first, wood keeps it.
 const g=await open(),{ridge,town}=g;town.mend();town.advance(151);ridge.begin(dig(ridge));town.advance(.25);town.drag('ground',3);town.more('ground');
 run(g,()=>town.state.people.some(p=>p.site==='ridge'),240);assert(!ridge.pickup.here);
});

test('the dump truck has a driver and people at the heap, and the job gets done',async()=>{
 const g=await mended(),{ridge,town}=g,p=planRaise(ridge.soil,wall(),3,{x:-12,z:3},'all',()=>false,true,(p,m)=>ridge.haulFor(p,m,null));
 assert(p.haul);p.ft=3;ridge.begin(p);let most=0,drove=false;
 run(g,()=>{const t=ridge.truck?.phase;if(t==='load')most=Math.max(most,drawn(g).filter(p=>p.type==='driver'&&p.variant>=10).length);if(t==='there')drove=true;return ridge.job.done},600);
 assert(drove);assert(most>=3,'shovelling: '+most);
 run(g,()=>town.state.people.every(p=>p.site==='camp'));assert(!ridge.pickup.here);
});

test('closing the game at any moment of the ride loses nobody',async()=>{
 for(const phase of ['in','parked','working','boarding','out']){
  let g=await mended();g.ridge.begin(dig(g.ridge));
  run(g,()=>g.ridge.pickup.phase==='in');g.town.advance(3);
  if(phase!=='in')run(g,()=>g.ridge.pickup.phase==='parked');
  if(!['in','parked'].includes(phase))run(g,()=>g.ridge.job.moved>50);
  if(['boarding','out'].includes(phase)){g.town.drop('ground');run(g,()=>g.town.state.people.some(p=>p.near))}
  if(phase==='out')run(g,()=>g.ridge.pickup.phase==='out');
  g.town.advance(1);const was=g.ridge.pickup.pose,where=sites(g);await g.world.flush();await g.ridge.settled();
  g=await open(g.store);assert.equal(sites(g),where,phase);const now=g.ridge.pickup.pose;
  assert(Math.hypot(now.x-was.x,now.z-was.z)<9,phase);
  if(!['boarding','out'].includes(phase)){run(g,()=>g.ridge.job.moved>100);g.town.drop('ground')}
  run(g,()=>g.town.state.people.every(p=>p.site==='camp')&&!g.crew.job.lent&&!g.ridge.pickup.here);
 }
});

test('changing the list all the time never strands anybody at Iron Ridge',async()=>{
 const g=await open(),{town,ridge,crew}=g;town.mend();let seed=23,rides=0,was=null;const roll=n=>(seed=(seed*16807)%2147483647)%n;
 for(let i=0;i<7000;i++){
  if(i%110===0){
   if(!ridge.job||ridge.job.done){if(ridge.job)ridge.reset();const p=dig(ridge,1+roll(3),['shovels','all'][roll(2)]);if(!p.error){ridge.begin(p);ridge.setSpeed(roll(3))}}
   const ids=['wood','water','garden','ground'],id=ids[roll(4)];
   [()=>town.more(id),()=>town.fewer(id),()=>town.restore(id==='ground'&&(!ridge.job||ridge.job.done)?'wood':id),()=>town.drag(id,roll(4)),()=>town.more('ground')][roll(5)]();
  }
  town.advance(.2);ridge.tick(.2);if(i%3===0)assert.deepEqual(faults(ridge.site),[],'at '+i/5);
  const now=ridge.pickup.phase;if(now==='in'&&was!=='in')rides++;was=now;
  const here=town.state.people.filter(p=>p.site==='ridge').length,seen=drawn(g).filter(p=>p.type==='driver').length;
  assert(seen<=here+town.state.people.filter(p=>p.site==='road').length,'drawn '+seen+' of '+here+' at '+i/5);
 }
 assert(rides>1,'rides: '+rides);if(ridge.job&&!ridge.job.done)town.drop('ground');for(const id of ['wood','water','garden'])town.drop(id);
 run(g,()=>town.state.people.every(p=>p.site==='camp')&&!crew.job.lent&&!ridge.pickup.here);
});

// Camp and the list alone, with somewhere to send people.
async function camp(store){
 const world=createWorld(store);await world.load([...siteKeys(),'work/town']);const crew=treeCrew(world);
 const ridge={job:null,present:0,staff(n){this.present=n}};return {world,crew,ridge,town:createTown(world,campPeople(crew),ridge)};
}
const everyone=g=>{g.ridge.job={done:false,plan:{crew:{most:6}}};g.town.advance(1);for(const id of ['wood','water','garden'])g.town.drop(id);for(let i=0;i<6;i++)g.town.more('ground')};

test('everybody called to Iron Ridge gets there, wherever they and the pickup are',async()=>{
 // In the first three the last cutter has to bring the pickup home from the
 // woods. In the others several people reach the tailgate together.
 for(const wait of [15,18,21,240,300,333]){
  const g=await camp();g.town.mend();g.town.advance(wait);everyone(g);
  for(let i=0;i<1200;i++){g.town.advance(.5);assert.deepEqual(campFaults(g.crew),[],wait+' at '+i/2)}
  assert(g.town.state.people.every(p=>p.site==='ridge'),wait+': '+sites(g));
 }
});

test('closing the game just as the pickup leaves keeps the pickup',async()=>{
 const store=memory();let g=await camp(store);g.town.mend();everyone(g);
 for(let i=0;i<4000&&g.town.state.pickup!=='road';i++)g.town.advance(.1);assert.equal(g.town.state.pickup,'road');
 await g.world.flush();g=await camp(store);assert.equal(g.town.state.pickup,'road');assert(g.town.state.people.some(p=>p.rode));
 g.ridge.job={done:true,plan:{crew:{most:6}}};g.town.drop('ground');g.town.advance(900);assert(g.crew.job.pickup&&!g.crew.job.lent);
 // A game that lost it before this was fixed gets it back.
 g.crew.job.lent=true;g.crew.job.pickup=false;g.crew.start();g.town.advance(1);await g.world.flush();
 const old=await camp(store);assert(old.crew.job.pickup&&!old.crew.job.lent);
});
