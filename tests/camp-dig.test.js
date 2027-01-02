import test from 'node:test';
import assert from 'node:assert/strict';
import {createSites} from '../src/sites.js';
import {createWorksite} from '../src/worksite.js';
import {createWorld} from '../src/world-save.js';
import {paint} from '../src/earthwork.js';
import {siteKeys,treeCrew,EDGE,slots} from '../src/tree-crew.js';
import {campPeople} from '../src/camp-people.js';
import {campGround,rows} from '../src/camp-ground.js';
import {ground,walk,stops,stacks,toBlock,bulk} from '../src/camp-ways.js';
import {createTown} from '../src/town.js';
import {working} from '../src/crew-art.js';
import {live,changeAt} from '../src/lay.js';
import {actors} from '../src/driver.js';
import {memory} from './memory-store.js';

// The whole town at work, with a drawing made inside Camp.
async function camp(){
 live.length=0;const home=createWorksite(Promise.resolve(memory())),sites=createSites(home);await sites.ready;
 const world=createWorld(memory());await world.load([...siteKeys(),'work/town']);
 const crew=treeCrew(world),town=createTown(world,campPeople(crew),sites.crew),yard=campGround(sites,crew);
 const tick=(dt=.1)=>{town.advance(dt);yard.tick(dt);sites.tick(dt,Infinity)};
 const draw=(at,a,b,ft)=>{
  const sk=sites.sketch(at),cells=new Map();paint(cells,a,b,.25,false,ft*.3048,p=>sk.soil.height(p.x,p.z),0,60,sk.soil.shut);
  const stations=sites.survey(cells,sk,{tools:'shovels'});return {stations,plan:stations.length?sites.plan(stations,{tools:'shovels'}):null};
 };
 const dig=(...args)=>{const {stations,plan}=draw(...args);assert(plan?.crew,plan?.error);sites.begin({stations,plan,options:{tools:'shovels',slopes:[]},bank:null})};
 const done=()=>{live.length=0;actors.folk=actors.parked=null;ground.set([],[])};
 return {home,sites,crew,town,yard,tick,draw,dig,done};
}

test('a dig between the garden and the yard finishes, and nobody at Camp walks over it or into a digger',async()=>{
 const g=await camp(),{home,sites,crew,town}=g;
 for(let i=0;i<300;i++)g.tick();
 g.dig({x:-3,z:-12},{x:-3,z:0},{x:3,z:0},-3);
 let t=0,n=0;for(;t<400&&(sites.project||t<1);t+=.1){
  if(t<2&&(town.view().list.find(r=>r.id==='ground')?.people.length??0)<2)town.more('ground');
  g.tick();
  if(n++%50===0)await new Promise(r=>setImmediate(r));
  const diggers=sites.crew.site.parts.filter(p=>p.type==='driver');
  for(const p of working(crew).filter(p=>p.type==='driver'&&!p.bed)){
   assert(Math.abs(changeAt(home.world,p.x,p.z))<.4,'somebody crossed the dig at '+t.toFixed(1));
   for(const d of diggers)assert(Math.hypot(p.x-d.x,p.z-d.z)>.6,'two people in one place at '+t.toFixed(1));
  }
 }
 assert(!sites.project,'still digging after '+t.toFixed(0)+' seconds');
 g.done();
});

test('nobody can dig under the parked pickup or the rack',async()=>{
 const g=await camp();for(let i=0;i<5;i++)g.tick();
 for(const [p,half] of [[stops.camp,bulk.pickup],[stacks.camp,bulk.camp]]){
  const {stations}=g.draw(p,{x:-3,z:0},{x:3,z:0},-2);
  for(const m of stations.flatMap(s=>s.marks))assert(toBlock(m,p,half)>=.3);
 }
 g.done();
});

test('the pickup stays off dug ground, and people go round it',()=>{
 const pit=rows([[10,-20],[10,-19.5],[10.5,-20],[10.5,-19.5]].map(([x,z])=>(Math.floor(x/.5)+512)*1024+Math.floor(z/.5)+512));
 assert.equal(pit.length,1);assert.equal(pit[0].w,.5);assert.equal(pit[0].d,.5);
 const from={x:7,z:-19.5},to={x:14,z:-19.5},near=way=>Math.min(...way.path.slice(1).flatMap((b,i)=>[0,.25,.5,.75,1].map(t=>toBlock({x:way.path[i].x+(b.x-way.path[i].x)*t,z:way.path[i].z+(b.z-way.path[i].z)*t},{...pit[0],yaw:0},[.5,.5]))));
 assert.equal(near(walk(from,to)),0);
 const open=Object.keys(stops).filter(k=>k!=='camp'&&ground.open(k,'camp'));assert(open.length>1);
 ground.set(pit,[]);
 assert(near(walk(from,to))>.3);
 // A trench right across the yard leaves the pickup where it is.
 ground.set([{x:4.5,z:-17.5,w:.5,d:12,c:1,s:0,rad:12.1}],[]);
 assert(!ground.open('out','camp'));
 ground.set([],[]);assert(ground.open('out','camp'));
});

test('there is a way out of Camp from everywhere people can get to',()=>{
 for(let x=-12;x<50;x+=3.7)for(let z=-60;z<12;z+=3.3){const p={x,z};if(walk(p,slots.rest[0],[],true))assert(walk(p,EDGE,[],true),x+','+z)}
});

test('whoever mends the pickup stands on flat ground beside it when the usual side is piled up',async()=>{
 const g=await camp(),{crew,town}=g;
 try{
  ground.set([{x:4.6,z:-17.2,w:.8,d:1.4,c:1,s:0,rad:1.7}],[]);assert(ground.rough({x:4.3,z:-17.5})&&!ground.rough({x:2.7,z:-15.8}));
  let mended=0;
  for(let i=0;i<1500;i++){
   town.advance(.1);
   for(const w of crew.job.workers)if(w.stand==='fix'&&w.step==='work'){mended++;assert(!ground.rough(w.at),'stands at '+w.at.x+','+w.at.z)}
  }
  assert(mended>50,'mended for '+mended);
 }finally{g.done()}
});
