import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document??={getElementById:()=>null};
const {createSites}=await import('../src/sites.js');
const {createWorksite}=await import('../src/worksite.js');
const {createWorld,NODE,nodeAt}=await import('../src/world-save.js');
const {createTown}=await import('../src/town.js');
const {campPeople}=await import('../src/camp-people.js');
const {siteKeys,treeCrew}=await import('../src/tree-crew.js');
const {live}=await import('../src/lay.js');
const {paint,planDig}=await import('../src/earthwork.js');
const {memory}=await import('./memory-store.js');

const {hypot,abs,min,max}=Math,later=ms=>new Promise(r=>setTimeout(r,ms));
async function open(disk=memory()){
 live.length=0;const world=createWorld(disk);await world.load([...siteKeys(),'work/town']);
 const sites=createSites(createWorksite(Promise.resolve(disk)));await sites.ready;const crew=treeCrew(world),town=createTown(world,campPeople(crew),sites.crew);
 return {disk,world,sites,crew,town};
}
const close=async g=>{await g.world.flush();g.sites.rest();await g.sites.home.settled();await g.sites.home.world.flush();const n=await open(g.disk);await later(60);return n};
const marks=(w,d,top)=>{const m=new Map();for(let i=-w;i<=w;i++)for(let j=-d;j<=d;j++)m.set(i+4096*j,{x:i/4,z:j/4,top});return m};
const begin=async(g,at,m=marks(5,3,-.5))=>{const stations=g.sites.survey(m,at,{tools:'shovels'});g.sites.begin({stations,options:{tools:'shovels'}});await later(60)};
const idle=g=>{g.town.mend();for(const id of ['wood','water','garden'])g.town.drop(id)};
const where=g=>{const s=[g.sites.home,...g.sites.list].find(s=>s.pickup.phase),p=s?.pickup.pose;return p&&{x:p.x+s.x,z:p.z+s.z,yaw:p.yaw}};
const say=g=>g.town.state.people.map(p=>p.site+(p.rode?'*':'')+(p.job?':'+p.job:''))+' '+g.town.state.pickup+' '+g.sites.crew.pickup.phase;
// The pickup never jumps, and never stands or drives on dug ground.
function watch(g){
 let last=null;return ()=>{
  const p=where(g);if(p&&last)assert(hypot(p.x-last.x,p.z-last.z)<7,'it jumped '+hypot(p.x-last.x,p.z-last.z));
  if(p)for(const f of [-2,0,2])for(const s of [-.8,.8])assert(abs(g.sites.change(p.x+f*Math.sin(p.yaw)+s*Math.cos(p.yaw),p.z+f*Math.cos(p.yaw)-s*Math.sin(p.yaw)))<.2,'it is on dug ground');
  last=p;
 };
}
async function until(g,done,most,each=()=>{}){
 for(let n=0;n<most*5;n++){if(done())return n/5;g.town.advance(.2);g.sites.tick(.2,Infinity);each(n);if(n%25===0)await later(0)}
 assert.fail('it never happened: '+say(g));
}
// A trench round the pickup, or that one filled in again. `part` keeps some of it.
function ring(g,p,depth,{r=6.2,pile=false,part=()=>true,on=(x,z)=>abs(hypot(x,z)-r)<.6&&part(Math.atan2(x,z))}={}){
 const n=97,x0=nodeAt(p.x)-48,z0=nodeAt(p.z)-48,w=g.sites.home.world,had=w.readGround(x0,z0,n)??{cut:new Float64Array(n*n),fill:new Float64Array(n*n)};
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=(i-48)*NODE,z=(j-48)*NODE;if(on(x,z))had[pile?'fill':'cut'][i+j*n]=depth}
 w.writeGround(x0,z0,n,had.cut,had.fill);for(const s of g.sites.list)s.reread();g.sites.version++;
}
const at={x:300,z:400},far={x:-420,z:260};
const parked=async(g,p=at)=>{idle(g);await begin(g,p);await until(g,()=>g.sites.crew.pickup.phase==='parked'&&g.town.state.people.every(q=>q.site==='ridge')&&g.sites.crew.job?.moved>20,400,watch(g));return where(g)};
const allHome=g=>g.town.state.people.every(p=>p.site==='camp'),quiet=g=>g.town.view().resting.find(r=>r.id==='fetch')?.why,listed=g=>g.town.view().list.some(r=>r.id==='fetch');
const freed=async(g,most=400)=>{await until(g,()=>g.town.state.pickup==='camp'&&allHome(g),most,watch(g));assert(!listed(g)&&!quiet(g));assert(!g.crew.job.lent)};

