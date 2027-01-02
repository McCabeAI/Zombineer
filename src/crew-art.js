// What the tree crew leaves in the world and how the workers look while on
// screen. Reads the crew's data and never changes it.
import {LOG,ROW,YARD,PITCH as pitch,PACE,lie,pull,perch} from './tree-crew.js';
import {driver} from './driver.js';
import {seats} from './seats.js';
import {errands} from './errands.js';
import {stops,stacks,ahead,shouldered} from './camp-ways.js';
export {makesWay} from './camp-ways.js';
import {WALK,STRIDE} from './pace.js';
import {motorModels} from './motorpool.js';
const bark='#835332',dark='#6a432d',wood='#dba367',ring='#c98f50',iron='#4d626a',gold='#ffba2d';
const {PI,sin,cos,min,max,round,atan2}=Math;

export function stump(k,l,v=0){
 k.cyl(0,.17,0,.43,.34,v?dark:bark,l===2?6:10,0,0,0,.35);
 k.cyl(0,.35,0,.35,.035,wood,l===2?6:10);
 if(l===2)return;
 k.cyl(0,.372,0,.2,.012,ring,9);k.cyl(0,.382,0,.1,.012,wood,7);
 for(let i=0;i<5;i++){
  const a=i*1.257+.3,x=sin(a),z=cos(a);
  k.rod([x*.28,.17,z*.28],[x*.66,.01,z*.66],.1,v?dark:bark,5);
 }
 if(!l)for(let i=0;i<7;i++)k.box(sin(i*2.1)*(.62+i*.05),.02,cos(i*2.1)*(.62+i*.05),.13,.035,.07,i%2?wood:'#f0c98d',0,0,i);
}
export function log(k,l,v=0){
 const {length:d,radius:r}=LOG,n=l===2?5:l?7:10;
 k.cyl(0,r,0,r,d,v?dark:bark,n,PI/2);
 if(l===2)return;
 for(const s of [-1,1]){
  k.cyl(0,r,s*d/2,r*.86,.03,wood,n,PI/2);
  if(!l)k.cyl(0,r,s*(d/2+.016),r*.5,.02,ring,8,PI/2);
 }
}
const base=.17;
// Two timber sleepers with strapped, bolted posts show where logs belong.
export function logRack(k,l){
 const half=ROW*pitch/2+.17;
 for(const z of [-.62,.62]){
  k.box(0,.085,z,half*2+.3,.17,.26,'#b97840',l?0:.03);
  for(const s of [-1,1]){
   k.box(s*half,.72,z,.2,1.44,.22,bark,l?0:.03);
   k.box(s*half,1.44,z,.27,.14,.29,gold,l?0:.035);
   if(l===2)continue;
   k.box(s*half,.3,z,.25,.16,.27,iron);
   k.rod([s*half,.95,z],[s*(half+.62),.1,z],.065,bark,6);
   if(!l)for(const h of [.3,1.1])k.cyl(s*half,h,z+.145,.05,.05,gold,7,PI/2);
  }
 }
}
// Two split logs keep a loose stack off the ground where the truck loads.
export function skids(k,l){
 for(const z of [-.62,.62]){
  k.box(0,.085,z,2.9,.17,.24,bark,l?0:.03);
  if(l<2)for(const s of [-1,1])k.rod([s*1.38,.05,z],[s*1.48,.62,z],.06,dark,6);
 }
}
// The pickup with its logs and whoever sits in the bed, as one model so the
// cab and the sides of the bed hide what is behind them. The variant is the
// number of logs plus 8 for each bit of a mask of taken places.
const bedded=(logs,taken)=>logs+8*taken.reduce((m,i)=>m|1<<i,0);
export function crewPickup(k,l,v=0){
 const n=v%8,mask=v>>3;
 motorModels.pickup(k,l,0);
 seats.pickup.places.forEach((p,i)=>{if(mask>>i&1)k.group(p.side,perch(p,n),p.along,0,0,0,()=>driver(k,l,90))});
 const r=LOG.radius*.96;
 for(let i=0;i<n;i++){
  const [x,floor]=bedSpot(i),y=floor+r,c=i%3?bark:dark;
  k.cyl(x,y,-1.24,r,2.16,c,l===2?5:l?7:10,PI/2);
  if(l<2)k.cyl(x,y,-2.33,r*.86,.03,wood,l?7:10,PI/2);
 }
}
export const crewModels={stump,log,logRack,skids,crewPickup};
export const crewShadow={stump:[.72,.62],logRack:[3.1,1.5],skids:[1.7,1.3],crewPickup:[1.54,3.07]};

