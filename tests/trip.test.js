import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld} from '../src/world-save.js';
import {createTown} from '../src/town.js';
import {campPeople} from '../src/camp-people.js';
import {siteKeys,treeCrew} from '../src/tree-crew.js';
import {ends,walk,drive,stops} from '../src/camp-ways.js';
import {faults} from './crew-solid-check.js';
import {memory} from './memory-store.js';

// Getting to Iron Ridge in the pickup. The Ridge itself is a stand-in.
async function open(store=memory(),ridge={job:null,present:0,staff(n){ridge.present=n}}){
 const world=createWorld(store);await world.load([...siteKeys(),'work/town']);
 const crew=treeCrew(world);return {world,store,crew,ridge,town:createTown(world,campPeople(crew),ridge)};
}
const dig=(r,most=3)=>{r.job={done:false,plan:{crew:{fewest:1,most}}}};
const stock=c=>c.logs+c.waiting+c.job.truck.load+c.held;
function run({town,crew},until,limit=900){
 for(let i=0;i<limit*5;i++){
  if(until())return i/5;
  town.advance(.2);if(i%2===0)assert.deepEqual(faults(crew),[],'at '+i/5);
 }
 assert.fail('it never happened');
}
const mended=async()=>{const g=await open();g.crew.equip(true);g.town.state.fixed=150;g.town.drop('fix');return g};

test('the pickup drives out of Camp and back the same way in',()=>{
 const out=drive('out','camp'),back=drive('camp','out'),end=out.at(out.seconds),home=back.at(back.seconds);
 assert(out.clear&&back.clear);
 assert(Math.hypot(end.x-ends.out.x,end.z-ends.out.z)<1);assert(Math.hypot(home.x-stops.camp.x,home.z-stops.camp.z)<1);
});

test('people with nothing to fetch ride out together and bring the pickup home',async()=>{
 const g=await mended(),{town,crew,ridge}=g;
 for(const id of ['wood','water','garden'])town.drop(id);run(g,()=>crew.job.workers.every(w=>w.step==='idle'));
 dig(ridge);run(g,()=>crew.job.workers.some(w=>w.step==='drive'));
 run(g,()=>ridge.present===3);assert(crew.job.lent);assert.equal(town.state.pickup,'ridge');
 ridge.job.done=true;ridge.present=0;
 run(g,()=>town.state.people.every(p=>p.site==='camp'));
 assert.equal(town.state.pickup,'camp');assert(!crew.job.lent&&crew.job.pickup);
 run(g,()=>crew.job.workers.every(w=>w.step==='idle'&&w.seat===undefined));assert.equal(crew.job.workers.length,6);
});

test('they walk while the pickup is broken',async()=>{
 const g=await open(),{town,crew,ridge}=g;for(const id of ['wood','water','garden','fix'])town.drop(id);
 dig(ridge);run(g,()=>ridge.present>0);assert(!crew.job.lent);assert.equal(town.state.pickup,'camp');
});

test('wood keeps coming by hand while the pickup is away, and no log is lost',async()=>{
 const g=await mended(),{town,crew,ridge}=g;for(const id of ['water','garden'])town.drop(id);
 dig(ridge,1);const lost=()=>crew.cut.size-stock(crew);
 run(g,()=>town.state.people.some(p=>p.site==='ridge'));const had=crew.cut.size;const was=town.state.clock;
 run(g,()=>crew.cut.size>had+4);assert(was<town.state.clock);assert(lost()<=Math.ceil(town.state.clock/150));
 ridge.job.done=true;ridge.present=0;run(g,()=>town.state.people.every(p=>p.site==='camp'));
});

test('the trip is the same watched or not, and survives closing the game',async()=>{
 const a=await mended(),b=await mended();
 for(const {town,ridge} of [a,b]){for(const id of ['wood','water','garden'])town.drop(id);town.advance(60);dig(ridge)}
 for(let i=0;i<600;i++)a.town.advance(.1);for(let i=0;i<4;i++)b.town.advance(15);
 const where=g=>g.town.state.people.map(p=>p.site+(p.rode?'+':''));assert.deepEqual(where(a),where(b));assert.equal(a.crew.job.lent,b.crew.job.lent);
 // Close the game while it is away, and carry on.
 await a.world.flush();assert(a.crew.job.lent);const c=await open(a.store,a.ridge);
 assert(c.crew.job.lent);assert.deepEqual(where(c),where(a));
 c.ridge.job.done=true;c.ridge.present=0;run(c,()=>c.town.state.people.every(p=>p.site==='camp'));assert(!c.crew.job.lent);
});

test('changing the list all the time never strands the pickup or anybody',async()=>{
 const g=await mended(),{town,crew,ridge}=g;let seed=7;const roll=n=>(seed=(seed*16807)%2147483647)%n;let rides=0,was=false;
 for(let i=0;i<9000;i++){
  if(i%90===0){
   if(!ridge.job||ridge.job.done)dig(ridge,1+roll(3));else if(roll(3)===0){ridge.job.done=true;ridge.present=0}
   const ids=['wood','water','garden','ground'],id=ids[roll(4)];
   [()=>town.more(id),()=>town.fewer(id),()=>town.restore(id==='ground'?'wood':id),()=>town.drag(id,roll(4))][roll(4)]();
  }
  town.advance(.2);if(i%3===0)assert.deepEqual(faults(crew),[],'at '+i/5);
  if(crew.job.lent&&!was)rides++;was=!!crew.job.lent;
  assert.equal(crew.job.workers.length+town.state.people.filter(p=>p.site!=='camp').length,6);
 }
 assert(rides>1,'rides: '+rides);
 if(ridge.job)ridge.job.done=true;ridge.present=0;
 run(g,()=>town.state.people.every(p=>p.site==='camp')&&!crew.job.lent);
});
