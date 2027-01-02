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
const {actors}=await import('../src/driver.js');
const {fleet}=await import('../src/fleet.js');
const {vehicle,clash,depth}=await import('../src/solids.js');
const {memory}=await import('./memory-store.js');
const {hypot,sin,cos,max}=Math,later=ms=>new Promise(r=>setTimeout(r,ms));
const taxi=fleet.vehicles.find(p=>p.type==='taxi');
const marks=(w,d,top)=>{const m=new Map();for(let i=-w;i<=w;i++)for(let j=-d;j<=d;j++)m.set(i+4096*j,{x:i/4,z:j/4,top});return m};
const at={x:-261,z:307};
const body=p=>vehicle('taxi',{x:p.x,z:p.z,yaw:p.yaw},'car').map(s=>({...s,lo:-9,hi:9}));

// The excavator crawls over, and somebody leaves a car a few steps ahead of it.
async function crawl(place){
 actors.moved.clear();live.length=0;const sites=createSites(createWorksite(Promise.resolve(memory())));await sites.ready;
 const all=marks(25,6,-.9),{soil,...mid}=sites.sketch(at);for(const [k,p] of all)if(soil.shut(at.x+p.x-mid.x,at.z+p.z-mid.z))all.delete(k);
 const stations=sites.survey(all,at,{tools:'all'});assert(stations[0].rig);sites.begin({stations,options:{tools:'digger'}});await later(100);
 let t=0,worst=0,last=null,run=0,car=null,told=0;
 for(;t<1500&&sites.project;t+=.1){
  sites.crew.staff(1);sites.tick(.1,Infinity);if(Math.round(t*10)%100===0)await later(0);
  const r=actors.digs.find(s=>s.parts.some(p=>p.type==='digTracks')&&!sites.list.some(l=>l.site===s));
  if(r){const p={x:r.x,z:r.z};if(last){const d=hypot(p.x-last.x,p.z-last.z);run+=d;if(!car&&run>5&&d>.01){car=place(p,{x:(p.x-last.x)/d,z:(p.z-last.z)/d},stations[0]);actors.moved.set(taxi,car)}}last=p;
   if(car)worst=max(worst,depth({...p,r:1.9,lo:0,hi:3},body(car)[0]))}
  if(car&&sites.crew.stuck)told++;
  if(told>600&&actors.moved.size)break;
 }
 return {sites,t,worst,car,told};
}
test('the excavator goes round a car somebody has left in its way',async t=>{
 t.after(()=>actors.moved.clear());
 const r=await crawl((p,d)=>({x:p.x+4.6*d.x,z:p.z+4.6*d.z,yaw:Math.atan2(d.x,d.z)+Math.PI/2}));
 assert(r.car);assert(r.worst<.05,r.worst+' m into the car');assert(!r.sites.project,'never got there');assert(r.told<100);
});
test('with a car where it has to stand the excavator waits, says so, and goes on when the car has gone',async t=>{
 t.after(()=>actors.moved.clear());
 const r=await crawl((p,d,s)=>({x:s.x,z:s.z,yaw:0}));
 assert(r.car);assert(r.worst<.05,r.worst+' m into the car');assert(r.sites.project);assert.match(r.sites.crew.stuck,/car is in the excavator/);
 actors.moved.clear();let n=0;for(;n<15000&&r.sites.project;n++){r.sites.crew.staff(1);r.sites.tick(.1,Infinity);if(n%100===0)await later(0)}assert(!r.sites.project);assert.equal(r.sites.crew.stuck,'');
});

// Camp, the list and the digs together, with a working pickup and nobody busy.
async function town(){
 actors.moved.clear();live.length=0;const disk=memory(),world=createWorld(disk);await world.load([...siteKeys(),'work/town']);
 const sites=createSites(createWorksite(Promise.resolve(disk)));await sites.ready;const crew=treeCrew(world),town=createTown(world,campPeople(crew),sites.crew);
 town.mend();for(const id of ['wood','water','garden'])town.drop(id);
 const all=marks(5,3,-.5),{soil,...mid}=sites.sketch(city);for(const [k,p] of all)if(soil.shut(city.x+p.x-mid.x,city.z+p.z-mid.z))all.delete(k);
 sites.begin({stations:sites.survey(all,city,{tools:'shovels'}),options:{tools:'shovels'}});await later(60);return {sites,crew,town};
}
const city={x:39095.3,z:-7075.4};
// A taxi is left across its path, `when` it comes in or drives out.
async function drive(when,gap){
 const g=await town();let worst=0,parked=0,car=null,last=null,run=0,most=0,t=0;const seen=new Set();
 for(;t<2500;t+=.2){
  g.town.advance(.2);g.sites.tick(.2,Infinity);if(Math.round(t*5)%25===0)await later(0);
  const s=[g.sites.home,...g.sites.list].find(s=>s.pickup.phase),q=s?.pickup.pose,p=q&&{x:q.x+s.x,z:q.z+s.z,yaw:q.yaw};seen.add(s?.pickup.phase);
  if(p&&s.pickup.phase===when&&last){const d=hypot(p.x-last.x,p.z-last.z);run+=d;
   if(!car&&run>8&&d>.1){const u=(p.x-last.x)/d,v=(p.z-last.z)/d;car={x:p.x+gap*u,z:p.z+gap*v,yaw:Math.atan2(u,v)+Math.PI/2};actors.moved.set(taxi,car)}}
  if(p)parked=max(parked,clash(vehicle('pickup',p,'pickup').map(b=>({...b,lo:-9,hi:9})),fleet.vehicles.filter(q=>hypot(q.x-p.x,q.z-p.z)<8).flatMap(q=>vehicle(q.type,q,q).map(b=>({...b,lo:-9,hi:9}))))?.depth??0);
  if(p&&car)worst=max(worst,clash(vehicle('pickup',p,'pickup').map(b=>({...b,lo:-9,hi:9})),body(car))?.depth??0);last=p;
  if(car&&!g.sites.project&&g.town.state.people.every(p=>p.site==='camp'))break;
 }
 return {t,worst,parked,car:!!car,phases:[...seen].join(),project:!!g.sites.project,people:g.town.state.people.map(p=>p.site).join(),pickup:g.town.state.pickup};
}
for(const when of ['in','out'])for(const gap of [7,12])test('the pickup stops for a car left '+gap+' m in front of it on its way '+when+', and everybody gets home with it',async t=>{
 t.after(()=>actors.moved.clear());const r=await drive(when,gap);
 assert(r.car);assert(r.worst<.02,r.worst+' m into the car');assert(r.parked<.02,r.parked+' m into a parked one');
 assert(!r.project);assert.equal(r.people,'camp,camp,camp,camp,camp,camp');assert.equal(r.pickup,'camp');
});
