import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document??={getElementById:()=>null};
const {createSites}=await import('../src/sites.js');
const {createWorksite}=await import('../src/worksite.js');
const {createWorld}=await import('../src/world-save.js');
const {createTown}=await import('../src/town.js');
const {campPeople}=await import('../src/camp-people.js');
const {siteKeys,treeCrew}=await import('../src/tree-crew.js');
const {live}=await import('../src/lay.js');
const {surroundings}=await import('../src/map-solids.js');
const {memory}=await import('./memory-store.js');

const {hypot,sin,cos,min}=Math,later=ms=>new Promise(r=>setTimeout(r,ms));
// Camp, the list and the digs together, with a working pickup and nobody busy.
async function open(disk=memory()){
 live.length=0;const world=createWorld(disk);await world.load([...siteKeys(),'work/town']);
 const sites=createSites(createWorksite(Promise.resolve(disk)));await sites.ready;const crew=treeCrew(world),town=createTown(world,campPeople(crew),sites.crew);
 return {disk,world,sites,crew,town};
}
const marks=(w,d,top)=>{const m=new Map();for(let i=-w;i<=w;i++)for(let j=-d;j<=d;j++)m.set(i+4096*j,{x:i/4,z:j/4,top});return m};
async function until(g,done,most,each=()=>{}){
 for(let n=0;n<most*5;n++){if(done())return n/5;g.town.advance(.2);g.sites.tick(.2,Infinity);each(n);if(n%25===0)await later(0)}
 assert.fail('it never happened: '+g.town.state.people.map(p=>p.site+(p.rode?'*':''))+' '+g.town.state.pickup+' '+g.sites.crew.pickup.phase+' '+g.sites.crew.drives);
}
const begin=async(g,at,m)=>{const stations=g.sites.survey(m,at,{tools:'shovels'});g.sites.begin({stations,options:{tools:'shovels'}});await later(60);return stations};
const idle=g=>{g.town.mend();for(const id of ['wood','water','garden'])g.town.drop(id)};
const where=g=>{const s=[g.sites.home,...g.sites.list].find(s=>s.pickup.phase),p=s?.pickup.pose;return p&&{x:p.x+s.x,z:p.z+s.z,yaw:p.yaw}};
// Nothing that was on the map is inside the pickup, wherever it goes.
function watch(){
 let land=null,worst=9;return {get worst(){return worst},look(g){
  const p=where(g);if(!p)return;if(!land||hypot(p.x-land.x,p.z-land.z)>30)land=surroundings(p,64);
  for(const f of [-2.3,-1.2,0,1.2,2.3])for(const s of [-.95,.95]){const k=land.at(p.x+f*sin(p.yaw)+s*cos(p.yaw),p.z+f*cos(p.yaw)-s*sin(p.yaw));if(k>=0)worst=min(worst,land.berth[k])}
 }};
}

for(const [name,at] of [['a hillside',{x:300,z:400}],['the meadows',{x:-420,z:260}]])test('the pickup takes people to a dig on '+name+', waits, and brings them home',async()=>{
 const g=await open(),w=watch();idle(g);await begin(g,at,marks(5,3,-.5));
 const {pickup}=g.sites.crew;
 await until(g,()=>pickup.phase==='parked',200,()=>w.look(g));
 const spot=where(g);assert(hypot(spot.x-at.x,spot.z-at.z)<60);
 await until(g,()=>g.town.state.people.some(p=>p.site==='ridge')&&g.sites.crew.job?.moved>20,200);
 assert(g.town.state.people.some(p=>p.site!=='camp'));
 await until(g,()=>!g.sites.project,1500);
 await until(g,()=>g.town.state.people.every(p=>p.site==='camp')&&g.town.state.pickup==='camp',300,()=>w.look(g));
 assert(!pickup.here&&g.crew.job.pickup&&!g.crew.job.lent);assert(w.worst>0,'clear of everything by '+w.worst);
});

test('the pickup follows the work from spot to spot, and is where it was after closing the game',async()=>{
 let g=await open();idle(g);const at={x:-420,z:260},stations=await begin(g,at,marks(50,3,-.4));assert(stations.length>1);
 await until(g,()=>g.sites.project?.index>0&&g.sites.crew.job?.moved>0,1500);
 await until(g,()=>[g.sites.home,...g.sites.list].find(s=>s.pickup.phase)===g.sites.crew.worksite,60);
 const was=where(g),sites=g.town.state.people.map(p=>p.site).join();await g.world.flush();g.sites.rest();await g.sites.home.settled();
 g=await open(g.disk);await later(60);const now=where(g);assert(now&&hypot(now.x-was.x,now.z-was.z)<.01);assert.equal(g.town.state.people.map(p=>p.site).join(),sites);
 await until(g,()=>!g.sites.project,2500);
 await until(g,()=>g.town.state.people.every(p=>p.site==='camp')&&g.town.state.pickup==='camp',300);
});

test('where the pickup can’t get in, people walk there and back and it stays at Camp',async()=>{
 const g=await open(),at={x:2778,z:40387};idle(g);const {sketch}=g.sites,{shut}=sketch(at).soil;
 await begin(g,at,new Map([...marks(5,3,-.4)].filter(([,p])=>!shut(p.x,p.z))));let rode=false;
 const look=()=>{rode||=g.sites.crew.pickup.phase!==null||g.town.state.people.some(p=>p.rode)};
 await until(g,()=>g.sites.crew.job?.moved>20,300,look);assert.equal(g.sites.crew.drives,false);
 await until(g,()=>!g.sites.project&&g.town.state.people.every(p=>p.site==='camp'),1500,look);assert(!rode);
});
