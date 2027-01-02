import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document??={getElementById:()=>null};
const {sites}=await import('../src/sites.js');
const {createWorld}=await import('../src/world-save.js');
const {createTown}=await import('../src/town.js');
const {campPeople}=await import('../src/camp-people.js');
const {siteKeys,treeCrew}=await import('../src/tree-crew.js');
const {working,makesWay}=await import('../src/crew-art.js');
const {actors}=await import('../src/driver.js');
const {createOuting}=await import('../src/outing.js');
const {around,busy,edgeOf,others}=await import('../src/neighbors.js');
const {depth,person,vehicle}=await import('../src/solids.js');
const {memory}=await import('./memory-store.js');
const later=ms=>new Promise(r=>setTimeout(r,ms));
const marks=(w,d,top)=>{const m=new Map();for(let i=-w;i<=w;i++)for(let j=-d;j<=d;j++)m.set(i+4096*j,{x:i/4,z:j/4,top});return m};
// Two crews and their trucks.
const solid=p=>p.type==='crewPickup'?vehicle('pickup',{x:p.x,z:p.z,yaw:p.yaw},'truck'):p.type==='driver'&&!(p.lift>.3)?person({x:p.x,z:p.z},'them'):[];

// The wood crew, a dig with its pickup and people, and a second crew sent into
// the middle of both, again and again.
test('another crew parks, works and leaves beside crews already at work, and never touches them',async()=>{
 const world=createWorld(memory());await world.load([...siteKeys(),'work/town']);await sites.ready;
 const crew=treeCrew(world),town=createTown(world,campPeople(crew),sites.crew);town.mend();actors.cut=p=>crew.has(p)||makesWay(p);
 const dig={x:-420,z:260},stations=sites.survey(marks(30,3,-.5),dig,{tools:'shovels'});sites.begin({stations,options:{tools:'shovels'}});await later(60);
 const trip=createOuting({site:around,busy,others});let met=[],n=0,held=0,worst=0;
 const step=()=>{
  town.advance(1/15);sites.tick(1/15,Infinity);actors.crew=working(crew);trip.tick(1/15);actors.outing=trip.parts();n++;
  held=trip.held?held+1/15:0;worst=Math.max(worst,held);if(!trip.truck)return;
  const mine=actors.outing.flatMap(p=>solid(p).map(s=>({...s,of:p.type==='driver'?'one of ours':'truck'})));
  const all=[...actors.crew.flatMap(solid),...[sites.home,...sites.list].filter(s=>Math.hypot(s.x-trip.truck.x,s.z-trip.truck.z)<100).flatMap(s=>s.space.movers().filter(q=>!q.over&&!q.guest).map(q=>({...q,x:q.x+s.x,z:q.z+s.z})))];
  for(const a of mine)for(const b of all){const d=depth(a,b);if(d>.05)met.push(trip.phase+' at '+trip.truck.x.toFixed(0)+','+trip.truck.z.toFixed(0)+' '+a.of+' '+(typeof b.of==='string'?b.of:'somebody')+' '+d.toFixed(2))}
 };
 const until=async(done,most)=>{for(let i=0;i<most*15;i++){if(done())return true;step();if(i%50===0)await later(0)}return false};
 assert(await until(()=>sites.crew.pickup.phase==='parked'&&sites.crew.job?.moved>50,300));
 const sent=[],went=[];
 for(const at of [{x:-420,z:272},{x:-432,z:256},{x:-400,z:262},{x:12,z:-36},{x:-22,z:-44},{x:52,z:-36},{x:30,z:-4}]){
  trip.send(edgeOf(at));await until(()=>!trip.thinking,60);if(trip.error){sent.push(trip.error);continue}
  assert(await until(()=>trip.phase==='working',240),'never parked, '+trip.phase+' '+trip.held);went.push(at);
  await until(()=>false,20);trip.recall();assert(await until(()=>trip.phase==='idle',240),'never left, '+trip.phase);
 }
 actors.outing=[];actors.crew=[];
 assert.deepEqual([...new Set(met)].slice(0,5),[]);assert(went.length>=5&&sent.join()==='The wood crew needs the room there','turned down: '+sent.join());assert(worst<30,'waited '+worst.toFixed(0)+' s');
});