export function stacked(site,n,wide){
 const {row,i,a}=lie(n,wide);
 return {type:'log',variant:n%3===0?1:0,x:site.x+a*cos(site.yaw),z:site.z-a*sin(site.yaw),
  y:base+row*pitch*.87,yaw:site.yaw+.035*sin(n*5),scale:1,order:site.z+.02+row*.01+i*.0001};
}
// Everything that stays put. Rebuilt only when a tree or log changes.
export function standing(crew){
 const still=p=>({variant:0,x:p.x,z:p.z,yaw:p.yaw,scale:1});
 const list=[{...still(YARD),type:'logRack'},...Object.keys(crew.piles).filter(k=>k==='woods'||crew.piles[k]).map(k=>({...still(stacks[k]),type:'skids'}))];
 for(const p of crew.cut.values())
  list.push({type:'stump',variant:p.type==='tree'?0:1,x:p.x,z:p.z,yaw:p.x*7%6,scale:p.scale});
 for(let n=0;n<crew.logs;n++)list.push(stacked(YARD,n,ROW));
 for(const k in crew.piles)for(let n=0;n<crew.piles[k];n++)list.push(stacked(stacks[k],n,6));
 return list;
}
const bedSpot=n=>{const top=n>=4;return [((top?n-4:n)-(top?1:1.5))*.4,1.255+(top?.345:0)]};
// Who is putting a log down where, and how soon it lands. Below zero it has
// landed, but is not counted until they are back where they started.
const putting=w=>w.step==='stack'?[w.to,w.left]:w.step==='load'||w.step==='unload'?[w.step==='load'?'truck':'camp',w.left-(w.total-w.there-(w.lift??PACE.lift))]:null;
// A log on its way between somebody's shoulder and a stack or the bed. It
// rises over the edge and settles where the next log of that pile lies.
function handing(crew,w,p){
 const mine=putting(w);if(!mine)return null;
 const {truck,workers}=crew.job,bed=n=>{const [x,lift]=bedSpot(min(6,n)),at=stops[truck.at];return {...ahead(at,-1.24,x),lift,yaw:at.yaw}};
 const stack=(pile,n)=>{const {y,...q}=stacked(stacks[pile],n,pile==='camp'?ROW:6);return {...q,lift:y}};
 const spot=(pile,n)=>pile==='truck'?bed(truck.load+n):stack(pile,(pile==='camp'?crew.logs:crew.piles[pile])+n);
 // Logs land in the order people finish putting them down.
 const turn=()=>workers.filter(o=>{const q=o!==w&&putting(o);return q&&q[0]===mine[0]&&q[1]<mine[1]}).length;
 const lying=q=>({type:'log',variant:0,scale:1,x:q.x,z:q.z,yaw:q.yaw,lift:q.lift,footprint:[.34,1.2,0],handing:true});
 if(mine[1]<=0)return {log:{...lying(spot(mine[0],turn())),settled:true}};
 let u,place;
 if(w.step==='stack'||p.part>=1){u=w.step==='stack'?p.u:p.part-1;place=spot(mine[0],turn())}
 else if(p.still){u=1-p.part;place=w.step==='load'?stack(truck.at,crew.piles[truck.at]):bed(truck.load)}
 else return null;
 const v=u*u*(3-2*u),from=shouldered(p),spin=atan2(sin(2*(place.yaw-p.yaw)),cos(2*(place.yaw-p.yaw)))/2;
 const face=atan2(place.x-p.x,place.z-p.z),look=atan2(sin(face-p.yaw),cos(face-p.yaw));
 return {yaw:p.yaw+look*min(1,v*2),log:lying({x:from.x+(place.x-from.x)*v,z:from.z+(place.z-from.z)*v,
  lift:1.04+(place.lift-1.04)*v+.75*sin(PI*v),yaw:p.yaw+spin*max(0,2*v-1)})};
}
const ease=u=>u*u*(3-2*u);
// One stroke a turn, from the ready stance and back to it: draw back, pause at
// the top, strike with gathering speed, rest in the trunk, lift out. A whole
// number of strokes fits each job, so nothing is cut off midway.
export const ready=.55,stance=t=>40+round(24*t)/6;
export function swing(turns){
 const u=turns%1;
 return stance(u<.44?ready*(1-ease(u/.44)):u<.5?0:u<.67?((u-.5)/.17)**2:u<.75?1:1+(ready-1)*ease((u-.75)/.25));
}
const strokes={chop:7,trim:3};
// Half steps between the drawn poses, in time with the ground covered.
export const gait=s=>round(8*sin(s*WALK*STRIDE))/2,laden=(s,rate)=>50+round(4+4*sin(s*WALK*rate*STRIDE))/2;
export function working(crew){
 const parts=[],{workers,truck,pickup}=crew.job;
 const atWheel=workers.find(w=>w.step==='drive');
 const sitting=workers.filter(w=>['sit','ride'].includes(w.step)&&crew.pose(w).bed);
 if(!(crew.job.lent&&!atWheel)&&(pickup||truck.load||workers.some(w=>w.seat!==undefined)||workers.some(w=>w.task!==undefined))){
  const {x,z,yaw}=crew.wheels();
  parts.push({x,z,yaw,type:'crewPickup',variant:bedded(min(7,truck.load),sitting.map(w=>w.seat)),riders:sitting.map(crew.pose)});
 }
 for(const w of workers){
  if(w===atWheel||sitting.includes(w))continue;
  const p=crew.pose(w),{step,tree}=w,at={x:p.x,z:p.z,yaw:p.yaw};
  // Out of sight in the cab.
  if(p.cab||p.inside)continue;
  let frame=0;
  if(p.bed){
   at.lift=p.lift;at.bed=true;
   // In front of the pickup it stands on.
   at.depth=max(p.z,crew.wheels().z)+.1;
   // Turned to whoever takes the logs, and bending to pass them down.
   const taker=step==='help'&&workers.find(o=>o.step==='unload'),q=taker&&crew.pose(taker);
   if(q){at.yaw=atan2(q.x-p.x,q.z-p.z);frame=q.still&&q.part<1?70:0}
   else if(p.climbing)frame=gait(p.done*.8);
  }else if(step==='mount'||step==='down')frame=gait(p.done);
  if(['go','fetch','meet','board','home','leave','walk'].includes(step))frame=gait(p.done);
  if(step==='wait'&&p.load)frame=52;
  if(step==='aside')frame=p.load?laden(p.done,pull(w)):gait(p.done);
  if(step==='carry')frame=laden(p.done,pull(w));
  if(step==='work')frame=(errands[w.stand][w.leg].pose==='dig'?10:80)+round(2-2*cos(p.done*2.4));
  if(step==='stack')frame=52;
  if(step==='load'||step==='unload')frame=p.load?(p.still?52:laden(p.done,pull({}))):gait(p.done);
  if(step==='chop')frame=swing(p.u*strokes.chop);
  if(step==='fall')frame=stance(ready);
  if(step==='fall'||step==='trim'){
   const trim=step==='trim'?p.u:0,shrink=max(0,min(1,(trim-.4)/.1));
   if(shrink<1){
    const lean=step==='trim'?1:p.u*p.u*(1+.06*sin(p.u*PI)),angle=1.36*min(1,lean),s=tree.scale*(1-shrink);
    const broad=tree.type==='tree',reach=sin(angle)*(broad?2.8:3.4),wide=broad?2.45:2;
    parts.push({...at,x:tree.x,z:tree.z,type:tree.type,variant:tree.variant,pitch:angle,pivot:.35,
     scale:s,twist:tree.yaw-p.yaw,footprint:[wide,max(wide,reach+.84),reach]});
   }
   if(shrink>0)parts.push({...p.log,yaw:p.fell,type:'log',variant:0,footprint:[.34,1.2,0]});
   if(step==='trim'&&trim<.5)frame=swing(trim/.5*strokes.trim);
   if(step==='trim'&&trim>=.5)frame=p.walking?gait(p.done):20;
  }
  const passing=handing(crew,w,p);
  if(passing)parts.push(passing.log);
  if(passing?.yaw!==undefined){at.yaw=passing.yaw;frame=70}
  parts.push({...at,type:'driver',variant:frame});
 }
 return parts;
}
