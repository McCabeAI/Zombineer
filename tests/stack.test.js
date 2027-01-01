import test from 'node:test';
import assert from 'node:assert/strict';
import {RISE,RUN} from '../src/camera.js';
import {bankTarget,landingPoint,planBank} from '../src/bank.js';
import {paint,planDig,startDig} from '../src/earthwork.js';
import {createSoil,REACH_MIN,REACH_MAX} from '../src/soil.js';

const east={x:5,z:0},west={x:-5,z:0};
const close=(a,b)=>assert(Math.abs(a-b)<1e-6);

test('a second dig can land on the first mound, preserving both loads and the original cut',()=>{
 const soil=createSoil(),cells=new Map();
 paint(cells,west,west,soil.step);
 let total=0,lastHeight=0,radius=0;
 for(const ft of [2,5]){
  const plan=planDig(soil,cells,ft,east);
  assert.equal(plan.error,undefined);
  close(plan.stackedKg,total);
  assert(plan.radius>radius);
  radius=plan.radius;
  const job=startDig(soil,plan);
  for(let i=0;i<500&&!job.done;i++)job.advance(.25);
  assert(job.done&&!job.note);
  close(job.moved,plan.kg);
  total+=plan.kg;
  close(soil.loose(5,0),total);
  close(soil.dugKg,total);
  close(soil.depth(-5,0),ft*.3048);
  assert(soil.height(5,0)>lastHeight);
  lastHeight=soil.height(5,0);
 }
});

test('a drag over a projected crest or its flank selects that bank and checks combined spread',()=>{
 const soil=createSoil();
 soil.dump(5,0,5000);
 const before=soil.revision;
 for(const z of [0,-soil.height(5,0)*RUN/RISE]){
  const p=bankTarget(soil,{x:5,z});
  assert.deepEqual(p,east);
 }
 const near={x:5,z:2};
 const preview=planBank(soil,{kg:500,points:[near],center:near},{x:5.5,z:0});
 assert.deepEqual(preview.to,east);
 assert.match(preview.error,/cover the cut/);
 const fresh=planBank(soil,{kg:500,points:[west],center:west});
 assert.equal(fresh.stackedKg,0);
 assert.equal(fresh.error,undefined);
 assert.equal(soil.revision,before);
});

test('a tall stack accepts a reachable shoulder while keeping the combined footprint',()=>{
 const soil=createSoil();
 soil.dump(5,0,110000);
 assert(soil.height(5,0)>2.5);
 const plan=planBank(soil,{kg:1500,points:[west],center:west},east);
 assert.equal(plan.error,undefined);
 assert(plan.radius>4.65);
 const p=landingPoint(soil,plan);
 assert(p&&soil.height(p.x,p.z)>0&&soil.height(p.x,p.z)<2.5);
 const r=Math.hypot(p.x,p.z);
 assert(r>=REACH_MIN&&r<=REACH_MAX);
 soil.dump(p.x,p.z,plan.kg);
 close(soil.loose(5,0),111500);
});

test('mounds dropped on either reach ring remain selectable from the raised crest',()=>{
 for(const z of [REACH_MIN,-REACH_MAX]){
  const soil=createSoil();
  soil.dump(0,z,12500);
  const p=bankTarget(soil,{x:0,z:z-soil.height(0,z)*RUN/RISE});
  const plan=planBank(soil,{kg:1500,points:[{x:0,z:-z}]},p);
  assert.equal(plan.error,undefined);
  close(plan.stackedKg,12500);
  assert(Math.abs(plan.to.z-z)<=soil.step);
 }
});
