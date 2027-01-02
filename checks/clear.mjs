// Digs at random places in the woods, where trees have to go first.
//   SEED=1 N=3 TOOLS=all DOZER=1 PEOPLE=2 node checks/clear.mjs
globalThis.document??={getElementById:()=>null};
const {createSites}=await import('../src/sites.js'),{createWorksite}=await import('../src/worksite.js'),{live}=await import('../src/lay.js'),{actors}=await import('../src/driver.js');
const {memory}=await import('../tests/memory-store.js'),{treesNear}=await import('../src/wood.js'),{rng}=await import('../src/valley.js'),{vehicle,clash,scenery}=await import('../src/solids.js');
const E=process.env,rand=rng(+(E.SEED??1)*7919),N=+(E.N??3),people=+(E.PEOPLE??2),W=+(E.W??8),D=+(E.D??3),F=+(E.FT??3);
const later=ms=>new Promise(r=>setTimeout(r,ms));let tried=0,bad=0;
while(tried<N){
 const x=Math.round((rand()-.5)*6000),z=Math.round((rand()-.5)*6000);if(Math.hypot(x,z)<300||treesNear(x,z,15).length<5)continue;
 tried++;if(tried<=+(E.PASS??0))continue;live.length=0;const disk=memory();let again=false,sites=createSites(createWorksite(Promise.resolve(disk)));await sites.ready;sites.dozer.able=E.DOZER!=='0';
 const cells=new Map(),at={x,z};for(let i=-W*4;i<=W*4;i++)for(let j=-D*4;j<=D*4;j++)cells.set(i+4096*j,{x:i/4,z:j/4,top:-F*.3048});
 const t0=performance.now();let st=sites.survey(cells,at,{tools:E.TOOLS??'all'});
 if((E.TOOLS??'all')==='all'&&!st.some(s=>s.rig)){const m=sites.machine(cells,at,{bank:null,slopes:[]});let r;do r=m.next();while(!r.done);if(r.value)st=r.value}
 const plan=sites.plan(st,{tools:st.some(s=>s.rig)?'digger':'shovels'}),ms=Math.round(performance.now()-t0),c=st[0]?.clear;
 console.log(`${x},${z} ${ms} ms`,plan.error||`${plan.crew.name} ${Math.round(plan.crew.minutes)} min`,c?`${c.trees.length} trees by ${c.by}, ${Math.round(c.minutes)} min, adds ${Math.round(c.adds)}`:'no clearing',st.length+' stations');
 if(plan.error){bad++;continue}
 sites.begin({stations:st,plan,options:{tools:st.some(s=>s.rig)?'digger':'shovels'}});await later(20);
 let t=0,clear=0,worst=0,what='',wheel='',n=0,crew=sites.crew;crew.setSpeed(0);
 for(;t<(E.MOST??4000);t+=.1){
  if(!sites.project)break;crew.staff(people);sites.tick(.1,Infinity);if(E.RELOAD&&!again&&t>+E.RELOAD){again=true;sites.rest();await sites.home.settled();live.length=0;sites=createSites(createWorksite(Promise.resolve(disk)));await sites.ready;sites.dozer.able=E.DOZER!=='0';await later(20);crew=sites.crew;crew.setSpeed(0);console.log('  reloaded',crew.job?.clearing?'clearing '+crew.job.clearing.cleared:'dig',sites.wood.piles.map(p=>p.count).join())}if(++n%300===0)await later(0);
  if(E.WHY&&n%2000===0){const w=sites.crew.worksite;console.log('   at',t.toFixed(0),sites.project?.index,JSON.stringify({away:w.away,manned:w.manned,present:w.present,held:w.held,people:w.people,moved:w.job?.moved|0,crew:w.plan?.crew,waited:w.job?.machine?.waited,fetch:sites.project?.stations[sites.project.index]?.fetch,arm:w.space.arm}),JSON.stringify(actors.dozer))}
  const j=sites.crew.job?.clearing;if(!j){if(c&&!clear&&!sites.crew.job?.done&&sites.project?.index>0){clear=t;if(E.ONLY)break}continue}
  if(j.wheel!==wheel&&E.LOG)console.log(t.toFixed(0),wheel=j.wheel,j.down+'-'+j.cleared+'/'+j.total,'forced',j.forced);
  if(n%5===0){const s=sites.crew.worksite,l=[...s.space.movers(),...scenery(s.site,40)];for(let a=0;a<l.length;a++)for(const b of l.slice(a+1))if(l[a].of!==b.of&&!(l[a].still&&b.still)&&!(l[a].who&&b.who)){const d=clash([l[a]],[b])?.depth??0;if(d>.12&&d>worst){worst=d;what=t.toFixed(0)+' '+JSON.stringify([l[a],b].map(q=>typeof q.of==='string'?q.of:q.of.type??(q.of.s?'tree '+q.of.s:'?'))) }}}
  if(j.forced)globalThis.forced=j.forced;
  if(t>1800&&!globalThis.said){globalThis.said=1;console.log('SLOW',j.wheel,j.cleared,j.total,j.forced)}
 }
 if(!E.ONLY){let dug=0;for(const p of cells.values())if(sites.change(x+p.x,z+p.z)<-F*.3048+.2)dug++;console.log('  dug',(100*dug/cells.size).toFixed(0)+'%',sites.project?'NOT DONE '+sites.project.index+'/'+sites.project.stations.length:'done','note',crew.job?.note,'digger',JSON.stringify(sites.digger.at))}
 const left=c?c.trees.filter(p=>!sites.wood.has(p)).length:0,logs=sites.wood.piles.reduce((n,p)=>n+p.count,0),ok=(!sites.project||E.ONLY)&&!left&&logs===(c?.trees.length??0);if(!ok)bad++;
 console.log(ok?'  ok':'  BAD',`clearing took ${Math.round(clear/4)} min, all ${Math.round(t/4)} min; ${logs} logs, ${left} trees left, forced ${globalThis.forced??0}, deepest overlap ${worst.toFixed(2)} ${what}`);globalThis.forced=0;globalThis.said=0;
}
console.log(bad?bad+' BAD':'all fine');process.exit(0);
