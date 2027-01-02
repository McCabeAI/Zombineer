import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoil} from '../src/soil.js';
import {depths,paint,planDig,startDig} from '../src/earthwork.js';

const west={x:-5,z:0},east={x:5,z:0},south={x:0,z:5};
const step=createSoil().step;
const close=(a,b)=>assert(Math.abs(a-b)<1e-6,`${a} should be near ${b}`);
function mark(a,b=a){
 const cells=new Map();
 paint(cells,a,b,step);
 return cells;
}
function finish(job){
 for(let i=0;i<800&&!job.done;i++)job.advance(.25);
 assert(job.done);
 assert.equal(job.note,'');
}

test('slow and fast swipes paint the same ground, skip the tracks and erase cleanly',()=>{
 const a={x:-9,z:0},b={x:9,z:0};
 const fast=mark(a,b),slow=new Map();
 for(let x=-9;x<9;x+=step)paint(slow,{x,z:0},{x:x+step,z:0},step);
 assert.deepEqual(fast,slow);
 assert(fast.size>20);
 for(const {x,z} of fast.values())assert(Math.hypot(x,z)>=3.2&&Math.hypot(x,z)<=7.25);
 assert.equal(paint(fast,b,a,step),false);
 assert(paint(fast,west,west,step,true));
 assert(fast.size<slow.size);
 assert(paint(fast,west,west,step));
 assert.deepEqual(fast,slow);
});

test('each preset deepens only the painted cells, keeping earlier soil in the world',()=>{
 const soil=createSoil(),cells=mark(west);
 assert.deepEqual(depths,[1,2,3,5,7]);
 assert(planDig(soil,cells,1).to);
 for(const ft of depths){
  const plan=planDig(soil,cells,ft);
  close(plan.depth,ft*.3048);
  const job=startDig(soil,plan);
  finish(job);
  close(job.moved,plan.kg);
  for(const {x,z} of cells.values())close(soil.depth(x,z),ft*.3048);
  close(soil.dugKg,cells.size*step**2*ft*.3048*1650);
  close(soil.looseKg,soil.dugKg);
  assert(planDig(soil,cells,ft).error);
 }
});

test('the preview counts both loose soil and the ground beneath it once',()=>{
 const soil=createSoil(),a=soil.cutTo(-5,0,.3048,500);
 soil.dump(5,0,a);
 const cells=mark(east),plan=planDig(soil,cells,1,south);
 close(plan.kg,a+cells.size*step**2*.3048*1650);
 const job=startDig(soil,plan);
 finish(job);
 close(job.moved,plan.kg);
 close(soil.loose(0,5),plan.kg);
 close(soil.loose(5,0),0);
 close(soil.dugKg,soil.looseKg);
});

test('a small scrape avoids machine setup and each available crew stops after its transfer',()=>{
 const spot=new Map([[0,west]]);
 assert.equal(planDig(createSoil(),spot,1,east).crew.name,'Shovels');
 for(const [tools,name] of [['all','Excavator'],['shovels','Shovels'],['hands','Hands']]){
  const soil=createSoil(),plan=planDig(soil,mark(west),5,east,tools);
  assert.equal(plan.crew.name,name);
  const job=startDig(soil,plan);
  for(let i=0;i<200&&!soil.dugKg;i++)job.advance(.1);
  assert(soil.dugKg>0&&soil.looseKg===0);
  job.stopped=true;
  finish(job);
  assert(job.moved>0&&job.moved<plan.kg);
  close(soil.loose(5,0),job.moved);
  close(soil.dugKg,soil.looseKg);
  const rev=soil.revision;
  job.advance(10);
  assert.equal(soil.revision,rev);
 }
});

test('an overlapping bank or a full ring without a safe bank cannot start',()=>{
 const soil=createSoil(),ring=new Map();
 const at=i=>({x:5.25*Math.cos(i*Math.PI/12),z:5.25*Math.sin(i*Math.PI/12)});
 for(let i=0;i<24;i++)paint(ring,at(i),at(i+1),step);
 for(const plan of [planDig(soil,mark(west),1,west),planDig(soil,ring,1)]){
  assert(plan.error);
  assert.throws(()=>startDig(soil,plan));
 }
 assert.equal(soil.revision,0);
});

test('a second cut under a pile finishes after loose soil slides back into the marked area',()=>{
 const soil=createSoil();
 finish(startDig(soil,planDig(soil,mark(west),1,east)));
 const dig=planDig(soil,mark(east),1,south);
 finish(startDig(soil,dig));
 for(const {x,z} of dig.points)close(soil.depth(x,z),.3048);
 close(soil.looseKg,soil.dugKg);
});
test('a crew that cannot reach the last of the marks says so and stops',()=>{
 for(const [name,make,start] of [['dig',(soil,cells)=>planDig(soil,cells,2,null,'shovels'),startDig]]){
  const soil=createSoil(undefined,{inner:0}),cells=new Map();paint(cells,{x:0,z:-4},{x:0,z:4},soil.step,false,-.6,undefined,0);
  const plan=make(soil,cells);assert(plan.crew,plan.error);
  // Nobody can stand on the far side of this line.
  const ok=p=>p.z<1,space={stands:ok,spot:p=>p,path:(a,b)=>[b],step:(a,b)=>ok(b)||!ok(a)};
  const job=start(soil,plan,null,null,space);let t=0;for(;t<4000&&!job.done;t+=.1)job.advance(.1);
  assert(job.done,name+' never ends');assert.equal(job.note,'The rest is out of reach');assert(soil.depth(0,-3)>.5);assert(soil.depth(0,4)<.2);
 }
});
test('somebody with a full shovel and no way to the spot puts it down elsewhere and the job ends',()=>{
 const soil=createSoil(undefined,{inner:0}),cells=new Map();paint(cells,{x:-3,z:-1},{x:-3,z:1},soil.step,false,-.3,undefined,0);
 const plan=planDig(soil,cells,1,{x:5,z:0},'shovels');assert(plan.crew,plan.error);
 // The pile gets shut off as soon as the first loads are in their hands.
 let shut=false;const ok=p=>!shut||p.x<1,space={stands:ok,spot:p=>ok(p)?p:{...p,x:.9},path:(a,b)=>[b],step:(a,b)=>ok(b)||!ok(a)};
 const job=startDig(soil,plan,null,null,space);let t=0;for(;t<3000&&!job.done;t+=.1){job.advance(.1);if(job.packers.load>0)shut=true}
 assert(job.done,'never ends');
});
