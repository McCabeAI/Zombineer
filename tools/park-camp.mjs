// Works out where the tree crew parks in the woods by Camp and how it drives
// there, with the same parking any crew uses anywhere else, and saves the
// answer in src/crew-parking.js so the game doesn't have to think about it at
// the start. Run it again when Camp, its trees or src/park.js change, then
// tools/choose-trees.mjs:
//   node tools/park-camp.mjs && node tools/choose-trees.mjs
import {writeFileSync} from 'node:fs';
import {surroundings} from '../src/map-solids.js';
import {findParking,seekDrive,ahead,pack} from '../src/park.js';
import {regionChunk} from '../src/wilds.js';
import {TILE,river,width} from '../src/valley.js';
import {yard,rack,ends,bulk,BEHIND} from '../src/camp-yard.js';
// Metres: room to swing an axe, woods close enough to walk to, and how wide a
// stack stays clear of the lanes. Chosen by timing six whole jobs with each.
const SWING=1.1,NEAR=18,WIDE=1.5;
const {hypot,floor,PI}=Math,round=n=>+n.toFixed(3);

const around=extra=>surroundings({x:24,z:-25},64,{gone:p=>p.type==='bush',extra:[{...rack,w:bulk.camp[0],d:bulk.camp[1]},...extra]});
// Every tree a crew from Camp could walk to, this side of the river. Those next
// to the rack are quicker to carry home by hand.
function wood(near=NEAR,far=999){
 const list=[];
 for(let i=floor(-12/TILE);i<=floor(60/TILE);i++)for(let j=floor(-66/TILE);j<=floor(-20/TILE);j++)for(const p of regionChunk(i,j))
  if(['tree','pine','fir'].includes(p.type)&&p.x>-12&&p.x<60&&p.z<-20&&p.z>-66&&p.x-river(p.z)>width(p.z)+6&&hypot(p.x-rack.x,p.z-rack.z)>near&&hypot(p.x-rack.x,p.z-rack.z)<far)list.push(p);
 return list;
}
// The trees beside the rack are the first to be cut, so leave room to work there.
const beside=wood(0,6).map(p=>({x:p.x,z:p.z,r:2.2}));
let land=around(beside);
// Share the trees out between four places to park, each in the middle of its own.
function groups(list,names={woods:{x:28,z:-45},west:{x:7,z:-38},north:{x:31,z:-58},middle:{x:16,z:-40}}){
 let middle=Object.entries(names).map(([id,p])=>({id,...p,many:[]}));
 for(let n=0;n<20;n++){
  for(const g of middle)g.many=[];
  for(const t of list)middle.reduce((a,b)=>hypot(b.x-t.x,b.z-t.z)<hypot(a.x-t.x,a.z-t.z)?b:a).many.push(t);
  for(const g of middle){g.x=g.many.reduce((s,t)=>s+t.x,0)/g.many.length;g.z=g.many.reduce((s,t)=>s+t.z,0)/g.many.length}
 }
 return middle;
}
// Logs wait in a heap behind the truck. Everybody needs room to swing a log
// round, at the heap and beside the bed. Each place to stand that is missing
// keeps somebody waiting.
const open=(q,f,side,least)=>{const p=ahead(q,f,side),k=land.at(p.x,p.z);return k>=0&&land.berth[k]>=least};
const bed=[[-3.85,-.75],[-3.85,.75],[-1.05,-2.35],[-1.05,2.35]],pile=[[-2.45,0],[-2.45,-1.75],[-2.45,1.75],[0,-2.88],[0,2.88]];
const heap=q=>![[0,0],[0,-1.53],[0,1.53]].every(([f,s])=>open(q,f-BEHIND,s,1.1))?Infinity:
 30*bed.filter(([f,s])=>!open(q,f,s,SWING)).length+15*pile.filter(([f,s])=>!open(q,f-BEHIND,s,SWING)).length;
const stackOf=p=>({...ahead(p,-BEHIND),yaw:p.yaw,w:bulk.woods[0]+.35,d:bulk.woods[1]+.35});
const far=(p,b)=>{const x=p.x-b.x,z=p.z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw);return hypot(Math.max(0,Math.abs(x*c-z*s)-b.w),Math.max(0,Math.abs(x*s+z*c)-b.d))};
function drive(from,to){
 const search=seekDrive(land,from,to,{most:150000});
 for(;;){const {done,value}=search.next();if(done)return value}
}
export function work(){
 const stops={},lanes=[];
 // The furthest first. Each later place keeps its logs off the way to those
 // before it, and its own way off their logs.
 for(const {id,x,z,many} of groups(wood()).sort((a,b)=>hypot(b.x-yard.x,b.z-yard.z)-hypot(a.x-yard.x,a.z-yard.z))){
  land=around([...beside,...Object.values(stops).map(stackOf)]);
  const r=findParking(land,{x,z,r:1,many:many.map(t=>({x:t.x,z:t.z,r:1}))},{people:3,loads:12,home:yard,start:yard,back:yard,tries:200,budget:200000,within:34,
   clear:q=>lanes.some(p=>far(p,stackOf(q))<WIDE)?false:heap(q)});
  if(r.error)throw Error('Nowhere to park for the '+id+' trees: '+r.error);
  const spot=stops[id]={x:round(r.spot.x),z:round(r.spot.z),yaw:round(r.spot.yaw)};
  for(const runs of [drive(yard,spot),drive(spot,yard)])for(const {line} of runs??[])lanes.push(...line);
 }
 land=around([...beside,...Object.values(stops).map(stackOf)]);
 const order={camp:yard,woods:stops.woods,west:stops.west,north:stops.north,...stops.middle&&{middle:stops.middle}},all={...order,...ends},drives={};
 for(const a in all)for(const b in all)if(a!==b){
  const runs=drive(a in ends?{...all[a],yaw:all[a].yaw+PI}:all[a],all[b]);
  if(!runs)throw Error('No way from '+a+' to '+b);
  drives[a+' '+b]=pack(land,runs);
 }
 const {camp,...rest}=order;return {stops:rest,drives};
}
if(process.argv[1]?.endsWith('park-camp.mjs')){
 const {stops,drives}=work();
 writeFileSync(new URL('../src/crew-parking.js',import.meta.url),`// Where the tree crew parks by Camp, and its drives. Made by tools/park-camp.mjs.\nexport const stops=${JSON.stringify(stops)};\nexport const drives={\n${Object.entries(drives).map(([k,v])=>` '${k}':${JSON.stringify(v)}`).join(',\n')}\n};\n`);
 console.log(stops);
}
