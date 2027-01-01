// Workers who cut trees, as plain data. Nothing here knows about the screen:
// positions come from each worker's current step and the time left in it, so
// the same work happens whether or not anyone is looking. docs/world-save.md
// describes what is stored.
import {regionChunk} from './wilds.js';
import {TILE} from './valley.js';
import {NODE,TILE_NODES} from './world-save.js';

// Placeholders. Crew size, work rate and the length of a day are undecided.
// Times are real seconds, speeds are metres a second.
export const PACE={workers:3,walk:1.5,haul:1.05,chop:8,fall:1.5,trim:5,stack:1.1};
// The pile stands in a gap in the woods about 200 ft south-east of Camp.
export const SITE={id:'camp-woods',x:47,z:42,yaw:.42,reach:30};
export const LOG={length:2.2,radius:.2},ROW=12,PILE_MAX=ROW*(ROW+1)/2;
// Half the pile's footprint along its two sides, with room to stand.
const SIDE=[3.35,2];
const WOOD=new Set(['tree','pine','fir']);
const STEPS=['go','chop','fall','trim','carry','stack','idle'];
const {hypot,sin,cos,atan2,PI,floor,min,max}=Math;
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const finite=(...n)=>n.every(Number.isFinite);

const span=NODE*TILE_NODES,tileOf=p=>floor(p.x/span)+','+floor(p.z/span);
export const treeKey=p=>'trees/'+tileOf(p),stockKey=p=>'stock/'+tileOf(p);
export const workKey=site=>'work/'+site.id;
// The planting point names a tree. Its model may move, the point never does.
const name=p=>p.type+Math.round(p.x*100)+','+Math.round(p.z*100);

export function siteKeys(site=SITE){
 const keys=[workKey(site),stockKey(site)],r=site.reach;
 for(let i=floor((site.x-r)/span);i<=floor((site.x+r)/span);i++)
  for(let j=floor((site.z-r)/span);j<=floor((site.z+r)/span);j++)keys.push('trees/'+i+','+j);
 return keys;
}
export function woods(site=SITE){
 const {x,z,reach:r}=site,found=[];
 for(let i=floor((x-r)/TILE);i<=floor((x+r)/TILE);i++)
  for(let j=floor((z-r)/TILE);j<=floor((z+r)/TILE);j++)
   for(const p of regionChunk(i,j))if(WOOD.has(p.type)&&dist(p,site)<r){
    const {type,x,z,scale,yaw,variant}=p;
    found.push({type,x,z,scale,yaw,variant});
   }
 return found.sort((a,b)=>dist(a,site)-dist(b,site)).slice(0,PILE_MAX);
}

