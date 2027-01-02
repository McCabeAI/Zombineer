import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.document??={getElementById:()=>null};
const {createSites}=await import('../src/sites.js');
const {createWorksite}=await import('../src/worksite.js');
const {land,waterLevel,shore}=await import('../src/land.js');
const {channel,bank}=await import('../src/region.js');
const {NODE}=await import('../src/world-save.js');
const {live,changeAt}=await import('../src/lay.js');
const {memory}=await import('./memory-store.js');

const {abs,hypot,round}=Math,later=ms=>new Promise(r=>setTimeout(r,ms));
// A fresh map, or one read back from `disk`.
async function open(disk=memory()){live.length=0;const sites=createSites(createWorksite(Promise.resolve(disk)));await sites.ready;return sites}
const marks=(w,d,top)=>{const m=new Map();for(let i=-w;i<=w;i++)for(let j=-d;j<=d;j++)m.set(i+4096*j,{x:i/4,z:j/4,top});return m};
// Everybody who could help is here. Runs until the drawing is done.
async function work(sites,most=1500,each=()=>{},people=3){
 let t=0;for(;t<most;t+=.1){
  const s=sites.crew;if(!sites.project&&!sites.queue.length)break;
  s.staff(people);sites.tick(.1,Infinity);each(t);if(round(t*10)%100===0)await later(0);
 }
 return t;
}
const weight=sites=>{let cut=0,fill=0;const seen=new Set();for(const s of sites.list)for(let n=0;n<6561;n++){const k=(round(s.x/NODE)-40+n%81)+','+(round(s.z/NODE)-40+(n/81|0));if(seen.has(k))continue;seen.add(k);cut+=s.soil.layers.cut[n];fill+=s.soil.layers.fill[n]}return {cut,fill}};

test('people dig a hole on a hillside, pile the dirt beside it, and it is still there after closing the game',async()=>{
 const disk=memory(),sites=await open(disk),at={x:300,z:400};
 assert(abs(land(303,400)-land(297,400))+abs(land(300,403)-land(300,397))>.3,'a slope');
 const stations=sites.survey(marks(5,3,-.6),at,{tools:'shovels'});assert.equal(stations.length,1);
 sites.begin({stations,options:{tools:'shovels'}});await later(100);
 await work(sites);
 assert(!sites.project);assert(sites.change(300,400)<-.5,'dug '+sites.change(300,400));
 const {cut,fill}=weight(sites);assert(cut>0&&fill>0);
 sites.rest();await sites.home.settled();
 const again=await open(disk);await again.load(at,20);
 assert(abs(again.change(300,400)-sites.change(300,400))<.001);
});

test('a job in hand carries on where it was after closing the game',async()=>{
 const disk=memory(),sites=await open(disk);
 sites.begin({stations:sites.survey(marks(8,4,-.8),{x:300,z:400},{tools:'shovels'}),options:{tools:'shovels'}});await later(100);
 for(let t=0;t<60;t+=.1){sites.crew.staff(2);sites.tick(.1,Infinity)}
 const {moved}=sites.crew.job;assert(moved>50);sites.rest();await sites.home.settled();
 const again=await open(disk);assert(again.project);await later(50);assert(again.crew.job.moved>moved-400);
 await work(again);assert(!again.project);assert(again.change(300,400)<-.4);
});

test('a second drawing waits its turn',async()=>{
 const sites=await open(),dig=(x,z)=>sites.begin({stations:sites.survey(marks(3,2,-.3),{x,z},{tools:'shovels'}),options:{tools:'shovels'}});
 assert.equal(dig(300,400),true);assert.equal(dig(312,404),false);assert.equal(sites.queue.length,1);await later(100);
 await work(sites);assert(sites.change(300,400)<-.2&&sites.change(312,404)<-.2);
});

test('the river runs into a ditch dug from several spots, as one water',async()=>{
 const sites=await open(),z=300,x=channel(z)+bank(z)+6,m=new Map();
 const {soil}=sites.sketch({x,z});for(let i=-30;i<=30;i++)for(let j=-1;j<=1;j++)if(!soil.shut(i/4,j/4))m.set(i+4096*j,{x:i/4,z:j/4,top:-1.2});
 const stations=sites.survey(m,{x,z},{tools:'shovels'});assert(stations.length>1);
 sites.begin({stations,options:{tools:'shovels'}});await later(100);await work(sites,2500,()=>{},6);
 assert(!sites.project);for(let t=0;t<120;t+=.5)sites.tick(.5,Infinity);assert.equal(sites.waters.list.length,1);
 const {water:w}=sites.waters.list[0],far=round((x+6)/NODE)-w.nodeX+(round(z/NODE)-w.nodeZ)*w.size;
 assert(w.depth[far]>.1,'wet at the far end '+w.depth[far]);
 assert(w.ground[far]+w.depth[far]+w.datum<waterLevel(channel(z),z)+.1);
 const a=w.audit();assert(abs(a.adrift)<.01,'lost '+a.adrift);
});

