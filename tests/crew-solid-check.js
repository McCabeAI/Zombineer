// Reads what the tree crew draws and finds anything sharing a space. It looks
// at the drawn parts and the map, not at what the crew thinks is there.
import {overlaps,person,vehicle} from '../src/solids.js';
import {working,standing,makesWay} from '../src/crew-art.js';
import {bulk} from '../src/camp-ways.js';
import {places,campPlaceCount,TILE} from '../src/valley.js';
import {fleet} from '../src/fleet.js';
import {regionChunk} from '../src/wilds.js';

// Half sizes of the props near the crew, measured from the models. Log piles and
// crates on the original plan are placeholders that src/scenery.js never draws.
const props={cottage:[2.3,2.3],garden:[3.96,2.95],well:[1.2,1.05],tank:[1.64,1.64],mill:[2.41,2.6]};
const trunks={tree:.48,pine:.48,fir:.48,rock:.9};
const block=(of,p,[w,d],lo,hi)=>({of,x:p.x,z:p.z,yaw:p.yaw??0,w,d,lo,hi}),fixed=s=>({...s,still:true});
const land=[];
for(const p of fleet.vehicles)if(Math.hypot(p.x-12,p.z+35)<60)land.push(...vehicle(p.type,p,p).map(fixed));
for(const p of places.slice(0,campPlaceCount)){
 if(props[p.type])land.push(fixed(block(p,p,props[p.type].map(n=>n*p.scale),0,2.5)));
 else if(trunks[p.type])land.push({of:p,x:p.x,z:p.z,r:trunks[p.type]*p.scale,lo:0,hi:2,still:true});
}
const wild=[];
for(let i=-1;i<=2;i++)for(let j=-3;j<=0;j++)for(const p of regionChunk(i,j))if(trunks[p.type]&&!makesWay(p))wild.push(p);

export function drawn(crew){
 const list=[...land];let n=0;
 for(const p of wild)if(!crew.has(p))list.push({of:p,x:p.x,z:p.z,r:(p.type==='rock'?.9:.3)*p.scale,lo:0,hi:p.type==='rock'?.75*p.scale:3,still:true});
 for(const p of standing(crew)){
  if(p.type==='logRack')list.push(fixed(block('log rack',p,bulk.camp,0,1.5)));
  if(p.type==='skids')list.push(fixed(block('skids',p,[bulk.woods[0],.74],0,.6)));
  if(p.type==='stump')list.push({of:p,x:p.x,z:p.z,r:.35*p.scale,lo:0,hi:.4,still:true});
 }
 let own='log on the ground';
 for(const p of working(crew)){
  if(p.type==='crewPickup'){
   list.push(...vehicle('pickup',p,'pickup'));
   for(const r of p.riders)list.push(...person(r,'person '+ ++n).map(s=>({...s,bed:true})));
  }
  if(p.type==='driver'){
   own='log on the ground';
   const of='person '+ ++n;list.push(...person(p,of).map(s=>({...s,bed:p.bed})));
   // A log on the shoulder, above the bed and the stacks.
   if(p.variant>=50&&p.variant<60){const s=Math.sin(p.yaw),c=Math.cos(p.yaw);list.push({of,load:true,x:p.x+.53*c,z:p.z-.53*s,yaw:p.yaw,w:.2,d:1.1,lo:1.04,hi:1.44})}
  }
  // A log being set down clears everyone but whoever holds it. It is on its
  // way into the bed or onto the pile, so those may touch it.
  if(p.handing)list.push({of:'person '+(n+1),handing:true,settled:p.settled,x:p.x,z:p.z,yaw:p.yaw,w:.2,d:1.1,lo:p.lift,hi:p.lift+.4});
  else if(p.type==='log')list.push({of:own,x:p.x,z:p.z,yaw:p.yaw,w:.2,d:1.1,lo:0,hi:.4});
  // What a falling tree sweeps through, while it comes down.
  if(p.pitch>.3){const r=Math.sin(p.pitch)*4.6*p.scale;for(let d=1.2*p.scale;d<=r;d+=.6)list.push({of:own='falling tree '+p.x,x:p.x+d*Math.sin(p.yaw),z:p.z+d*Math.cos(p.yaw),r:1.5*p.scale,lo:0,hi:3,tree:true})}
 }
 return list;
}
const name=s=>(s.load||s.handing?'log of ':'')+(s.of.type??s.of);
export function faults(crew){
 return overlaps(drawn(crew)).filter(({a,b})=>{
  const piles=['pickup','log rack','skids'];
  if(a.handing&&piles.includes(b.of)||b.handing&&piles.includes(a.of))return false;
  // One that has landed is part of the pile the next one is put on.
  if(a.handing&&b.handing&&(a.settled||b.settled))return false;
  // People ride in the bed, standing on the load to hand logs down.
  if(a.bed&&(b.of==='pickup'||b.handing)||b.bed&&(a.of==='pickup'||a.handing))return false;
  // Crowns brush through standing trees. Trunks and people do not.
  const falling=a.tree?b:b.tree?a:null;
  if(falling)return falling.tree||!falling.still;
  return true;
 }).map(({a,b,depth})=>name(a)+' is '+depth.toFixed(2)+' m into '+name(b)+' at '+a.x.toFixed(1)+','+a.z.toFixed(1));
}
