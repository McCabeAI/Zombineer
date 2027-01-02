// Draws and digs all over the map without a browser, and counts what goes wrong.
//   node checks/dig-fuzz.mjs <checkout> [seed] [seconds] [one place: x,z,tool,ft,ax,az,bx,bz]
import path from 'node:path';
const [dir,seed='1',secs='50',one]=process.argv.slice(2),I=f=>import(path.resolve(dir,f));
const {createSites}=await I('src/sites.js'),{createWorksite}=await I('src/worksite.js'),{paint}=await I('src/earthwork.js'),{smooth}=await I('src/shape.js'),{memory}=await I('tests/memory-store.js');
const {land,shore,waterLevel,slopeAt}=await I('src/land.js'),S=await I('src/solids.js'),soilM=await I('src/soil.js'),{surroundings,roadsNear}=await I('src/map-solids.js'),{things}=await I('src/region.js').catch(()=>({}));
let r=+seed*7919+1;const rnd=()=>(r=(r*1103515245+12345)%2147483648)/2147483648,U=(a,b)=>a+(b-a)*rnd();
const KG=(c,f)=>{let k=0;for(let n=0;n<c.length;n++)k+=f[n]*.0625*soilM.LOOSE_DENSITY-c[n]*.0625*soilM.NATIVE_DENSITY;return k};
const spots=[['camp',()=>[U(-45,45),U(-45,45)]],['meadow',()=>[U(-4000,4000),U(-4000,4000)]],['far',()=>[U(-50000,50000),U(-50000,50000)]],['mountain',()=>[U(-40000,-20000),U(-50000,-10000)]],
 ['bank',()=>{for(let i=0;i<4000;i++){const x=U(-45000,45000),z=U(-45000,45000),{d}=shore(x,z);if(Math.abs(d)<9)return [x,z];if(d<400){const e=2,gx=(shore(x+e,z).d-shore(x-e,z).d)/4,gz=(shore(x,z+e).d-shore(x,z-e).d)/4,x2=x-gx*(d-U(-3,8)),z2=z-gz*(d-U(-3,8));if(Math.abs(shore(x2,z2).d)<9)return [x2,z2]}}return [300,400]}]];