test('the excavator is driven to a big job, works its way along, and stays there',async()=>{
 const sites=await open(),at={x:9,z:-104},stations=sites.survey(marks(25,6,-.9),at,{tools:'all'});
 assert(stations.length>1&&stations.every(s=>s.rig));assert(stations[0].travel>400,'a long way from Iron Ridge');
 // It never stands on ground it has dug, and each mark belongs to one spot.
 const dug=[];for(const s of stations){assert(dug.every(p=>hypot(p.x-s.x,p.z-s.z)>2.5));for(const p of s.marks){const r=hypot(p.x-s.x,p.z-s.z);assert(r>3.2&&r<7.25)}dug.push(...s.marks)}
 sites.begin({stations,options:{tools:'digger'}});await later(100);
 assert(sites.crew.fetching&&sites.crew.trip>30);
 await work(sites,1500,()=>{},1);
 assert(!sites.project);assert(sites.home.away&&sites.digger.at);
 for(const [u,v] of [[-5,0],[0,0],[5,0]])assert(sites.change(at.x+u,at.z+v)<-.8,'dug at '+u);
 // The next one is close by, so there is no long drive.
 assert(sites.digger.minutes({x:20,z:-90})<2);
});
test('it does not come for a small one',async()=>{
 const sites=await open();assert(!sites.survey(marks(4,3,-.6),{x:9,z:-104},{tools:'all'})[0].rig);
});

test('the parked excavator is in the way of the next dig, but not of its own',async()=>{
 const sites=await open(),spot={x:9,z:-103};
 const near=sites.sketch(spot).soil;assert(!near.shut(0,0)&&!near.shut(1,1));
 sites.digger.set(spot);
 const later=sites.sketch(spot).soil;
 assert(later.shut(0,0)&&later.shut(1.5,1.5),'nobody digs from under it');assert(!later.shut(5,0));
 const p=sites.plan([{x:spot.x+4.5,z:spot.z,marks:[{x:spot.x+4.5,z:spot.z,top:-.3},{x:spot.x+4.75,z:spot.z,top:-.3}]}],{tools:'shovels'});
 assert(p.crew,p.error);assert(Math.hypot(p.to.x+4.5,p.to.z)>2.6+p.radius*.8,'the pile keeps clear of it');
});
test('a big cut with no room for one pile is split, and all of it gets dug',async()=>{
 const sites=await open(),at={x:300,z:400},m=marks(22,10,-.9);
 const stations=sites.survey(m,at,{tools:'shovels'}),plan=sites.plan(stations,{tools:'shovels'});
 assert(plan.crew,plan.error);assert.equal(stations.reduce((n,s)=>n+s.marks.length,0),m.size);
 sites.begin({stations,options:{tools:'shovels'}});await later(100);
 await work(sites,6000);
 assert(!sites.project);let left=0;for(const p of m.values())if(sites.change(at.x+p.x,at.z+p.z)>-.7)left++;
 assert(left<.03*m.size,'left '+left+' of '+m.size);
});
test('a deep pit between a river and trees finds room for its dirt in several piles',async()=>{
 const sites=await open(),at={x:24.75,z:300},m=new Map();
 for(let i=-17;i<=16;i++)for(let j=-11;j<=11;j++)if(!(i>7&&j<-5))m.set(i+4096*j,{x:i/4,z:j/4,top:-1.5});
 const stations=sites.survey(m,at,{tools:'shovels'}),plan=sites.plan(stations,{tools:'shovels'});
 assert(plan.crew,plan.error);assert(stations.length>1);assert.equal(stations.reduce((n,s)=>n+s.marks.length,0),m.size);
 // No pile on the marks, in the river or right on top of another one.
 const piles=stations.flatMap(s=>s.piles);
 for(const p of piles){for(const q of m.values())assert(Math.hypot(at.x+q.x-p.x,at.z+q.z-p.z)>p.r);assert(!sites.waters.wet(p.x,p.z,0))}
 piles.forEach((p,i)=>piles.slice(i+1).forEach(q=>assert(Math.hypot(p.x-q.x,p.z-q.z)>.5*Math.max(p.r,q.r))));
});
test('a job cut up for the excavator keeps the plan it was given, and what it misses is dug by hand',async()=>{
 const sites=await open(),at={x:26,z:300},l=new Map();
 for(let i=-20;i<=8;i++)for(let j=-8;j<=6;j++)if(!(i>-1&&j<-3))l.set(i+4096*j,{x:i/4,z:j/4,top:-1.5});
 const st=sites.survey(l,at,{tools:'all'}),m={rig:st[0].rig&&st.length>1,l,st};
 assert(m?.rig,'no spot for the excavator');const plan=sites.plan(m.st,{tools:'digger'});assert(plan.crew,plan.error);
 sites.begin({stations:m.st,options:{tools:'digger'}});await later(100);
 // The work list must never think it is over between two spots.
 const job=sites.crew;let gaps=0;const tick=sites.tick;sites.tick=(...a)=>{const r=tick(...a);if(sites.project&&!(job.job&&!job.job.done))gaps++;return r};
 await work(sites,3000);sites.tick=tick;assert(!sites.project);assert.equal(gaps,0);assert(sites.crew.job.moved>plan.kg*.9,'the total covers every spot');
 let left=0;for(const p of m.l.values())if(sites.change(at.x+p.x,at.z+p.z)>-1.2)left++;assert(left<.03*m.l.size,'left '+left);
});
test('a drawing looked at a little at a time ends the same as one worked out at once',async()=>{
 for(const [at,m] of [[{x:300,z:400},marks(22,10,-.9)],[{x:24.75,z:300},marks(16,11,-1.5)],[{x:24.75,z:300},marks(14,9,-.9)]]){
  const sites=await open(),once=sites.survey(m,at),plan=sites.plan(once,{tools:'shovels'});
  const other=await open(),work=other.surveying(m,at);let steps=0,r;
  while(!(r=work.next()).done){steps++;assert.equal(r.value,undefined)}
  assert(steps>20,'in small pieces');assert.deepEqual(r.value,once);
  // The plans behind it are at hand, so none is made a second time.
  const quote=other.quoting(r.value,{tools:'shovels'}).next();
  assert(quote.done);assert.deepEqual(quote.value,plan);
 }
});

