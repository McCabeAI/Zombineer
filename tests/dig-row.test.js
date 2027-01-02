import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document??={getElementById:()=>null};
const {createSites}=await import('../src/sites.js');
const {createWorksite}=await import('../src/worksite.js');
const {createDiggers}=await import('../src/diggers.js');
const {live}=await import('../src/lay.js');
const {LOOSE_DENSITY,NATIVE_DENSITY}=await import('../src/soil.js');
const {memory}=await import('./memory-store.js');

const later=ms=>new Promise(r=>setTimeout(r,ms));
async function open(disk=memory()){live.length=0;const sites=createSites(createWorksite(Promise.resolve(disk)));await sites.ready;return sites}
const marks=(w,d,top)=>{const m=new Map();for(let i=-w;i<=w;i++)for(let j=-d;j<=d;j++)m.set(i+4096*j,{x:i/4,z:j/4,top});return m};
const dig=(sites,x,z,m)=>sites.begin({stations:sites.survey(m,{x,z},{tools:'shovels'}),options:{tools:'shovels'}});
// What the save says was moved, in kg. Nought when no dirt came or went.
async function adrift(sites,disk){
 sites.rest();await sites.home.world.flush?.();await later(20);let kg=0;
 for(const [key,v] of disk.disk)if(key.startsWith('ground/')&&v)for(let i=0;i<4096;i++)kg+=v[i+4096]/1e4*.0625*LOOSE_DENSITY-(v[i]<<16>>16)/1e4*.0625*NATIVE_DENSITY;
 return kg;
}

test('crews at digs side by side keep clear of each other, and all the dirt stays',async()=>{
 const disk=memory(),sites=await open(disk);
 dig(sites,300,400,marks(5,2,-.5));dig(sites,304,404,marks(5,2,-.4));dig(sites,301,397,marks(4,2,-.4));await later(50);
 let least=9;
 for(let t=0,k=0;t<1500&&(sites.project||sites.queue.length);t+=.1,k++){
  sites.crew.staff(3);sites.tick(.1,Infinity);if(k%50===0)await later(0);
  const all=sites.list.flatMap(s=>s.site.parts.filter(p=>p.type==='driver'));
  for(let i=0;i<all.length;i++)for(let j=0;j<i;j++)least=Math.min(least,Math.hypot(all[i].x-all[j].x,all[i].z-all[j].z));
 }
 assert(!sites.project&&!sites.queue.length,'all three are done');assert(least>.45,'as close as '+least);
 const kg=await adrift(sites,disk);assert(Math.abs(kg)<15,'adrift by '+kg);
});

test('ground dug earlier is never shown flat while the dig next door opens',async()=>{
 const disk=memory(),sites=await open(disk);
 dig(sites,300,400,marks(5,2,-.5));await later(50);
 for(let t=0;t<900&&sites.project;t+=.1){sites.crew.staff(3);sites.tick(.1,Infinity)}
 const was=sites.change(300,400);assert(was<-.4);sites.rest();await sites.home.settled();
 const again=await open(disk);await again.load({x:300,z:400},30);
 dig(again,301,403,marks(3,2,-.4));
 for(let n=0;n<40;n++){assert(Math.abs(again.change(300,400)-was)<.01,'reads '+again.change(300,400));await (n<20?null:later(1))}
});

test('somebody with a load nobody can place puts it down where they stand',()=>{
 let spilt=0,dropped=0;
 const soil={height:()=>0},space={stands:()=>false,spot:p=>p,step:()=>true,path:(a,b)=>[b]};
 const crew=createDiggers(soil,{space,inner:0,saved:[{x:5,z:5,yaw:0,load:24}]},{next:()=>null,place:()=>({x:9,z:9}),spots:()=>[],spill(){spilt++},take:()=>0,drop(_,kg){dropped+=kg},done(){}});
 crew.staff(1);for(let t=0;t<30;t+=.1)crew.advance(.1);
 assert.equal(spilt,1);assert.equal(dropped,24);assert.equal(crew.load,0);
});

test('a load put down outside the work lands where the ground can hold it',()=>{
 let to=null;
 const soil={height:()=>0},space={stands:()=>false,spot:p=>p,step:()=>true,path:(a,b)=>[b]};
 const crew=createDiggers(soil,{space,inner:0,saved:[{x:13,z:9,yaw:.8,load:24}]},{next:()=>null,place:()=>({x:2,z:2}),spots:()=>[],spill(){},take:()=>0,drop(trip){to=trip.to},done(){}});
 crew.staff(1);for(let t=0;t<60;t+=.1)crew.advance(.1);
 assert(to&&Math.hypot(to.x,to.z)<7.25,'dropped at '+JSON.stringify(to));
});
