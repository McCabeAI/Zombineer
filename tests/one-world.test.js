import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorksite} from '../src/worksite.js';
import {createRidgeDozer} from '../src/ridge-dozer.js';
import {createWorld} from '../src/world-save.js';
import {createTown} from '../src/town.js';
import {campPeople} from '../src/camp-people.js';
import {siteKeys,treeCrew} from '../src/tree-crew.js';
import {paint} from '../src/earthwork.js';
import {planShape} from '../src/shape.js';
import {armClear,overlaps} from '../src/solids.js';
import {drawn,faults} from './solid-check.js';
import {memory} from './memory-store.js';

// Everything at once: the creek running, wrecks lying about, and people who
// come and go as the town's list says.
const open=async(disk=memory())=>{const w=createWorksite(Promise.resolve(disk)),d=createRidgeDozer(w);await w.ready;await d.ready;d.park();return {w,d}};
function raise({w,d},a,tools='all'){
 const s=Math.sin(a),k=Math.cos(a),cells=new Map(),wrecks=d.wrecks.wrecks.solids;
 for(const r of [4.6,5.4])paint(cells,{x:r*s-1.6*k,z:r*k+1.6*s},{x:r*s+1.6*k,z:r*k-1.6*s},.25);
 for(const q of cells.values())q.top=3*.3048;
 const p=planShape(w.soil,cells,{tools,busy:q=>d.overlaps(q)||d.wrecks.overlaps(q)||!armClear(q,wrecks),truck:null,slopes:[],yard:w.rig.yard});
 assert.equal(p.error,undefined);p.ft=3;return p;
}
function clear({w,d},when){
 assert.deepEqual(faults(w.site),[],when);
 const solids=d.wrecks.wrecks.solids;
 for(const {a,b,depth} of overlaps([...drawn(w.site),...solids]))if(!!a.wreck!==!!b.wreck)assert(depth<(a.of==='bulldozer'||b.of==='bulldozer'?.15:.05),when+': '+(a.of.type??a.of)+' in '+(b.of.type??b.of));
}

// The excavator used to choose dirt right beside a wreck and wait for ever.
test('the excavator works beside wrecks and the creek, and always finishes',async()=>{
 for(const a of [.2,4.127]){
  const g=await open(),{w,d}=g;d.wrecks.tryOut();for(let i=0;i<60;i++){w.tick(.05);d.tick(.05)}
  const p=raise(g,a);assert(p.points.every(q=>armClear(q,d.wrecks.wrecks.solids)));
  w.begin(p);w.setSpeed(1);w.staff(1);let n=0;
  for(;!w.job.done&&n<12000;n++){w.tick(.05);d.tick(.05);assert(w.held<30,'waiting');if(n%5===0)clear(g,'step '+n)}
  assert(w.job.done);assert.equal(w.job.note,'');assert(Math.abs(w.water.audit().adrift)<.01);
 }
});

test('an arm with something in its way goes round it or says it is waiting',async()=>{
 const g=await open(),{w,d}=g,p=raise(g,.2);w.begin(p);w.setSpeed(1);w.staff(1);
 for(let n=0;n<1200;n++){w.tick(.05);d.tick(.05)}
 // Somebody shoves a car right up to the work.
 const spot={type:'roofCar',variant:3,x:6.4,z:3.4,yaw:.9};
 d.wrecks.wrecks.add({...spot,y:.02,rest:true});w.wrecks={list:[],get solids(){return d.wrecks.wrecks.solids}};
 let waited=0;for(let n=0;n<9000&&!w.job.done;n++){w.tick(.05);d.tick(.05);waited=Math.max(waited,w.held)}
 assert(w.job.done||waited>20,'stopped without saying so');
});

test('the town sends people to the dig while wood is cut and the creek runs',async()=>{
 const g=await open(),{w,d}=g,world=createWorld(memory());await world.load([...siteKeys(),'work/town']);
 const crew=treeCrew(world),town=createTown(world,campPeople(crew),w),row=()=>town.view().list.find(r=>r.id==='ground');
 w.begin(raise(g,Math.PI));w.setSpeed(1);
 const run=(s,until=()=>false)=>{for(let i=0;i<s*10&&!until();i++){town.advance(.1);w.tick(.1);d.tick(.1);if(i%5===0)clear(g,'second '+i/10)}};
 run(5);assert.equal(w.job.moved,0);town.more('ground');assert.equal(row().people.length,1);
 run(300,()=>w.job.done);assert(w.job.done);assert(crew.logs>0,"wood came in meanwhile");
 run(3);assert.equal(row(),undefined);assert(Math.abs(w.water.audit().adrift)<.01);
});
