// What the tree crew leaves in the world and how the workers look while on
// screen. Reads the crew's data and never changes it.
import {LOG,ROW,YARD,SITE} from './tree-crew.js';
import {stops,drive} from './camp-ways.js';
import {motorModels} from './motorpool.js';
const bark='#835332',dark='#6a432d',wood='#dba367',ring='#c98f50',iron='#4d626a',gold='#ffba2d';
const {PI,sin,cos,min,max,round,hypot}=Math;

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
const pitch=LOG.radius*2.05,base=.17;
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
// The pickup with its logs, as one model so the bed always hides their feet.
export function crewPickup(k,l,n=0){
 motorModels.pickup(k,l,0);
 const r=LOG.radius*.96;
 for(let i=0;i<n;i++){
  const top=i>=4,x=((top?i-4:i)-(top?1:1.5))*.4,y=1.255+r+(top?.345:0),c=i%3?bark:dark;
  k.cyl(x,y,-1.24,r,2.16,c,l===2?5:l?7:10,PI/2);
  if(l<2)k.cyl(x,y,-2.33,r*.86,.03,wood,l?7:10,PI/2);
 }
}
export const crewModels={stump,log,logRack,skids,crewPickup};
export const crewShadow={stump:[.72,.62],logRack:[3.1,1.5],skids:[1.7,1.3],crewPickup:[1.54,3.07]};

// Fill the bottom row, then each shorter row above it.
function stacked(site,n,wide){
 let row=0,i=n;
 while(i>=wide-row&&row<wide-1){i-=wide-row;row++}
 const a=(i-(wide-row-1)/2)*pitch;
 return {type:'log',variant:n%3===0?1:0,x:site.x+a*cos(site.yaw),z:site.z-a*sin(site.yaw),
  y:base+row*pitch*.87,yaw:site.yaw+.035*sin(n*5),scale:1,order:site.z+.02+row*.01+i*.0001};
}
// Bushes, stones and flowers make way for the stacks and the truck.
let lane;
export function makesWay(p){
 if(p.x<-10||p.x>40||p.z>-9||p.z<-48)return false;
 lane??=['woods','camp'].flatMap(to=>drive(to).path.filter((_,i)=>i%8===0));
 return hypot(p.x-YARD.x,p.z-YARD.z)<3.9||hypot(p.x-SITE.x,p.z-SITE.z)<3||
  !['tree','pine','fir'].includes(p.type)&&lane.some(q=>hypot(p.x-q.x,p.z-q.z)<1.9);
}
// Everything that stays put. Rebuilt only when a tree or log changes.
export function standing(crew){
 const still=p=>({variant:0,x:p.x,z:p.z,yaw:p.yaw,scale:1});
 const list=[{...still(YARD),type:'logRack'},{...still(SITE),type:'skids'}];
 for(const p of crew.cut.values())
  list.push({type:'stump',variant:p.type==='tree'?0:1,x:p.x,z:p.z,yaw:p.x*7%6,scale:p.scale});
 for(let n=0;n<crew.logs;n++)list.push(stacked(YARD,n,ROW));
 for(let n=0;n<crew.waiting;n++)list.push(stacked(SITE,n,6));
 return list;
}
// Pull back slowly, strike fast, then rest the blade in the trunk.
function swing(t){
 const u=t/1.15%1;
 return 40+round(4*(u<.55?1-u/.55:u<.7?(u-.55)/.15:1));
}
export function working(crew){
 const parts=[],{workers,truck,pickup}=crew.job;
 const driver=workers.find(w=>w.step==='drive');
 if(pickup||truck.load||driver){
  const {x,z,yaw}=driver?crew.pose(driver):stops[truck.at];
  parts.push({x,z,yaw,type:'crewPickup',variant:min(7,truck.load)});
 }
 for(const [i,w] of workers.entries()){
  if(w===driver)continue;
  const p=crew.pose(w),{step,tree}=w,at={x:p.x,z:p.z,yaw:p.yaw};
  let frame=0;
  // Walk beside each other on the way, and meet the exact spot at each end.
  if(w.path){
   const off=(i-1)*.55*min(1,p.done/1.5,w.left/1.5);
   at.x+=off*cos(p.yaw);at.z-=off*sin(p.yaw);
  }
  if(['go','fetch','meet','board','home'].includes(step))frame=round(4*sin(p.done*6.6));
  if(step==='carry')frame=50+round(2+2*sin(p.done*5.4));
  if(step==='stack')frame=52;
  if(step==='load'||step==='unload')frame=p.log?(p.still?52:50+round(2+2*sin(p.done*5.4))):round(4*sin(p.done*6.6));
  if(step==='chop')frame=swing(p.done);
  if(step==='fall'||step==='trim'){
   const trim=step==='trim'?p.u:0,shrink=max(0,min(1,(trim-.55)/.1));
   if(shrink<1){
    const lean=step==='trim'?1:p.u*p.u*(1+.06*sin(p.u*PI)),angle=1.36*min(1,lean),s=tree.scale*(1-shrink);
    const broad=tree.type==='tree',reach=sin(angle)*(broad?2.8:3.4),wide=broad?2.45:2;
    parts.push({...at,x:tree.x,z:tree.z,type:tree.type,variant:tree.variant,pitch:angle,pivot:.35,
     scale:s,twist:tree.yaw-p.yaw,footprint:[wide,max(wide,reach+.84),reach]});
   }
   if(shrink>0)parts.push({...p.log,yaw:p.yaw,type:'log',variant:0,footprint:[.34,1.2,0]});
   if(step==='trim'&&trim<.6)frame=swing(p.done);
   if(trim>=.6){
    // Walk around the stump to the log, then bend to lift it.
    const t=min(1,(trim-.6)/.3);
    at.x+=(p.lift.x-p.x)*t;at.z+=(p.lift.z-p.z)*t;
    frame=t<1?round(4*sin(p.done*6.6)):20;
   }
  }
  parts.push({...at,type:'driver',variant:frame});
 }
 return parts;
}
