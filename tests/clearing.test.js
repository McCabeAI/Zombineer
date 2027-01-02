import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document??={getElementById:()=>null};
const {createSites}=await import('../src/sites.js');
const {createWorksite}=await import('../src/worksite.js');
const {treesNear}=await import('../src/wood.js');
const {simulatedWild,eachActor}=await import('../src/driver.js');
const {live}=await import('../src/lay.js');
const {memory}=await import('./memory-store.js');
const {scenery,clash}=await import('../src/solids.js');

const later=ms=>new Promise(r=>setTimeout(r,ms));
async function open(disk=memory()){live.length=0;const sites=createSites(createWorksite(Promise.resolve(disk)));await sites.ready;return sites}
const marks=(w,d,top)=>{const m=new Map();for(let i=-w*4;i<=w*4;i++)for(let j=-d*4;j<=d*4;j++)m.set(i+4096*j,{x:i/4,z:j/4,top});return m};
const all=work=>{for(;;){const {done,value}=work.next();if(done)return value}};
// Runs until the trees are down and carried off, with a look at every solid
// thing there twice a second.
async function clear(sites,people=2,stop=()=>false){
 let t=0,n=0;
 for(;t<4000&&sites.project?.index===0;t+=.1){
  sites.crew.staff(people);sites.tick(.1,Infinity);if(++n%300===0)await later(0);
  if(n%5===0){const s=sites.crew.worksite,moving=s.space.movers(),still=scenery(s.site,40);
   for(const a of moving)for(const b of [...moving,...still])if(a!==b&&a.of!==b.of&&!(a.who&&b.who))assert(!((clash([a],[b])?.depth??0)>.3),'two things in one place at '+t.toFixed(0)+' s')}
  if(stop())break;
 }
 return t;
}
const rig=(sites,cells,at)=>all(sites.machine(cells,at,{bank:null,slopes:[]}));
const wood=sites=>sites.wood.piles.reduce((n,p)=>n+p.count,0);

test('the bulldozer clears the trees, every one becomes a log outside the dig, and the excavator follows',async()=>{
 const disk=memory();let sites=await open(disk);const at={x:-738,z:1848},cells=marks(7,2,-.9),stations=rig(sites,cells,at);
 const [{clear:c},...digs]=stations;assert.equal(c.by,'dozer');assert(digs.every(s=>s.rig));
 // The player hears about it first: what it costs is part of the time.
 const plan=sites.plan(stations,{tools:'digger'});assert(plan.crew,plan.error);assert.equal(plan.clearing.trees.length,c.trees.length);
 assert(plan.crew.minutes>c.minutes&&c.minutes>0);
 sites.begin({stations,plan,options:{tools:'digger'}});await later(30);
 assert(sites.crew.fetching);assert.equal(sites.crew.coming,'bulldozer');
 // Closed and opened again in the middle of it.
 await clear(sites,2,()=>sites.crew.job?.clearing?.cleared>=2);assert(sites.home.lent,'Iron Ridge has no bulldozer now');
 const before=wood(sites);sites.rest();await sites.home.settled();sites=await open(disk);await later(30);
 assert.equal(wood(sites),before);assert(sites.dozer.at);
 await clear(sites);
 assert.equal(sites.project.index,1);assert.equal(wood(sites),c.trees.length);assert(c.trees.every(t=>sites.wood.has(t)&&simulatedWild(t)));
 for(const p of sites.wood.piles)assert([...cells.values()].every(m=>Math.hypot(at.x+m.x-p.x,at.z+m.z-p.z)>2),'the stack is off the dig');
 // It is there after another reload too.
 sites.rest();await sites.home.settled();const again=await open(disk);await again.load(at,40);assert.equal(wood(again),c.trees.length);
 let moved=0;for(let t=0;t<900&&!moved;t+=.1){again.crew.staff(2);again.tick(.1,Infinity);if(!again.crew.worksite.away)moved=again.crew.job?.moved??0;if(Math.round(t*10)%300===0)await later(0)}
 assert(moved>0&&again.digger.at,'the excavator came in and dug');
});

test('without a bulldozer the excavator pushes the trees over with its arm, then digs',async()=>{
 const disk=memory();let sites=await open(disk);sites.dozer.able=false;const at={x:-738,z:1848},stations=rig(sites,marks(7,2,-.9),at),[{clear:c}]=stations;
 assert.equal(c.by,'arm');sites.begin({stations,options:{tools:'digger'}});await later(30);
 assert(sites.crew.fetching);assert.equal(sites.crew.coming,'excavator');
 await clear(sites,2,()=>sites.crew.job?.clearing?.down>=3);assert(sites.rover.at);assert(!sites.dozer.at);
 let drawn=0;eachActor(p=>{if(p.type==='digCab'&&Math.hypot(p.x-sites.rover.at.x,p.z-sites.rover.at.z)<2)drawn++});assert.equal(drawn,1,'it can be seen');
 const was={...sites.rover.at};sites.rest();await sites.home.settled();sites=await open(disk);sites.dozer.able=false;await later(30);
 assert(Math.hypot(sites.rover.at.x-was.x,sites.rover.at.z-was.z)<2.5,'it is where it was');
 await clear(sites);assert.equal(sites.project.index,1);assert.equal(wood(sites),c.trees.length);
 let moved=0;for(let t=0;t<600&&!moved;t+=.1){sites.crew.staff(2);sites.tick(.1,Infinity);if(!sites.crew.worksite.away)moved=sites.crew.job?.moved??0;if(Math.round(t*10)%300===0)await later(0)}
 assert(moved>0);assert(!sites.rover.at,'the same machine is digging now');
});

test('where no machine is coming people chop the trees, and nothing but logs is left',async()=>{
 const sites=await open(),at={x:313,z:379},stations=sites.survey(marks(4,3,-.9),at,{tools:'shovels'}),[{clear:c}]=stations;
 assert.equal(c.by,'axes');sites.begin({stations,options:{tools:'shovels'}});await later(30);assert(!sites.crew.fetching);
 const seen=new Set();await clear(sites,4,()=>{for(const p of sites.crew.job?.clearing?.parts()??[])seen.add(p.type);return false});
 assert([...seen].every(k=>['tree','pine','fir','log'].includes(k)),[...seen].join());
 assert.equal(sites.project.index,1);assert.equal(wood(sites),c.trees.length);assert(!sites.dozer.at&&!sites.rover.at);
});

test('a dig drawn over trees takes down only those in its way, and one in the open takes none',async()=>{
 const sites=await open(),at={x:313,z:379},stations=sites.survey(marks(4,3,-.9),at,{tools:'shovels'}),[{clear:c}]=stations;
 assert.equal(c.by,'axes');assert(c.trees.length<treesNear(at.x,at.z,20).length);
 assert(!sites.survey(marks(2,1,-.6),{x:300,z:400},{tools:'shovels'})[0].clear);
 // Nothing is taken down by only looking.
 assert(c.trees.every(t=>!sites.wood.has(t)&&!simulatedWild(t)));
});
