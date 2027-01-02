import test from 'node:test';
import assert from 'node:assert/strict';
import {createSites} from '../src/sites.js';
import {createWorksite} from '../src/worksite.js';
import {paint} from '../src/earthwork.js';
import {land,shore,waterLevel} from '../src/land.js';
import {memory} from './memory-store.js';
import {live} from '../src/lay.js';

// Draw a stroke at a place and send people, the way the town's list does.
async function dig([x,z,ft,ax,az,bx,bz],people,seconds){
 live.length=0;
 const sites=createSites(createWorksite(Promise.resolve(memory()))),{crew}=sites;await sites.ready;sites.home.managed=true;
 const at=sites.sketch({x,z}),cells=new Map();
 paint(cells,{x:ax,z:az},{x:bx,z:bz},.25,false,ft*.3048,p=>at.soil.height(p.x,p.z),0,60,at.soil.shut);
 const stations=sites.survey(cells,at),plan=sites.plan(stations,{tools:'shovels'});
 if(!plan.crew)return {plan};
 sites.begin({stations,plan,options:{tools:'shovels'},bank:null});await new Promise(r=>setTimeout(r,10));
 // A search for a way that isn't there is what makes the game stutter.
 let came=0,t=0,lost=0,watched=null;const spots=[];
 for(;t<seconds&&crew.job&&!crew.job.done;t+=.1){
  if(came<people&&t>.2+came*.8){crew.pickup.enter('p'+came);crew.staff(++came);const p=crew.site.parts.at(-1);if(p)spots.push({x:p.x,z:p.z})}
  if(watched!==crew.space){watched=crew.space;const path=watched.path;watched.path=(a,b)=>{const way=path(a,b);if(!way)lost++;return way}}
  crew.pickup.advance(.1,()=>{});sites.tick(.1,Infinity);
  if(Math.round(t*10)%50===0)await new Promise(r=>setImmediate(r));
 }
 return {plan,crew,t,lost,spots,done:!!crew.job?.done,moved:crew.job?.moved??0};
}
test('nobody comes in through deep water',async()=>{
 const r=await dig([-4522.59,-36754.80,5,-.95,-1.76,2.30,1.62],1,90);
 assert(r.moved>100,'moved '+r.moved+' kg');assert(r.lost<5,r.lost+' searches for a way that is not there');
 const [p]=r.spots,deep=shore(p.x,p.z).d<0?waterLevel(p.x,p.z)-land(p.x,p.z):0;assert(deep<.6,'came in '+deep.toFixed(1)+' m under water');
});
test('ground nobody can walk to says so before anyone is sent',async()=>{
 for(const spot of [[-26848.22,-21907.57,-3,-.74,-1.07,1.73,2.36],[-21285.35,-42581.63,-1,-1.02,-2,2.17,.45]]){
  const r=await dig(spot,1,300);
  assert(r.done||/walk/.test(r.plan.error??''),'stood there after '+r.moved+' of '+r.plan.kg+' kg');
 }
});
test('nobody freezes beside a bush when the pit edge turns them towards it',async()=>{
 const r=await dig([-890.0223411619663,2137.2251510620117,-1,-0.01482081413269043,-2.3387181758880615,1.099299967288971,2.597088396549225],2,400);
 assert(r.done,'moved '+Math.round(r.moved)+' of '+Math.round(r.plan.kg)+' kg');
});
