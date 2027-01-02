// Excavator jobs with several spots, sent from the town's list. CASE=river, raise, smooth or two.
// Several drawings one after another, close together, some over the last one,
// with the town running, somebody looking away now and then (long steps), and a
// save and reload half way.   node checks/dig-row.mjs <checkout> [seed] [seconds]
import path from 'node:path';
const [dir,seed='1',secs='50']=process.argv.slice(2),I=f=>import(path.resolve(dir,f));
globalThis.document??={getElementById:()=>null};
const {createSites}=await I('src/sites.js'),{createWorksite}=await I('src/worksite.js'),{paint}=await I('src/earthwork.js'),{smooth}=await I('src/shape.js'),{memory}=await I('tests/memory-store.js'),{createWorld}=await I('src/world-save.js'),{treeCrew,siteKeys}=await I('src/tree-crew.js'),{campPeople}=await I('src/camp-people.js'),{createTown}=await I('src/town.js'),{campGround}=await I('src/camp-ground.js'),{ground}=await I('src/camp-ways.js'),{live,nodeIn}=await I('src/lay.js'),{channel,bank}=await I('src/region.js'),soilM=await I('src/soil.js'),{surroundings}=await I('src/map-solids.js');
let r=+seed*7919+1;const rnd=()=>(r=(r*1103515245+12345)%2147483648)/2147483648,U=(a,b)=>a+(b-a)*rnd(),pick=l=>l[Math.floor(rnd()*l.length)];
const tally={},faults=[],bad=(k,d)=>{tally[k]=(tally[k]??0)+1;if(tally[k]<4)faults.push(k+': '+d)},count=k=>tally[k]=(tally[k]??0)+1,t0=Date.now();
const turn=()=>new Promise(f=>setTimeout(f,0));
while(Date.now()-t0<secs*1000){
 const RIG=1,[X,Z]=process.env.CASE==='river'?[channel(300)+bank(300)+16,300]:true?[9+U(-3,3),-104+U(-3,3)]:RIG?pick([()=>[U(60,160),U(-160,-60)],()=>{const z=U(-600,600);return [channel(z)+bank(z)+U(6,14),z]}])():pick([()=>[U(-10,22),U(-28,10)],()=>[U(-3000,3000),U(-3000,3000)],()=>[U(60,160),U(-120,80)]])(),id=X.toFixed(1)+','+Z.toFixed(1);
 const t1=Date.now();if(tally.rows)break;
 const disk=memory(),townDisk=memory();let home,sites,town,yard,camp,world;
 const boot=async()=>{live.length=0;ground.set([],[]);home=createWorksite(Promise.resolve(disk));sites=createSites(home);await sites.ready;world=createWorld(townDisk);await world.load([...siteKeys(),'work/town']);camp=treeCrew(world);town=createTown(world,campPeople(camp),sites.crew);yard=campGround(sites,camp)};
 await boot();count('rows');const log=[];
 const whole=g=>{let r;do r=g.next();while(!r.done);return r.value};
 const dig=(tools,x,z,W,D,top,look)=>{
  const sk=sites.sketch({x,z}),cells=new Map();
  if(top===null){const r=smooth(sk.soil,cells,{x:-W/2,z:0},{x:W/2,z:0},60);if(r.error){count('said '+r.error);return}}
  else for(let i=-Math.round(W*2);i<=W*2;i++)for(let j=-Math.round(D*2);j<=D*2;j++)if(!sk.soil.shut(i/4,j/4))cells.set(i+4096*j,{x:i/4,z:j/4,top});
  let st=sites.survey(cells,sk,{tools});if(tools==='all')st=whole(sites.machine(cells,sk,{bank:null,slopes:[]}))??st;const t=st[0]?.rig?'digger':'shovels',plan=st.length?sites.plan(st,{tools:t}):null;
  if(look)return !!st[0]?.rig&&!!plan?.crew;
  if(!plan?.crew){count('said '+(plan?.error??'nothing'));return}
  console.log('begin',tools,W+'x'+D,top,'spots',st.length,'by excavator',st.filter(s=>s.rig).length);
  sites.begin({stations:st,plan,options:{tools:t,slopes:[]},bank:null});log.push(t+x.toFixed(0)+','+z.toFixed(0));
 };
 const S=process.env.CASE;
 // The last part comes once the first is done.
 let after=null;
 if(S==='river'){const sx=channel(Z)+bank(Z);let c=12;for(;c<26;c+=1)if(dig('all',sx+c,Z,14,3,-.9,true))break;dig('all',sx+c,Z,14,3,-.9);after=()=>dig('shovels',sx+(c-7)/2-1,Z,c-5,1,-1.5)}
 else if(S==='raise'){dig('all',X,Z,14,3,.9)}
 else if(S==='smooth'){dig('all',9,-104,12.5,3,-.9);after=()=>dig('all',9,-102,16,0,null)}
 else {dig('all',X,Z,12.5,3,-.9);dig('all',X+2,Z+14,12,3,-.9)}
if(!log.length)continue;
 const WHEN=process.env.WHEN,WHENWET=process.env.CASE==='river';let spot=0,road=0,gone=0,bal,was='',still=0,t=0,reload=process.env.STAY?(U(60,500),0):U(60,RIG?1500:500),seen=new Set();const began=Date.now();
 for(let k=0;t<20000;k++){
  const dt=k%900>840?1.5:.1;t+=dt;
  const c0=performance.now();town.advance(dt);yard.tick(dt);sites.tick(dt,+(process.env.WATER??Infinity));const ms=performance.now()-c0;if(dt<1&&ms>120)bad('step over 120 ms',ms.toFixed(0)+' ['+id+'] '+log.join(' '));
  if(k%40===0)await turn();
  // BAL=1 follows the dirt and says when some is lost or made.
  if(process.env.BAL&&k%20===0){let kg=0;const i0=Math.round((X-40)/.25),j0=Math.round((Z-40)/.25);for(let i=0;i<320;i++)for(let j=0;j<320;j++){const [c,f]=nodeIn(home.world,i0+i,j0+j);kg+=f*.0625*soilM.LOOSE_DENSITY-c*.0625*soilM.NATIVE_DENSITY}
   const held=sites.list.reduce((n,s)=>n+(s.job?.packers?.load??0)+(s.job?.machine?.bucket??0)+(s.job?.machine?.air??0),0),sum=kg+held;if(Math.abs(sum-(bal??0))>5){console.log('jump',(sum-(bal??0)).toFixed(1),'t',t.toFixed(1),'dt',dt,'held',held,'ground',kg.toFixed(1),'queue',sites.queue.length,'project',!!sites.project,sites.project?.index,'lists',sites.list.map(s=>[s.x,s.z,s.job&&s.job.done,s.job?.stopped,s.job?.note,s.job?.packers?.save?.map(p=>p.load.toFixed(0)+(p.off?'off':''))].join()).join(' | '))}bal=sum}
  if(k%150===0&&sites.project)town.more('ground');
  if(process.env.SAY&&k%1000===0)console.log('at',t.toFixed(0),sites.crew.job?.moved?.toFixed(0),sites.crew.job?.note,sites.crew.present,'dug',sites.crew.site?.soil.height(0,0).toFixed(2));
  if(k%700===350)sites.crew.setSpeed([1,2,1,0][Math.floor(k/700)%4]);
  // WHEN=drive reloads while the excavator is on the road, WHEN=between as the
  // work goes from one spot to the next.
  const at=sites.project?.index??0,moved=at>spot;spot=at;
  if(reload&&(WHEN==='drive'?sites.crew.fetching&&++road>30:WHEN==='between'?moved||gone&&++gone>3:t>reload)){if(WHEN==='between'&&moved&&rnd()<.5&&!gone){gone=1}else{reload=0;count('reloads');const j=sites.crew.job?.progress,q=sites.queue.length;sites.rest();await home.world.flush?.();await world.flush?.();await turn();await boot();if(q!==sites.queue.length||!!j&&Math.abs((sites.crew.job?.progress??0)-j)>.08)bad('reload changed the job',[j,q,sites.crew.job?.progress,sites.queue.length]+' ['+id+'] '+log.join(' '))}}
  const s=sites.crew.site,ps=sites.list.flatMap(s=>s.site.parts.filter(p=>p.type==='driver').map(p=>Object.assign(Object.create(p),{at:s.x+','+s.z,x:p.x,z:p.z,me:p})));
  for(let i=0;i<ps.length;i++)for(let j=0;j<i;j++){const g=Math.hypot(ps[i].x-ps[j].x,ps[i].z-ps[j].z);if(g<.55&&!seen.has('two')){seen.add('two');bad('two diggers in each other',g.toFixed(2)+' m, digs '+ps[i].at+' and '+ps[j].at+' at '+ps[i].x.toFixed(1)+','+ps[i].z.toFixed(1)+' t '+t.toFixed(1)+' ['+id+'] '+log.join(' '))}}
  if(WHENWET&&!after&&!sites.project&&!sites.queue.length){for(let q=0;q<1200;q++)sites.tick(.1,3);const sx=channel(Z)+bank(Z),{water:w}=sites.waters.list[0];let l='';for(let x=-3;x<=20;x+=1){const i=Math.round((sx+x)/.25)-w.nodeX+(Math.round(Z/.25)-w.nodeZ)*w.size;l+=x+':'+sites.change(sx+x,Z).toFixed(2)+'~'+w.depth[i]?.toFixed(2)+' '}console.log('across',l);for(let v=-3;v<=3;v+=.5){let m='';for(let u=-1;u<=22;u+=.5){const h=sites.change(sx+u,Z+v),i=Math.round((sx+u)/.25)-w.nodeX+(Math.round((Z+v)/.25)-w.nodeZ)*w.size;m+=sites.sketch({x:sx+u,z:Z+v}).soil.shut(0,0)?'T':h>.1?'^':h<-.4?(w.depth[i]>.1?'~':'o'):h<-.1?'-':'.'}console.log(m)}}
  if(!sites.project&&!sites.queue.length&&!sites.busy){console.log('done t',t.toFixed(0),'note',sites.crew.last?.project?.note,'wet',sites.waters.list.map(w=>{let m=0;for(const d of w.water.depth)if(d>.05)m++;return m}).join());if(!after)break;after();after=null}
  const now=(sites.project?.id??'')+sites.queue.length+(sites.crew.job?.moved??0).toFixed(1);if(now===was)still+=dt;else{was=now;still=0}
  if(still>(RIG?1200:400)){if(process.env.DIG)await (await import(process.env.DIG)).default(sites.crew.worksite,home,camp);bad('stuck',id+' t '+t.toFixed(0)+' at '+sites.crew.job?.progress?.toFixed(2)+' note '+sites.crew.job?.note+' present '+sites.crew.present+' '+town.state.people.map(p=>p.id+':'+p.job+'@'+p.site).join(' ')+' | '+log.join(' '));break}
  if(Date.now()-began>200000){count('cut off');break}
 }
 if(!sites.project&&!sites.queue.length)count('rows finished');console.log('end t',t.toFixed(0),'note',sites.crew.last?.project?.note,sites.crew.last?.job?.note);
 // Is all the dirt still there?
 if(!sites.project&&!sites.busy){sites.rest();await home.world.flush?.();await turn();let kg=0;for(const [key,v] of disk.disk)if(key.startsWith('ground/')&&v)for(let i=0;i<4096;i++)kg+=v[i+4096]/1e4*.0625*soilM.LOOSE_DENSITY-(v[i]<<16>>16)/1e4*.0625*soilM.NATIVE_DENSITY;if(Math.abs(kg)>15)bad('dirt out of balance',kg.toFixed(1)+' kg ['+id+'] '+log.join(' '))}
}
for(const k of Object.keys(tally).sort())console.log(String(tally[k]).padStart(5),k);console.log(faults.join('\n'));process.exit(0);