const {live}=await I('src/lay.js'),RIG=!!process.env.RIG;
const tally={},t0=Date.now();let n=0;const faults=[];
while(Date.now()-t0<secs*1000){
 n++;const [kind,at]=one?['one']:spots[n%spots.length];let [x,z]=one?one.split(',').map(Number):at();
 const o=one?.split(','),tool=o?o[2]:['raise','lower','smooth'][Math.floor(U(0,3))],ft=o?+o[3]:[1,2,3,5][Math.floor(U(0,4))],long=rnd()<.25?16:6,a=o?{x:+o[4],z:+o[5]}:{x:U(-long/2,0),z:U(-3,0)},b=o?{x:+o[6],z:+o[7]}:{x:U(1,long/2),z:U(0,3)};
 const id=[x,z].join(',')+','+tool+','+ft+','+[a.x,a.z,b.x,b.z].join(','),bad=(w,d='')=>{const k=kind+': '+w;tally[k]=(tally[k]??0)+1;if(tally[k]<=3)faults.push(w+' '+d+'  ['+kind+' '+id+']')};
 tally['tried '+kind]=(tally['tried '+kind]??0)+1;
 if(process.env.SAY)console.log('>',kind,id);
 try{
  live.length=0;const disk=memory(),home=createWorksite(Promise.resolve(disk)),sites=createSites(home),crew=sites.crew;await sites.ready;home.managed=true;
  const sk=sites.sketch({x,z}),cells=new Map(),h=p=>sk.soil.height(p.x,p.z);
  if(tool==='smooth'){const s=smooth(sk.soil,cells,a,b,60);if(s.error){tally[kind+': said '+s.error]=(tally[kind+': said '+s.error]??0)+1;continue}}
  else for(const off of RIG?[-1.3,0,1.3]:[0])paint(cells,{x:a.x,z:a.z+off},{x:b.x,z:b.z+off},.25,false,(tool==='raise'?1:-1)*ft*.3048,h,0,60,sk.soil.shut);
  if(RIG){sites.digger.set({x:x+70,z});home.away=true}const st=sites.survey(cells,sk,{tools:RIG?'all':'shovels'});if(!st.length){tally[kind+': nothing to mark']=(tally[kind+': nothing to mark']??0)+1;continue}
  const c0=performance.now(),plan=sites.plan(st,{tools:st[0].rig?'digger':'shovels'}),ms=performance.now()-c0;if(ms>250)bad('slow plan',Math.round(ms)+' ms, '+st.length+' stations');
  if(!plan.crew){const k=kind+': said '+plan.error;tally[k]=(tally[k]??0)+1;if(!plan.error)bad('no plan and no reason');continue}
  const how=st[0].rig?'dug by excavator ':'dug ';tally[how+kind]=(tally[how+kind]??0)+1;
  sites.begin({stations:st,plan,options:{tools:st[0].rig?'digger':'shovels',slopes:[]},bank:null});
  const people=1+Math.floor(U(0,4));let t=0,still=0,came=0,slow=0,cut=false,began=performance.now(),was=-1,seen=new Set(),walls=null,wkey='',rigs=new Set();
  const limit=plan.crew.minutes*60*1.5+4000;
  for(;t<limit;t+=.1){
   if(came<people&&t>.2+came*.8&&crew.away){crew.pickup.enter('p'+came);crew.staff(++came)}else if(came)crew.staff(came);
   const w0=performance.now();crew.pickup.advance(.1,()=>{});sites.tick(.1,Infinity);const w1=performance.now()-w0;if(w1>50)slow++;
   if(performance.now()-began>9000){tally[kind+': left unfinished']=(tally[kind+': left unfinished']??0)+1;const c=(performance.now()-began)/t;if(c>8)bad('costly',c.toFixed(1)+' ms of work per second of game, '+t.toFixed(0)+' s in, job at '+(100*(crew.job?.moved??0)/plan.kg).toFixed(0)+'%');cut=true;break}
   if(slow>60){bad('freezes','60 steps over 50 ms in the first '+t.toFixed(0)+' s, moved '+(crew.job?.moved??0).toFixed(0)+' kg');break}
   if(Math.round(t*10)%50===0)await new Promise(r=>setImmediate(r));
   if(!crew.job||crew.job.done&&!sites.project)break;
   const m=crew.job.moved;if(Math.abs(m-was)>.01){was=m;still=0}else still+=.1;if(still>400){bad('stuck for 400 s','at '+(100*m/plan.kg).toFixed(0)+'% note '+crew.job.note+' present '+crew.present+'/'+people);break}
   if(Math.round(t*10)%5)continue;
   const s=crew.site;
   if(st[0].rig){rigs.add(s.x+','+s.z);if(!s.away&&s.parts.some(p=>p.type==='digCab')){
    const near=[...S.excavator(s.parts,s),...S.scenery(s),...s.parts.filter(p=>p.type==='driver').flatMap((p,i)=>S.person({...p,x:p.x-s.x,z:p.z-s.z,lift:0},'person'+i))];
    for(const f of S.overlaps(near,.08)){const w=[f.a.of.type??f.a.of,f.b.of.type??f.b.of].join(' in ');if(!seen.has(w)){seen.add(w);bad('overlap',w+' by '+f.depth.toFixed(2)+' m at '+t.toFixed(0)+' s')}}
    for(const [u,v] of [[0,0],[1.3,1.8],[-1.3,1.8],[1.3,-1.8],[-1.3,-1.8]]){const c=Math.cos(-1.2),q=Math.sin(-1.2),h=crew.soil.height(u*c+v*q,v*c-u*q);if(Math.abs(h)>.3&&!seen.has('pad')){seen.add('pad');bad('ground under the tracks',h.toFixed(2)+' m at '+t.toFixed(0)+' s')}}
   }else if(s.parts.some(p=>p.type==='digCab'))tally['crawling seen']=1}
   const ps=s.parts.filter(p=>p.type==='driver').map(p=>({...p,x:p.x-s.x,z:p.z-s.z}));
   for(const p of ps){if(![p.x,p.z,p.lift??0].every(Number.isFinite)&&!seen.has('nan')){seen.add('nan');bad('NaN person')}}
   for(let i=0;i<ps.length;i++)for(let j=0;j<i;j++){const d=Math.hypot(ps[i].x-ps[j].x,ps[i].z-ps[j].z);if(d<.45&&!seen.has('two')){seen.add('two');bad('two people '+'overlap',d.toFixed(2)+' m apart at '+t.toFixed(1)+' s')}}
   const k=s.x+','+s.z;if(k!==wkey){wkey=k;walls=surroundings({x:s.x,z:s.z},34,{wade:true})}
   for(const p of ps){const w=walls.at(s.x+p.x,s.z+p.z);if(w>=0&&walls.berth[w]<.2&&!seen.has('tree')){seen.add('tree');bad('person inside a thing',walls.berth[w].toFixed(2)+' at '+(s.x+p.x).toFixed(1)+','+(s.z+p.z).toFixed(1)+' t '+t.toFixed(1))}
    const X=s.x+p.x,Z=s.z+p.z,sh=shore(X,Z);if(sh.d<0){const deep=waterLevel(X,Z)-land(X,Z)-crew.soil.height(p.x,p.z);if(deep>.7&&!seen.has('wet')){seen.add('wet');bad('person in deep water',deep.toFixed(2)+' m')}}
    const lie=crew.soil.height(p.x,p.z);if(p.lift!==undefined&&Math.abs(p.lift-lie)>.6&&!seen.has('lift')){seen.add('lift');bad('person off the ground',(p.lift-lie).toFixed(2)+' m')}}
   if(Math.round(t)%5===0&&st.length===1){const q=KG(crew.soil.layers.cut,crew.soil.layers.fill)+(crew.job.packers?.load??0)+(crew.job.machine?.bucket??0)+(crew.job.machine?.air??0);if(Math.abs(q)>2&&!seen.has('kg')){seen.add('kg');bad('dirt lost or made',q.toFixed(1)+' kg of '+plan.kg.toFixed(0)+' at '+t.toFixed(0)+' s')}}
  }
  if(cut)continue;
  if(t>=limit)bad('never finished','at '+(100*(crew.job?.moved??0)/plan.kg).toFixed(0)+'% after '+t.toFixed(0)+' s, planned '+plan.crew.minutes.toFixed(0)+' min');
  const note=crew.last?.job?.note||crew.job?.note;if(note)bad('note',note);
  await home.world.flush?.();await new Promise(r=>setTimeout(r,2));
  let k=0;for(const [key,v] of disk.disk)if(key.startsWith('ground/')&&v){const N=4096,c=new Float64Array(N),f=new Float64Array(N);for(let i=0;i<N;i++){c[i]=(v[i]<<16>>16)/1e4;f[i]=v[i+N]/1e4}k+=KG(c,f)}
  if(Math.abs(k)>Math.max(8,plan.kg*.004))bad('saved ground out of balance',k.toFixed(1)+' kg of '+plan.kg.toFixed(0)+', '+st.length+' stations');
  // Did the ground end up as drawn?
  if(crew.last||!sites.project){let worst=0,miss=0,all=0;for(const s of st)for(const m of s.marks){const e=Math.abs(sk.soil.height(m.x-sk.x,m.z-sk.z)-m.top);all++;if(e>.15)miss++;worst=Math.max(worst,e)}if(miss>all*.05)bad('ground is not as drawn',miss+' of '+all+' marks, worst '+worst.toFixed(2)+' m')}
  if(one)console.log({minutes:plan.crew.minutes,took:t/60,by:plan.crew.name,rig:!!st[0].rig,kg:plan.kg,stations:st.length});
 }catch(e){bad('threw',e.stack.split('\n').slice(0,3).join(' | '))}
 if(one)break;
}
console.log(n,'tries');for(const k of Object.keys(tally).sort())console.log(String(tally[k]).padStart(5),k);console.log(faults.join('\n'));process.exit(0);