test('somebody called back for a dig close by is one person, not two',async()=>{
 const sites=await open(),at={x:300,z:400},{crew}=sites;
 sites.begin({stations:sites.survey(marks(5,3,-.6),at,{tools:'shovels'}),options:{tools:'shovels'}});await later(100);
 await work(sites);crew.pickup.advance(.1);
 crew.leave('a',false);for(let i=0;i<20;i++)crew.pickup.advance(.1);
 const seen=()=>sites.list.flatMap(s=>s.pickup.people.map(p=>({x:p.x+s.x,z:p.z+s.z}))),was=seen();assert.equal(was.length,1,'on the way home');
 sites.begin({stations:sites.survey(marks(3,3,-.6),{x:325,z:400},{tools:'shovels'}),options:{tools:'shovels'}});await later(100);
 crew.pickup.recall('a',true);for(let i=0;i<50;i++)crew.pickup.advance(.1);
 const back=seen();assert.equal(back.length,1);
 crew.pickup.enter('a');const now=seen();assert.equal(now.length,1);
 assert(hypot(now[0].x-back[0].x,now[0].z-back[0].z)<2,'starts from where they stood');
});
test('after a dig by the river nobody waits in the water',async()=>{
 for(const x of [26,27,28]){
  const sites=await open();sites.begin({stations:sites.survey(marks(4,4,-.6),{x,z:300}),options:{tools:'shovels'}});await later(100);
  await work(sites);assert(!sites.project);for(let i=0;i<300;i++)sites.tick(.1,Infinity);
  for(const p of sites.crew.site.parts)assert(waterLevel(p.x,p.z)-land(p.x,p.z)<.1||shore(p.x,p.z).d>0,'in the river at '+p.x.toFixed(1)+','+p.z.toFixed(1)+' from '+x);
 }
});

test('a crew works round a car somebody has left there, before the plan or after it, and still finishes',async t=>{
 const {actors}=await import('../src/driver.js'),{fleet}=await import('../src/fleet.js'),{vehicle,clash}=await import('../src/solids.js');
 const car=fleet.vehicles.find(p=>p.type==='taxi'),at={x:39095.3,z:-7075.4},spot={x:at.x+3.5,z:at.z,yaw:.3};t.after(()=>actors.moved.clear());
 for(const late of [false,true]){
  actors.moved.clear();const sites=await open();if(!late)actors.moved.set(car,spot);
  const all=marks(8,6,-.8),{soil,...mid}=sites.sketch(at);for(const [k,p] of all)if(soil.shut(at.x+p.x-mid.x,at.z+p.z-mid.z))all.delete(k);
  assert.equal(all.size<221,!late);
  sites.begin({stations:sites.survey(all,at,{tools:'shovels'}),options:{tools:'shovels'}});await later(100);let worst=0;
  const touch=()=>Math.max(0,...sites.list.map(s=>clash(vehicle('taxi',{x:spot.x-s.x,z:spot.z-s.z,yaw:spot.yaw},'car').map(b=>({...b,lo:-9,hi:9})),s.space.movers().filter(p=>p.who))?.depth??0));
  const took=await work(sites,900,now=>{if(late&&now>30&&!actors.moved.size&&!touch())actors.moved.set(car,spot);if(actors.moved.size)worst=Math.max(worst,touch())});
  assert(!sites.project,'not finished after '+took);assert(worst<.05,'somebody is '+worst+' m into the car');assert(sites.change(at.x,at.z)<-.7);
  if(!late)assert(abs(sites.change(spot.x,spot.z))<.01);
 }
});
