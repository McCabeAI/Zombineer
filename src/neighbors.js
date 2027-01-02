// What another crew has to know about the ones already out there: where they
// work, where they drive, and who is about right now. World metres.
import {actors} from './driver.js';
import {sites as digs} from './sites.js';
import {land} from './land.js';
import {x as rx,z as rz} from './dig-site.js';
import {stops,stacks,bulk,makesWay,drive,walk} from './camp-ways.js';
import {slots,GATE,EDGE} from './tree-crew.js';
import {fellable} from './crew-trees.js';
import {errands} from './errands.js';
import {bodyOf} from './park.js';
import {PILE} from './wood.js';
import {PERSON,depth} from './solids.js';
const {hypot,abs}=Math;
// As far round the excavator as anything of its job goes.
const RING=11.2,REACH=9.3;

// What only the running game knows: trees already cut, Camp's stacks, the lanes
// the wood crew drives, and every dig with everything that moves there.
// Where the wood crew walks and carries: round every tree it can cut, from
// there to where it parks and stacks, and about Camp. A second truck standing
// in there would be in its way all day.
let yard=null;
function wood(){
 if(yard)return yard;yard=[];
 const line=(path,r)=>{for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],n=Math.ceil(hypot(b.x-a.x,b.z-a.z)/2);for(let k=0;k<=n;k++)yard.push({x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n,r})}};
 const places=Object.values(stacks),close=p=>places.reduce((a,b)=>hypot(b.x-p.x,b.z-p.z)<hypot(a.x-p.x,a.z-p.z)?b:a);
 for(const [x,z] of fellable)line([{x,z},close({x,z})],4);
 for(const k in stacks)yard.push({...stacks[k],r:5},{...stops[k],r:5});
 const spots=[slots.rest[0],GATE,EDGE,...Object.values(slots.piles).map(l=>l[0]),...Object.values(errands).flat().flatMap(k=>k.places)];
 for(const p of spots){const way=walk(slots.camp[1],p);if(way)line(way.path,1.8)}
 for(const a in stops)for(const b in stops)if(a!==b)drive(b,a).path.forEach((p,i)=>{if(i%8===0)yard.push({x:p.x,z:p.z,yaw:p.yaw,w:bulk.pickup[0]+.3,d:bulk.pickup[1]+.3})});
 return yard;
}
export function around(job){
 const extra=[],gone=new Set();
 if(hypot(job.x,job.z)<160){
  extra.push(...wood());
  if(wood().some(q=>q.r&&hypot(q.x-job.x,q.z-job.z)<q.r))return {refuse:'The wood crew needs the room there'};
 }
 for(const s of [digs.home,...digs.list])if(hypot(job.x-s.x,job.z-s.z)<100){
  for(const p of s.site.hidden??[])gone.add(p);
  // Keep away from where the machines swing and turn.
  if(s===digs.home)extra.push({x:rx,z:rz,r:RING},{x:rx-19.5,z:rz+10,yaw:0,w:9,d:5});
  else if(s.rigged&&!s.away)extra.push({x:s.x,z:s.z,r:REACH});
  // People move about. They are waited for, and gone round if they stay.
  for(const q of s.space.movers())if(!q.over&&!q.who&&!q.guest)extra.push(q.r?{x:q.x+s.x,z:q.z+s.z,r:q.r+.3}:{x:q.x+s.x,z:q.z+s.z,yaw:q.yaw,w:q.w+.3,d:q.d+.3});
 }
 // Stacks of logs, and the bulldozer where somebody left it.
 for(const p of digs.wood?.piles??[])if(hypot(job.x-p.x,job.z-p.z)<100)extra.push({x:p.x,z:p.z,yaw:p.yaw,...PILE});
 const d=actors.dozer;if(d&&hypot(job.x-d.x,job.z-d.z)<100)extra.push({x:d.x,z:d.z,r:2.9});
 const e=actors.rover?.at;if(e&&hypot(job.x-e.x,job.z-e.z)<100)extra.push({x:e.x,z:e.z,r:4.2});
 // And the ground they have still to dig, with the way from spot to spot.
 const todo=digs.project?.stations??[];
 todo.forEach((o,i)=>{
  const r=o.rig?REACH:5,a=todo[i-1];if(hypot(o.x-job.x,o.z-job.z)>100)return;
  extra.push({x:o.x,z:o.z,r});for(const q of o.piles??[])extra.push({x:q.x,z:q.z,r:q.r+.6});
  if(a){const d=hypot(o.x-a.x,o.z-a.z);for(let k=0;k<d;k+=2)extra.push({x:a.x+(o.x-a.x)*k/d,z:a.z+(o.z-a.z)*k/d,r:3.2})}
 });
 return {extra,height:land,ground:(x,z)=>abs(digs.change(x,z))>.12,gone:p=>gone.has(p)||!!actors.cut?.(p)||makesWay(p)||!!actors.gone?.(p)};
}
// Who and what belongs to other crews and can move: the wood crew with the
// pickup, and everybody and every machine at the digs.
const near=p=>[...actors.crew.flatMap(q=>q.type==='crewPickup'?[{x:q.x,z:q.z,yaw:q.yaw,w:bulk.pickup[0],d:bulk.pickup[1],big:true,parked:Object.values(stops).some(p=>hypot(p.x-q.x,p.z-q.z)<.1)}]:q.type==='driver'?[{x:q.x,z:q.z,r:PERSON}]:[]),
 ...[digs.home,...digs.list].filter(s=>hypot(p.x-s.x,p.z-s.z)<100).flatMap(s=>s.space.movers().filter(q=>!q.over&&q.of!=='heap'&&!q.guest).map(q=>({...q,x:q.x+s.x,z:q.z+s.z,big:!q.who,parked:q.of==='excavator'||q.of==='pickup'&&s.pickup.phase==='parked'})))];
const grown=(q,k)=>({...q,lo:0,hi:3,...q.r?{r:q.r+k}:{w:q.w+k,d:q.d+k}});
// As solids to go round, with a little room.
export const others=p=>near(p).map(q=>grown(q,q.big?.4:.5));
const truck=bodyOf('pickup');
// Would the pickup be on top of any of them, or nearly? Something that drives
// needs more room than somebody on foot, and something parked needs the least.
export const busy=p=>{const me={x:p.x,z:p.z,yaw:p.yaw,w:truck.w,d:truck.d,lo:0,hi:3};return near(p).some(q=>depth(me,grown(q,q.parked?.2:q.big?1.2:.3))>0)};
// Work asked for in the middle of a dig is done from its edge.
export function edgeOf(p){
 const s=[digs.home,...digs.list].find(s=>(s===digs.home||s.rigged&&!s.away)&&hypot(p.x-s.x,p.z-s.z)<(s===digs.home?RING:REACH));
 return s?{x:s.x,z:s.z,r:s===digs.home?RING:REACH}:{x:p.x,z:p.z};
}
