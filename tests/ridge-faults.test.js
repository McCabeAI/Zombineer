import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorksite} from '../src/worksite.js';
import {createRidgeDozer,pad} from '../src/ridge-dozer.js';
import {createWorld} from '../src/world-save.js';
import {loadPhysics} from '../src/physics.js';
import {x as SX,z as SZ} from '../src/dig-site.js';
import {paint} from '../src/earthwork.js';
import {planShape,smooth} from '../src/shape.js';
import {fixtures} from '../src/ridge-water.js';
import {overlaps,vehicle} from '../src/solids.js';
import {memory} from './memory-store.js';

const spin=yaw=>({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)});
// The bulldozer out by hand, and wrecks, standing wherever a test wants them.
async function stand(dozer,wrecks=[]){
 const disk=memory(),saved=createWorld(disk),[x,z,yaw]=dozer;await saved.load(['thing/iron-ridge-dozer','thing/iron-ridge-wrecks']);
 saved.set('thing/iron-ridge-dozer',{body:{x,y:.76,z,q:spin(yaw)},pose:{x:x+SX,z:z+SZ,yaw,pitch:0,roll:0,lift:0,pivot:.74,stuck:false,tipped:false}});
 saved.set('thing/iron-ridge-wrecks',{list:wrecks.map(([x,z,yaw])=>({type:'roofCar',variant:1,x,y:.05,z,q:spin(yaw),rest:false}))});
 await saved.flush();await loadPhysics();
 const w=createWorksite(Promise.resolve(disk)),d=createRidgeDozer(w);await w.ready;await d.ready;await d.bring();
 const run=(s,each)=>{for(let i=0;i<s*30;i++){w.tick(1/30);d.tick(1/30);each?.(i)}};
 return {w,d,run,go:(x,z)=>d.order({x:x+SX,z:z+SZ})};
}

test('the creek\'s stone walls stop a bulldozer driven by hand',async()=>{
 for(const [from,to] of [[[6,-2,Math.PI],[6.1,-9]],[[-6.3,-1.5,Math.PI],[-6.3,-9.5]]]){
  const {d,run,go}=await stand(from);go(...to);let worst=0;
  run(15,i=>{if(i%5===0)for(const {depth} of overlaps([...vehicle('bulldozer',{...d.spot,lift:d.pose.lift}).map(s=>({...s,of:'bulldozer'})),...fixtures]))worst=Math.max(worst,depth)});
  assert(worst<.2,'in the wall by '+worst);assert(d.spot.z>-6,'stopped short of it');
 }
});

test('a wreck left rocking on something settles, and the bulldozer can be left',async()=>{
 const {d,run,go}=await stand([4.6,5.5,Math.PI],[[4.6,-1.5,1.57]]);d.blade='push';run(3);
 go(4.6,-6);run(14);go(4.6,-9.5);run(12);for(let i=0;i<3;i++){d.backup();run(7)}run(15);
 assert.equal(d.wrecks.moving,false);assert.equal(d.moving,false);
});

test('people who come to a job shaped by machine leave the machine on it, and it outlives a reload',async()=>{
 const disk=memory(),w=createWorksite(Promise.resolve(disk)),d=createRidgeDozer(w);await w.ready;await d.ready;d.park();
 const cells=new Map(),s=smooth;paint(cells,{x:-3,z:4.5},{x:-3,z:6.1},.25,false,3*.3048,q=>w.soil.height(q.x,q.z));
 const slope=s(w.soil,cells,{x:-2.6,z:5.3},{x:.7,z:5.3});assert.equal(slope.error,undefined);
 const p=planShape(w.soil,cells,{tools:'all',slopes:[slope],busy:()=>false,truck:()=>null,yard:w.rig.yard});assert.equal(p.error,undefined);p.ft=3;
 const {name}=p.crew;w.begin(p);
 for(const n of [1,2,3])assert(Number.isFinite(w.plan.crew.pick(n).minutes));
 w.staff(1);assert.equal(w.plan.crew.name,name);assert(Number.isFinite(w.minutesLeft));
 for(let i=0;i<40;i++){w.tick(.1);d.tick(.1)}await w.settled();
 const again=createWorksite(Promise.resolve(disk));createRidgeDozer(again);await again.ready;assert(again.job);
});

test('more people can come to a hole after a reload',async()=>{
 const disk=memory(),w=createWorksite(Promise.resolve(disk));await w.ready;
 const cells=new Map();paint(cells,{x:-2,z:6},{x:2,z:6},w.soil.step);for(const q of cells.values())q.top=-3*.3048;
 const p=planShape(w.soil,cells,{tools:'all'});p.ft=3;w.begin(p);await w.settled();
 for(let round=0;round<2;round++){
  const again=createWorksite(Promise.resolve(disk));await again.ready;assert(again.job,'round '+round);
  for(const n of [1,2,4]){again.staff(n);assert(Number.isFinite(again.minutesLeft),n+' people')}
  again.tick(.1);await again.settled();
 }
});

test('a job carried on after a reload can be paused, and saving goes on',async()=>{
 const disk=memory(),w=createWorksite(Promise.resolve(disk)),d=createRidgeDozer(w);await w.ready;await d.ready;d.park();
 const cells=new Map();for(const z of [4.6,5.4])paint(cells,{x:-1.6,z},{x:1.6,z},.25);for(const q of cells.values())q.top=3*.3048;
 const p=planShape(w.soil,cells,{tools:'all',slopes:[],busy:()=>false,truck:null,yard:w.rig.yard});assert.equal(p.error,undefined);p.ft=3;
 w.begin(p);w.staff(1);for(let i=0;i<3000&&!(w.job.moved>0);i++){w.tick(.1);d.tick(.1)}await w.settled();
 const again=createWorksite(Promise.resolve(disk)),e=createRidgeDozer(again);await again.ready;await e.ready;assert(again.job);
 again.job.paused=true;again.setSpeed(2);await again.settled();assert(again.saving);
});

test('backing up stops at the edge of the worksite',async()=>{
 const {d,run}=await stand([6.5,10.6,-Math.PI/2]);let went=0;
 for(let i=0;i<9;i++){if(d.backup())went++;run(6)}
 assert(went>0&&went<9);assert(d.spot.x<pad.east+1.5,'at '+d.spot.x);
});
