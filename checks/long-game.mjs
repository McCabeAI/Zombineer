// One long game on one save: ten digs in very different places, a reload after
// every other one, and at the end every earlier dig must still be as it was.
//   node checks/long-game.mjs <checkout> [seed] [seconds]
import path from 'node:path';
const [dir,seed='1',secs='50']=process.argv.slice(2),I=f=>import(path.resolve(dir,f));
globalThis.document??={getElementById:()=>null};
const {createSites}=await I('src/sites.js'),{createWorksite}=await I('src/worksite.js'),{paint}=await I('src/earthwork.js'),{smooth}=await I('src/shape.js'),{memory}=await I('tests/memory-store.js'),{createWorld}=await I('src/world-save.js'),{treeCrew,siteKeys}=await I('src/tree-crew.js'),{campPeople}=await I('src/camp-people.js'),{createTown}=await I('src/town.js'),{campGround}=await I('src/camp-ground.js'),{ground}=await I('src/camp-ways.js'),{live,nodeIn}=await I('src/lay.js'),{channel,bank}=await I('src/region.js'),soilM=await I('src/soil.js'),{surroundings}=await I('src/map-solids.js');
let r=+seed*7919+1;const rnd=()=>(r=(r*1103515245+12345)%2147483648)/2147483648,U=(a,b)=>a+(b-a)*rnd(),pick=l=>l[Math.floor(rnd()*l.length)];
const tally={},faults=[],bad=(k,d)=>{tally[k]=(tally[k]??0)+1;if(tally[k]<4)faults.push(k+': '+d)},count=k=>tally[k]=(tally[k]??0)+1,t0=Date.now();
const turn=()=>new Promise(f=>setTimeout(f,0));

const places=[['Camp',-3,-12],['river',()=>channel(300)+bank(300)+8,300],['hillside',300,400],['mountain',-21252,-10971],['Iron Ridge side',-33974+45,-28989+10],['desert',21000,15000],['forest',-1106,1431],['river north',()=>channel(-420)+bank(-420)+8,-420],['beside Camp',83.7,-86.5],['first hillside again',303,404]];
const {land}=await I('src/land.js'),disk=memory(),townDisk=memory();let home,sites,town,yard,camp,world;
const size=()=>{let n=0,keys=0;for(const [k,v] of disk.disk){if(!v)continue;keys++;n+=v.byteLength??JSON.stringify(v).length}return [keys,Math.round(n/1024)+' KB']};
const boot=async()=>{live.length=0;ground.set([],[]);const c=performance.now();home=createWorksite(Promise.resolve(disk));sites=createSites(home);await sites.ready;world=createWorld(townDisk);await world.load([...siteKeys(),'work/town']);camp=treeCrew(world);town=createTown(world,campPeople(camp),sites.crew);yard=campGround(sites,camp);return performance.now()-c};
const rest=async()=>{sites.rest();await home.world.flush?.();await world.flush?.();await turn()};
console.log('start',(await boot()).toFixed(0)+' ms',size());
// What each dig looked like once it was done: a grid of heights round it.
const look=async(x,z)=>{await sites.load({x,z},60);const l=[];for(let u=-16;u<=16;u++)for(let v=-16;v<=16;v++)l.push(sites.change(x+u*.5,z+v*.5));return l};
const kept=[];let t=0,worst=0;
for(const [n,[name,px,z]] of places.entries()){
 const x=typeof px==='function'?px():px,tool=['lower','raise','smooth'][n===0?0:n%3],before=await look(x,z);
 const sk=sites.sketch({x,z}),cells=new Map();
 if(tool==='smooth'){const r=smooth(sk.soil,cells,{x:-3,z:-1},{x:3,z:1},60);if(r.error){console.log(name,r.error);continue}}
 else paint(cells,{x:-2.5,z:-.5},{x:2.5,z:.5},.25,false,(tool==='raise'?1:-1)*[.3,.6,.9][n%2],p=>sk.soil.height(p.x,p.z),0,60,sk.soil.shut);
 const st=sites.survey(cells,sk,{tools:'shovels'}),plan=st.length?sites.plan(st,{tools:'shovels'}):null;
 if(!plan?.crew){bad('refused',name+' '+tool+': '+(plan?.error??'nothing to mark'));continue}
 const t1=t,c1=Date.now();sites.begin({stations:st,plan,options:{tools:'shovels',slopes:[]},bank:null});
 let k=0,half=n%2===1;
 for(;t-t1<4000;k++){
  const dt=.1;t+=dt;const c0=performance.now();town.advance(dt);yard.tick(dt);sites.tick(dt,3);worst=Math.max(worst,performance.now()-c0);
  if(k%40===0)await turn();if(k%150===0&&sites.project)town.more('ground');if(k===100)sites.crew.setSpeed(2);
  if(half&&k===700){half=false;await rest();await boot()}
  if(!sites.project&&!sites.queue.length&&!sites.busy)break;
 }
 if(sites.project)bad('not finished',name);
 await rest();const ms=await boot(),now=await look(x,z),moved=now.filter((h,i)=>Math.abs(h-before[i])>.1).length;
 if(!moved)bad('nothing changed',name);
 kept.push({name,x,z,now});
 console.log(name,tool,'game s',(t-t1).toFixed(0),'took',Date.now()-c1,'ms, nodes changed',moved,'note',sites.crew.last?.job?.note??'','restart',ms.toFixed(0)+' ms',size().join());
}
// The last one was dug over the third, so that one is not compared.
let kg=0;for(const [key,v] of disk.disk)if(key.startsWith('ground/')&&v)for(let i=0;i<4096;i++)kg+=v[i+4096]/1e4*.0625*soilM.LOOSE_DENSITY-(v[i]<<16>>16)/1e4*.0625*soilM.NATIVE_DENSITY;
for(const k of kept){if(k.name==='hillside')continue;const now=await look(k.x,k.z),off=now.reduce((m,h,i)=>Math.max(m,Math.abs(h-k.now[i])),0);if(off>.01)bad('changed since',k.name+' by '+off.toFixed(3)+' m')}
console.log('end',size().join(),'dirt adrift',kg.toFixed(1)+' kg','slowest step',worst.toFixed(0)+' ms');
console.log(Object.keys(tally).length?faults.join('\n'):'no faults');process.exit(0);
