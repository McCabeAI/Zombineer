// The dump truck at a dig away from Iron Ridge, whole jobs from start to finish.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document??={getElementById:()=>null};
const {createSites}=await import('../src/sites.js');
const {createWorksite}=await import('../src/worksite.js');
const {x:X,z:Z}=await import('../src/dig-site.js');
const {live}=await import('../src/lay.js');
const {overlaps,vehicle,excavator,person}=await import('../src/solids.js');
const {actors}=await import('../src/driver.js');
const {memory}=await import('./memory-store.js');

const {round}=Math,later=ms=>new Promise(r=>setTimeout(r,ms));
async function open(disk=memory()){live.length=0;const sites=createSites(createWorksite(Promise.resolve(disk)));await sites.ready;return sites}
// An egg-shaped hole, as a finger draws one.
const egg=(a,b,top)=>{const m=new Map();for(let i=-40;i<=40;i++)for(let j=-40;j<=40;j++){const x=i/4,z=j/4,u=.94*x+.34*z,v=.94*z-.34*x;if((u/a)**2+(v/b)**2<=1)m.set(i+4096*j,{x,z,top})}return m};
// How deep the worst overlap is between the machines and the people on screen.
function touching(){
 const list=[],put=(l,d)=>list.push(...l.map(s=>({...s,x:s.x+d.x-X,z:s.z+d.z-Z})));
 for(const d of actors.digs){
  if(d.parts.some(p=>p.type==='digTracks')&&d.parts.some(p=>p.type==='digBucket'))put(excavator(d.parts.map(p=>({...p})),d),d);
  for(const p of d.parts){if(p.type==='driver')list.push(...person(p,'person').map(s=>({...s,x:s.x-X,z:s.z-Z})));if(p.type==='dumpTruck'&&p.scale)list.push(...vehicle('dumpTruck',p,'truck').map(s=>({...s,x:s.x-X,z:s.z-Z})))}
 }
 return Math.max(0,...overlaps(list).map(o=>o.depth));
}
async function work(sites,people,until=()=>false,most=2500){
 let t=0,worst=0;
 for(;t<most;t+=.1){
  if(!sites.project&&sites.hauler.idle||until())break;
  sites.crew.staff(people);sites.tick(.1,Infinity);
  if(round(t*10)%10===0)worst=Math.max(worst,touching());if(round(t*10)%50===0)await later(0);
 }
 return {t,worst};
}
async function start(dx,dz,ft,disk){
 const sites=await open(disk),at={x:X+dx,z:Z+dz},m=egg(5.4,4.2,-ft*.3048);await sites.load(at,30);
 const stations=sites.survey(m,at,{tools:'all'});assert(stations.at(-1).truck,'the truck is loaded straight from the bucket');assert(stations.every(s=>s.rig||s.clear),'nobody digs by hand');
 const plan=sites.plan(stations,{tools:'digger'});assert(!plan.error,plan.error);assert(plan.loads>0);
 sites.begin({stations,options:{tools:'digger'}});await later(100);return {sites,at,m,plan};
}
const left=(sites,at,m)=>[...m.values()].filter(p=>sites.change(at.x+p.x,at.z+p.z)>p.top*.85).length;
const hauled=sites=>sites.hauler.heaps.reduce((n,p)=>n+p.kg,0);

test('two people dig a hole with the excavator and the dump truck hauls all of it away',async()=>{
 const {sites,at,m,plan}=await start(24,4,2);const {worst}=await work(sites,2);
 assert(!sites.project);assert.equal(left(sites,at,m),0);assert(worst<.05,'overlap '+worst);
 assert(Math.abs(hauled(sites)-plan.kg)<plan.kg*.1,hauled(sites)+' of '+plan.kg);
});

test('one person alone runs the excavator and the truck in turn, and closing the game halfway loses nothing',async()=>{
 const disk=memory(),{sites,at,m,plan}=await start(24,4,2,disk);let drove=0;
 const a=await work(sites,1,()=>{if(sites.hauler.manned)drove++;return hauled(sites)>plan.kg*.3});
 assert(sites.project&&drove);assert(a.worst<.05,'overlap '+a.worst);
 const had=hauled(sites)+sites.hauler.load;sites.rest();await sites.home.settled();
 const again=await open(disk);await again.load(at,30);await later(50);assert(again.project);const has=hauled(again)+again.hauler.load;assert(Math.abs(has-had)<1,has+' after '+had);
 const b=await work(again,1);
 assert(!again.project);assert.equal(left(again,at,m),0);assert(b.worst<.05,'overlap '+b.worst);
 assert(Math.abs(hauled(again)-plan.kg)<plan.kg*.1,hauled(again)+' of '+plan.kg);
});

test('trees come down first, and the bulldozer is left clear of the truck',async()=>{
 const {sites,at,m}=await start(-24,6,1);assert(sites.project.stations[0].clear);
 const {worst}=await work(sites,2);assert(!sites.project);assert.equal(left(sites,at,m),0);assert(worst<.05,'overlap '+worst);
});

test('where the excavator cannot stand, the game says what keeps it away and what that costs',async()=>{
 const sites=await open(),at={x:X+20,z:Z-14};await sites.load(at,30);
 const r=sites.survey(egg(5.4,4.2,-1),at,{tools:'all'});assert(!r.some(s=>s.rig));
 assert(['camp','stand','dirt','truck'].includes(sites.kept.why));assert(sites.kept.minutes>0);
});
