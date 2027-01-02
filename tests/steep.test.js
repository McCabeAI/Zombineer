import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoil} from '../src/soil.js';
import {planRaise,startFill} from '../src/raise.js';
import {missing} from '../src/dozer-plan.js';
import {paint} from '../src/earthwork.js';
import {createWorld} from '../src/world-save.js';
import {memory} from './memory-store.js';

const wall=()=>{const c=new Map();paint(c,{x:-5.5,z:-2},{x:-5.5,z:2},.25);return c};
const plan=(soil,ft,tools='all',steep=true)=>planRaise(soil,wall(),ft,null,tools,()=>false,steep);
const near=(a,b,e)=>assert(Math.abs(a-b)<e,a+' vs '+b);

test('packing turns loose dirt into firm ground without changing its weight',()=>{
 const s=createSoil();s.dump(0,5,900);
 const before=s.looseKg-s.dugKg,top=s.height(0,5);
 assert(top>.2);s.pack(0,5,top);
 near(s.looseKg-s.dugKg,before,1e-6);
 assert(s.layers.cut.some(v=>v<0),'packed dirt is firm ground above the old surface');
});

test('a steep wall reaches its height, stands steeper than loose dirt and weighs what was dug',()=>{
 for(const ft of [1,3,5]){
  const s=createSoil(),p=plan(s,ft);assert.equal(p.error,undefined);
  const job=startFill(s,p);let crew=0;
  for(let n=0;!job.done&&n<90000;n++){job.advance(.1);crew=Math.max(crew,job.helpers?.length??0)}
  assert(job.done);assert.equal(job.note,'');assert.equal(crew,0,'the bucket does the packing');
  near(s.looseKg-s.dugKg,0,.01);assert(missing(s,p)<p.kg*.04,ft+' ft is short');
  const at=x=>s.height(x,0),high=Math.max(...p.points.map(q=>s.height(q.x,q.z)));
  near(high,ft*.3048,.07);
  if(ft===5){let drop=0;for(let x=-8;x<-5.5;x+=.25)drop=Math.max(drop,(at(x+.25)-at(x))/.25);assert(drop>1.4,'steepest side is '+drop)}
 }
});

test('a steep wall has a narrower foot than a loose bank, and packing costs time',()=>{
 const s=createSoil(),steep=plan(s,3),loose=plan(s,3,'all',false);
 const foot=p=>{
  const g=createSoil(),job=startFill(g,plan(g,3,'all',!!p.steep));
  for(let n=0;!job.done&&n<90000;n++)job.advance(.1);
  let cells=0;for(let x=-9;x<-3;x+=.25)if(g.height(x,0)>.08)cells++;return cells*.25;
 };
 assert(foot(steep)<foot(loose)-.5,foot(steep)+' vs '+foot(loose));
 assert.equal(steep.crew.workers,1);assert(steep.crew.minutes>loose.crew.minutes);
 assert(plan(s,3,'shovels').crew.minutes>steep.crew.minutes*2);
});

test('packed ground is saved and comes back firm',async()=>{
 const disk=memory(),n=81,cut=new Float64Array(n*n),fill=new Float64Array(n*n);
 cut[0]=-1.524;cut[1]=2.1336;cut[2]=-.3048;fill[0]=.2;
 const w=createWorld(disk);w.writeGround(-40,-40,n,cut,fill);await w.flush();
 const again=createWorld(disk);await again.load(again.groundKeys(-40,-40,n));
 const back=again.readGround(-40,-40,n);
 for(const i of [0,1,2,3])near(back.cut[i],cut[i],1e-9);
 near(back.fill[0],.2,1e-4);
});