for(const pile of [false,true])test(`a ${pile?'bank':'trench'} round the parked pickup keeps it there until it is gone`,async()=>{
 let g=await open();const p=await parked(g);ring(g,p,.9,{pile});
 await until(g,()=>g.sites.crew.pickup.trapped&&quiet(g),30,watch(g));assert.match(quiet(g),/can’t get out/);
 // Everybody gets home on foot, and nobody goes back for it.
 const left=await until(g,()=>allHome(g),300,watch(g));assert(left<200);assert.deepEqual(where(g),p);
 g=await close(g);assert(g.sites.crew.pickup.trapped);assert.match(quiet(g),/can’t get out/);
 const look=watch(g);for(let n=0;n<600;n++){g.town.advance(.2);g.sites.tick(.2,Infinity);look();if(n%25===0)await later(0)}
 assert(g.sites.crew.pickup.trapped&&allHome(g)&&!listed(g));assert(hypot(where(g).x-p.x,where(g).z-p.z)<.01);
 ring(g,p,0,{pile});await until(g,()=>listed(g),30,look);
 await until(g,()=>g.town.state.people.some(q=>q.site==='road'),60,look);
 await freed(g);
});
test('closed while they are on their way out on foot, or in to fetch it',async()=>{
 let g=await open();const p=await parked(g);ring(g,p,.9);
 await until(g,()=>g.town.state.people.some(q=>q.site==='road'),200,watch(g));g=await close(g);
 await until(g,()=>allHome(g),200,watch(g));assert(g.sites.crew.pickup.trapped);
 ring(g,p,0);await until(g,()=>g.town.state.people.some(q=>q.site==='road'),90,watch(g));g=await close(g);
 await until(g,()=>g.sites.crew.pickup.phase==='out',120,watch(g));g=await close(g);
 await freed(g);
});
test('with one side still open it takes the other way',async()=>{
 const g=await open(),p=await parked(g);
 // Where it meant to go, and a trench across just that.
 const {away}=g.sites.crew.pickup.save.truck,line=away.at(-1),x=line.slice(1).filter((_,i)=>i%4===0),z=line.slice(1).filter((_,i)=>i%4===1),k=x.findIndex((v,i)=>hypot(v-p.x,z[i]-p.z)>8),a=Math.atan2(x[k]-p.x,z[k]-p.z);
 ring(g,p,.9,{r:8,part:b=>Math.cos(b-a)>.9});
 await freed(g,500);
});
test('a trench dug across its way after it has set off stops it',async()=>{
 const g=await open(),p=await parked(g);
 await until(g,()=>g.sites.crew.pickup.phase==='out',300,watch(g));ring(g,p,.9,{r:9});
 await until(g,()=>g.sites.crew.pickup.trapped&&allHome(g),400,watch(g));
 ring(g,p,0,{r:9});await freed(g);
});
test('work goes on elsewhere while it is trapped',async()=>{
 const g=await open(),p=await parked(g);ring(g,p,.9);await until(g,()=>allHome(g),300,watch(g));
 await begin(g,far,marks(4,3,-.3));await until(g,()=>g.town.state.people.some(q=>q.site==='ridge'),200,watch(g));
 await until(g,()=>!g.sites.busy&&allHome(g),900,watch(g));assert(g.sites.crew.pickup.trapped);assert(hypot(where(g).x-p.x,where(g).z-p.z)<.01);
 ring(g,p,0);await freed(g);
});
test('a dig close by takes it on, trapped or not',async()=>{
 const g=await open(),p=await parked(g);ring(g,p,.9);await until(g,()=>allHome(g),300,watch(g));
 await begin(g,{x:at.x+30,z:at.z+12},marks(4,3,-.3));
 await until(g,()=>g.sites.crew.present>0,200,watch(g));assert(g.sites.crew.pickup.trapped&&!listed(g));
 ring(g,p,0);await until(g,()=>!g.sites.crew.pickup.trapped,40,watch(g));await freed(g,900);
});
test('the same at Iron Ridge, with the game closed in between',async()=>{
 let g=await open();idle(g);const {home}=g.sites,c=new Map();paint(c,{x:-2,z:6},{x:2,z:6},home.soil.step);home.begin(Object.assign(planDig(home.soil,c,3,null,'shovel'),{ft:3}));
 await until(g,()=>home.pickup.phase==='parked'&&g.town.state.people.every(q=>q.site==='ridge'),400,watch(g));
 const p=where(g);
 // Close round it on the side of the worksite, which keeps its own ground.
 const on=(x,z)=>x>=-6&&x<=6&&z>=-3.75&&z<=6&&(abs(x)>5||z>5||z<-3.1);
 ring(g,p,.9,{on});await until(g,()=>g.sites.crew.pickup.trapped,40,watch(g));g.town.drop('ground');
 await until(g,()=>allHome(g),300,watch(g));assert.deepEqual(where(g),p);
 g=await close(g);assert(g.sites.crew.pickup.trapped);ring(g,p,0,{on});await freed(g);
});

test('somebody who never gets away in the pickup walks in the end',async()=>{
 const g=await open();idle(g);await begin(g,at);await until(g,()=>g.sites.crew.pickup.phase==='parked'&&g.town.state.people.every(q=>q.site==='ridge'),400);
 // Nothing that stands still lets it leave.
 const s=g.sites.list.find(s=>s.pickup.phase),advance=s.pickup.advance;s.pickup.advance=(dt,heard)=>advance(dt,heard,null);
 await until(g,()=>g.town.state.people.every(p=>p.near),400);
 await until(g,()=>g.town.state.people.filter(p=>p.site==='camp').length>=5,400);
 s.pickup.advance=advance;await begin(g,{x:330,z:400});await until(g,()=>!g.sites.project,900);
});
