import test from 'node:test';
import assert from 'node:assert/strict';
import {smoothPass} from '../src/grading.js';
import {paint,planDig,startDig} from '../src/earthwork.js';
import {createSoil} from '../src/soil.js';

const a={x:-4,z:4.5},b={x:4,z:4.5},bank={x:-5,z:-2};
const near=(actual,target)=>assert(Math.abs(actual-target)<1e-7,actual+' vs '+target);
function run(soil,cells,ft,tools='all'){
 const plan=planDig(soil,cells,ft,bank,tools);
 assert(!plan.error,plan.error);
 const work=startDig(soil,plan);
 for(let i=0;!work.done&&i<30000;i++)work.advance(.24);
 assert(work.done&&!work.note);
 near(work.moved,plan.kg);
 near(soil.dugKg,soil.looseKg);
 return plan;
}

test('a pass on untouched ground cuts a continuous ramp and banks the exact mass',()=>{
 const soil=createSoil(),cells=new Map();
 const ramp=smoothPass(soil,cells,a,b,5);
 assert.equal(soil.revision,0);
 assert(ramp.changed&&!ramp.match);
 const plan=run(soil,cells,5);
 near(soil.loose(bank.x,bank.z),plan.kg);
 for(let x=-4;x<=4;x+=soil.step)near(soil.depth(x,4.5),1.524*(x+4)/8);
 near(soil.height(0,5.5),0);
});

test('a stroke over existing steps matches their levels in either direction without free fill',()=>{
 const soil=createSoil();
 for(const [x,ft] of [[-4,1],[-1,2],[2,3]]){
  const cells=new Map();
  paint(cells,{x,z:4.5},b,soil.step);
  run(soil,cells,ft);
 }
 const forward=new Map(),reverse=new Map();
 for(const [start,end,cells] of [[a,b,forward],[b,a,reverse]]){
  const ramp=smoothPass(soil,cells,start,end,7);
  assert(ramp.match&&ramp.changed);
  near(ramp.deep,3*.3048);
 }
 for(const [i,p] of forward)near(p.grade,reverse.get(i).grade);
 const old=soil.looseKg;
 const plan=run(soil,reverse,7,'shovels');
 near(plan.stackedKg,old);
 near(soil.looseKg,old+plan.kg);
 near(soil.depth(a.x,a.z),.3048);
 near(soil.depth(b.x,b.z),3*.3048);
 for(let x=a.x+soil.step;x<=b.x;x+=soil.step){
  const drop=soil.depth(x,4.5)-soil.depth(x-soil.step,4.5);
  assert(drop>=-1e-8&&drop<.05);
 }
 assert(!smoothPass(soil,new Map(),a,b,3).changed);
});

test('short strokes and ramps through the machine leave earlier marks untouched',()=>{
 const soil=createSoil(),cells=new Map();
 paint(cells,a,a,soil.step);
 const before=structuredClone(cells);
 for(const [p,q] of [[a,a],[a,{x:4,z:-4.5}],[a,{x:19,z:1}]]){
  assert(smoothPass(soil,cells,p,q,5).error);
  assert.deepEqual(cells,before);
 }
});
