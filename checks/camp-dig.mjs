// A dig right inside Camp while everybody there is at work. Counts people in
// each other, people walking over a pit or through a pile, and work that stops.
//   node checks/camp-dig.mjs <checkout> x,z,tool,ft,ax,az,bx,bz [minutes of game after the dig] [people on the dig]
import path from 'node:path';
const [dir,spot,after='2',many='2']=process.argv.slice(2),I=f=>import(path.resolve(dir,f));
const {createSites}=await I('src/sites.js'),{createWorksite}=await I('src/worksite.js'),{paint}=await I('src/earthwork.js'),{memory}=await I('tests/memory-store.js'),{createWorld}=await I('src/world-save.js'),{treeCrew,siteKeys}=await I('src/tree-crew.js'),{campPeople}=await I('src/camp-people.js'),{createTown}=await I('src/town.js'),{working}=await I('src/crew-art.js'),{live,changeAt}=await I('src/lay.js');
const [x,z,tool,ft,ax,az,bx,bz]=spot.trim().split(',').map((v,i)=>i===2?v:+v);
live.length=0;const home=createWorksite(Promise.resolve(memory())),sites=createSites(home),dig=sites.crew;await sites.ready;
const world=createWorld(memory());await world.load([...siteKeys(),'work/town']);
const camp=treeCrew(world),town=createTown(world,campPeople(camp),dig),seen=new Map(),note=(k,d)=>{const s=seen.get(k)??{n:0,first:d};s.n++;seen.set(k,s)};
const yard=(await I('src/camp-ground.js').catch(()=>null))?.campGround(sites,camp);
for(let i=0;i<300;i++)town.advance(.1);
const sk=sites.sketch({x,z}),cells=new Map(),h=p=>sk.soil.height(p.x,p.z);
paint(cells,{x:ax,z:az},{x:bx,z:bz},.25,false,(tool==='raise'?1:-1)*ft*.3048,h,0,60,sk.soil.shut);
const st=sites.survey(cells,sk,{tools:'shovels'}),plan=sites.plan(st,{tools:'shovels'});
if(!plan?.crew){console.log('said',plan?.error??'nothing to mark');process.exit()}
sites.begin({stations:st,plan,options:{tools:'shovels',slopes:[]},bank:null});
let moved=-1,idle=0;const limit=plan.crew.minutes*90+900;let t=0,done=null,slow=0,worst=0,still={},last={};const trace=!!process.env.TRACE;
const walkers=()=>working(camp).filter(p=>p.type==='driver'&&!p.bed);
for(let k=0;k<limit*10;k++,t+=.1){
 if(t<5)for(let n=0;n<+many;n++)if((town.view().list.find(r=>r.id==='ground')?.people.length??0)<+many)town.more('ground');
 const a=performance.now();town.advance(.1);yard?.tick(.1);sites.tick(.1,Infinity);const ms=performance.now()-a;worst=Math.max(worst,ms);if(ms>50)slow++;
 if(k%200===0)await new Promise(r=>setImmediate(r));
 const s=dig.site,ds=s.parts.filter(p=>p.type==='driver'),cs=walkers();
 for(const c of cs){
  for(const d of ds){const g=Math.hypot(c.x-d.x,c.z-d.z);if(g<.7)note('digger and Camp person in each other',g.toFixed(2)+' m at '+c.x.toFixed(1)+','+c.z.toFixed(1)+' t '+t.toFixed(1))}
  const g=changeAt(home.world,c.x,c.z);if(Math.abs(g)>.35)note(g<0?'Camp person over a pit':'Camp person in a pile',g.toFixed(2)+' m at '+c.x.toFixed(1)+','+c.z.toFixed(1)+' t '+t.toFixed(1));
 }
 for(const p of working(camp))if(p.type==='crewPickup')for(const [u,v] of [[-.9,-2.4],[.9,-2.4],[-.9,2.4],[.9,2.4],[0,0]]){const q=Math.sin(p.yaw),c=Math.cos(p.yaw),g=changeAt(home.world,p.x+u*c+v*q,p.z-u*q+v*c);if(Math.abs(g)>.35){note('pickup over changed ground',g.toFixed(2)+' t '+t.toFixed(1));break}}
 for(const w of camp.job.workers){const key=w.step==='wait'?w.want:'';if(key&&last[w.id]===key)still[w.id]=(still[w.id]??0)+.1;else still[w.id]=0;last[w.id]=key;if(still[w.id]>25)note('waits over 25 s to '+key,'person '+w.id+' task '+w.task+' at '+w.at?.x?.toFixed(1)+','+w.at?.z?.toFixed(1)+' t '+t.toFixed(1))}
 if(trace&&k%50===0)console.log(t.toFixed(0),(dig.job?.moved??0).toFixed(0),town.state.people.map(p=>p.id+':'+p.job+'@'+p.site).join(' '));
 const m=dig.job?.moved??0;if(m!==moved||done!==null){moved=m;idle=0}else idle+=.1;
 if(idle>200){const w=dig.worksite;note('work stops for good','at '+(100*m/plan.kg).toFixed(0)+'% t '+t.toFixed(0)+' held '+w.held?.toFixed(0)+' note '+(dig.job?.note||'none')+' people '+JSON.stringify(w.job?.packers?.save?.map(p=>[+p.x.toFixed(2),+p.z.toFixed(2),+p.load.toFixed(1)]))+' site '+w.x+','+w.z);if(process.env.DIG)await (await import(process.env.DIG)).default(w,home,camp);break}
 if(done===null&&!sites.project){done=t}
 if(done!==null&&t>done+after*60)break;
}
console.log(spot,'| dig',done===null?'NOT finished, '+((dig.job?.moved??0)/plan.kg*100).toFixed(0)+'% '+(dig.job?.note??''):'finished at '+done.toFixed(0)+' s','| planned',plan.crew.minutes.toFixed(0)+' min | wood',camp.logs,'| slow steps',slow,'worst',worst.toFixed(0)+' ms');
for(const [k,v] of seen)console.log('  ',k,'x'+v.n,'first',v.first);
process.exit(0);