// Local pile coordinates, scaled so its footprint is a unit circle.
const toPile=(s,p)=>{
 const x=p.x-s.x,z=p.z-s.z,c=cos(s.yaw),n=sin(s.yaw);
 return [(x*c-z*n)/SIDE[0],(x*n+z*c)/SIDE[1]];
};
const fromPile=(s,a,b)=>{
 const u=a*SIDE[0],v=b*SIDE[1],c=cos(s.yaw),n=sin(s.yaw);
 return {x:s.x+u*c+v*n,z:s.z+v*c-u*n};
};
function clear([a,b],[c,d]){
 const u=c-a,v=d-b,t=max(0,min(1,-(a*u+b*v)/(u*u+v*v||1)));
 return hypot(a+t*u,b+t*v)>.97;
}
// Straight there, or around the end of the pile when it is in the way.
export function route(site,from,to){
 const a=toPile(site,from),b=toPile(site,to);
 if(clear(a,b))return [from,to];
 const start=atan2(a[1],a[0]);let turn=atan2(b[1],b[0])-start;
 turn-=2*PI*Math.round(turn/(2*PI));
 const n=Math.ceil(Math.abs(turn)/.3),ring=[a];
 for(let i=0;i<=n;i++)ring.push([1.06*cos(start+turn*i/n),1.06*sin(start+turn*i/n)]);
 ring.push(b);
 const path=[from];
 for(let i=0;i<ring.length-1;){
  let j=ring.length-1;
  while(j>i+1&&!clear(ring[i],ring[j]))j--;
  i=j;path.push(i===ring.length-1?to:fromPile(site,...ring[i]));
 }
 return path;
}
const length=path=>path.slice(1).reduce((s,p,i)=>s+dist(path[i],p),0);
export function along(path,u){
 let left=length(path)*max(0,min(1,u));
 for(let i=1;;i++){
  const a=path[i-1],b=path[i],d=dist(a,b);
  if(left<=d||i===path.length-1){
   const t=d?min(1,left/d):0;
   return {x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z),yaw:atan2(b.x-a.x,b.z-a.z)};
  }
  left-=d;
 }
}
const side=(site,p,i)=>{
 const [a,b]=toPile(site,p),t=atan2(b,a)+(i-1)*.22;
 return fromPile(site,cos(t),sin(t));
};
// Trees fall away from the pile, and the log is picked up where it lies.
function cutting(site,tree){
 const d=dist(tree,site),u=(tree.x-site.x)/d,v=(tree.z-site.z)/d,back=1.2+.38*tree.scale;
 return {yaw:atan2(u,v),stand:{x:tree.x-u*back,z:tree.z-v*back},
  log:{x:tree.x+u*2.1,z:tree.z+v*2.1},lift:{x:tree.x+u*2.1-v*.75,z:tree.z+v*2.1+u*.75}};
}

function sound(job){
 return job?.v===1&&typeof job.on==='boolean'&&Array.isArray(job.workers)&&job.workers.length>0&&
  job.workers.every(w=>STEPS.includes(w?.step)&&finite(w.at?.x,w.at?.z,w.left,w.total)&&w.left>=0&&
   (['idle','stack'].includes(w.step)||w.tree&&WOOD.has(w.tree.type)&&finite(w.tree.x,w.tree.z,w.tree.scale))&&
   (!['go','carry'].includes(w.step)||Array.isArray(w.path)&&w.path.length>1&&w.path.every(p=>finite(p?.x,p?.z))));
}

