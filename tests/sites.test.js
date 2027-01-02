import test from 'node:test';
import assert from 'node:assert/strict';
import {createSites} from '../src/sites.js';
import {createWorksite} from '../src/worksite.js';
import {paint} from '../src/earthwork.js';
import {surroundings} from '../src/map-solids.js';
import {memory} from './memory-store.js';

// Draw a stroke at a place and send people, the way the town's list does.
async function dig([x,z,ft,ax,az,bx,bz],people,seconds){
 const sites=createSites(createWorksite(Promise.resolve(memory()))),{crew}=sites;await sites.ready;sites.home.managed=true;
 const at=sites.sketch({x,z}),cells=new Map();
 paint(cells,{x:ax,z:az},{x:bx,z:bz},.25,false,ft*.3048,p=>at.soil.height(p.x,p.z),0,60,at.soil.shut);
 const stations=sites.survey(cells,at),plan=sites.plan(stations,{tools:'shovels'});
 if(!plan.crew)return {plan};
 sites.begin({stations,plan,options:{tools:'shovels'},bank:null});await new Promise(r=>setTimeout(r,10));
 let came=0,t=0,slow=0;const spots=[];
 for(;t<seconds&&crew.job&&!crew.job.done;t+=.1){
  if(came<people&&t>.2+came*.8){crew.pickup.enter('p'+came);crew.staff(++came);const p=crew.site.parts.at(-1);if(p)spots.push({x:p.x,z:p.z})}
  const since=performance.now();crew.pickup.advance(.1,()=>{});sites.tick(.1,Infinity);if(performance.now()-since>50)slow++;
  if(Math.round(t*10)%50===0)await new Promise(r=>setImmediate(r));
 }
 return {plan,crew,t,slow,spots,done:!!crew.job?.done,moved:crew.job?.moved??0};
}
for(const [name,spot] of [['across the creek from Camp',[-23.85,-38.95,-3,-3.95,-2.85,1.09,2.23]],['behind the Camp buildings',[-21.11,42.14,1,-1.73,-2.37,1.25,.63]]])
test('people sent to a dig '+name+' arrive where they can walk to it',async()=>{
 const r=await dig(spot,1,90);
 assert(r.moved>100,'moved '+r.moved+' kg');assert(r.slow<20,r.slow+' slow steps');
 const [p]=r.spots,w=surroundings(p,4,{wade:true});assert(w.berth[w.at(p.x,p.z)]>=.2,'came in inside something');
});
test('nobody freezes beside a bush when the pit edge turns them towards it',async()=>{
 const r=await dig([-890.0223411619663,2137.2251510620117,-1,-0.01482081413269043,-2.3387181758880615,1.099299967288971,2.597088396549225],2,400);
 assert(r.done,'moved '+Math.round(r.moved)+' of '+Math.round(r.plan.kg)+' kg');
});
