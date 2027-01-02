import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld} from '../src/world-save.js';
import {createTown} from '../src/town.js';
import {campPeople} from '../src/camp-people.js';
import {siteKeys,treeCrew} from '../src/tree-crew.js';
import {clearSpot,walk} from '../src/camp-ways.js';
import {errands} from '../src/errands.js';
import {EDGE,slots} from '../src/tree-crew.js';
import {faults} from './crew-solid-check.js';
import {memory} from './memory-store.js';

// The list with Camp's real people, walking, carrying and keeping clear of
// each other. Only Iron Ridge is a stand-in.
async function open(store=memory(),ridge={job:null,present:0,staff(n){ridge.present=n}}){
 const world=createWorld(store);await world.load([...siteKeys(),'work/town']);
 const crew=treeCrew(world);return {world,store,crew,ridge,town:createTown(world,campPeople(crew),ridge)};
}
const count=(town,id)=>town.view().list.find(r=>r.id===id)?.people.length??0;
const balanced=(crew,spent)=>assert.equal(crew.cut.size,crew.logs+crew.waiting+crew.job.truck.load+crew.held+spent);

test('every errand has places somebody can walk to',()=>{
 for(const [id,stops] of Object.entries(errands))for(const s of stops)for(const p of s.places){assert(clearSpot(p),id+' '+p.x);assert(walk(slots.rest[0],p),id+' '+p.x)}
 assert(walk(slots.rest[0],EDGE));
});

test('nobody meets anybody while the player keeps changing the list',async()=>{
 const {crew,town,ridge}=await open();let found=[],spent=0,logs=0;const spend=crew.spend;
 const acts=[()=>town.more('wood'),()=>{ridge.job={done:false,plan:{crew:{most:3}}}},()=>town.more('ground'),()=>town.more('ground'),()=>town.fewer('garden'),
  ()=>town.drag('water',0),()=>town.more('water'),()=>town.fewer('wood'),()=>{ridge.job.done=true},()=>town.more('garden'),()=>town.more('fix'),()=>town.restore('garden')];
 for(let i=0;i<12*40*4;i++){
  if(i%160===80)acts[Math.floor(i/160)%12]();
  town.advance(.25);
  const f=faults(crew);if(f.length&&found.length<6)found.push((i/4)+' s: '+f[0]);
  logs=Math.max(logs,crew.cut.size);
 }
 assert.deepEqual(found,[]);assert(logs>8,logs+' trees');
 const home=crew.job.workers.length,away=town.state.people.filter(p=>p.site!=='camp').length;
 assert.equal(home+away,6);
});

test('someone called away brings in the log in their hands first',async()=>{
 const {crew,town}=await open();
 while(crew.held<1)town.advance(.25);
 const w=crew.job.workers.find(w=>['fall','trim','carry'].includes(w.step)),had=crew.cut.size;
 const before=crew.logs+crew.waiting;town.drop('wood');
 assert(!crew.begun(w.id),'still finishing');
 town.advance(90);assert(crew.begun(w.id));assert(crew.logs+crew.waiting>before);assert.equal(crew.held,0);assert(crew.cut.size>=had);
});

test('the pickup joins in once it is mended, and the rack drives the numbers',async()=>{
 const {crew,town}=await open();const seen=new Set();let peak=0;
 for(let i=0;i<5400;i++){town.advance(1);seen.add(count(town,'wood'));peak=Math.max(peak,crew.logs)}
 assert(crew.job.pickup);assert.equal(crew.job.method,'truck');
 for(const n of [3,2,1])assert(seen.has(n),n+' people never cut wood');
 assert(peak>=36,peak+' logs');
});

test('time away does the same work as time spent watching',async()=>{
 const a=await open(),b=await open();
 for(let i=0;i<300*20;i++)a.town.advance(.05);b.town.advance(300);
 assert.deepEqual([...a.crew.cut.keys()],[...b.crew.cut.keys()]);
 assert.deepEqual(a.town.state.people,b.town.state.people);
 assert.deepEqual(a.crew.job.workers.map(w=>[w.id,w.step]),b.crew.job.workers.map(w=>[w.id,w.step]));
});

test('closing the game keeps everyone where they were',async()=>{
 const a=await open();a.town.advance(100);await a.world.flush();
 const b=await open(a.store);
 assert.deepEqual(b.crew.job.workers.map(w=>[w.id,w.task,w.step]),a.crew.job.workers.map(w=>[w.id,w.task,w.step]));
 assert.equal(b.crew.logs,a.crew.logs);
});