// Call once siteKeys() have loaded from the save.
export function treeCrew(world,site=SITE,pace=PACE){
 const supply=woods(site),tiles=siteKeys(site).filter(k=>k.startsWith('trees/')),key=workKey(site),stock=stockKey(site);
 const cut=new Map();
 let job,logs=0,changes=0,unsaved=0;
 const crew={site,cut,get job(){return job},get logs(){return logs},get changes(){return changes},
  get left(){return supply.length-cut.size},get finished(){return job.workers.every(w=>w.step==='idle')},
  has:p=>cut.has(name(p)),advance,pose,start,pause,reset};
 const pile=()=>world.get(stock)?.find(p=>p.kind==='logs'&&p.x===site.x&&p.z===site.z);
 function fresh(){
  return {v:1,on:false,workers:Array.from({length:pace.workers},(_,i)=>({step:'idle',left:0,total:0,
   at:fromPile(site,cos(1.1+i*.5),sin(1.1+i*.5))}))};
 }
 function open(){
  cut.clear();logs=0;job=fresh();
  const saved=world.get(key);
  if(saved===undefined)return;
  const good=sound(saved)&&tiles.every(k=>{
   const t=world.get(k);
   return t===undefined||Array.isArray(t)&&t.every(p=>p&&WOOD.has(p.type)&&finite(p.x,p.z,p.scale));
  })&&(world.get(stock)===undefined||Array.isArray(world.get(stock))&&Number.isInteger(pile()?.count??0));
  // Half a record is worse than none: trees, logs and crew must agree.
  if(!good)return wipe();
  job=structuredClone(saved);logs=pile()?.count??0;
  for(const k of tiles)for(const p of world.get(k)??[])cut.set(name(p),p);
 }
 function wipe(){
  for(const k of [key,...tiles])if(world.get(k)!==undefined)world.remove(k);
  const old=world.get(stock),rest=Array.isArray(old)?old.filter(p=>p?.kind!=='logs'||p.x!==site.x||p.z!==site.z):[];
  if(rest.length)world.set(stock,rest);else if(old!==undefined)world.remove(stock);
 }
 // The job goes in the same write as the trees and logs it changed.
 const save=()=>{unsaved=0;world.set(key,structuredClone(job))};
 function fell(tree){
  const k=treeKey(tree),{type,x,z,scale}=tree,record={type,x,z,scale};
  world.set(k,[...world.get(k)??[],record]);cut.set(name(tree),record);changes++;
 }
 function addLog(){
  logs++;changes++;
  const others=(world.get(stock)??[]).filter(p=>p!==pile());
  world.set(stock,[...others,{kind:'logs',x:site.x,z:site.z,count:logs}]);
 }
 function enter(w,step,total,path){
  w.step=step;w.left=w.total=total;
  if(path)w.path=path;else delete w.path;
 }
 function next(w){
  const claimed=new Set(job.workers.filter(o=>o!==w&&o.tree).map(o=>name(o.tree)));
  const tree=supply.find(p=>!cut.has(name(p))&&!claimed.has(name(p)));
  if(!tree){delete w.tree;return enter(w,'idle',0)}
  w.tree={...tree};
  const path=route(site,w.at,cutting(site,tree).stand);
  enter(w,'go',length(path)/pace.walk,path);
 }
 function finish(w,i){
  const place=w.tree&&cutting(site,w.tree);
  if(w.step==='go'){w.at=place.stand;enter(w,'chop',pace.chop)}
  else if(w.step==='chop'){fell(w.tree);enter(w,'fall',pace.fall)}
  else if(w.step==='fall')enter(w,'trim',pace.trim);
  else if(w.step==='trim'){
   const path=route(site,place.lift,side(site,w.tree,i));
   w.at=place.lift;enter(w,'carry',length(path)/pace.haul,path);
  }else if(w.step==='carry'){w.at=w.path.at(-1);delete w.tree;enter(w,'stack',pace.stack)}
  else if(w.step==='stack'){addLog();next(w)}
 }
 // Jump from one finished step to the next, in the order they happen. Any
 // split of the same stretch of time gives the same result.
 function advance(dt){
  if(!job.on)return;
  let stepped=false;
  unsaved+=dt;
  for(;;){
   const busy=job.workers.filter(w=>w.step!=='idle');
   if(!busy.length){unsaved=0;break}
   const soonest=min(...busy.map(w=>w.left)),t=min(dt,soonest);
   for(const w of busy)w.left=max(0,w.left-t);
   dt-=t;
   if(soonest>t)break;
   job.workers.forEach((w,i)=>{if(w.step!=='idle'&&w.left<1e-9)finish(w,i)});
   stepped=true;
  }
  // Between steps, closing the game costs at most a second of work.
  if(stepped||unsaved>=1)save();
 }
 function start(){
  job.on=true;
  for(const w of job.workers)if(w.step==='idle')next(w);
  save();
 }
 function pause(){job.on=false;save()}
 function reset(){wipe();cut.clear();logs=0;job=fresh();changes++}
 // Where one worker is now, and how far through the step they are.
 function pose(w){
  const u=w.total?1-w.left/w.total:1,done=w.total-w.left;
  if(w.path)return {...along(w.path,u),u,done};
  const place=w.tree&&cutting(site,w.tree);
  const yaw=place?place.yaw:atan2(site.x-w.at.x,site.z-w.at.z);
  return {...w.at,yaw,u,done,...place&&{log:place.log,lift:place.lift}};
 }
 open();
 return crew;
}
