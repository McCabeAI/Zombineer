import {RISE,RUN} from './camera.js';
import {REACH_MAX,LOOSE_DENSITY} from './soil.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const reachable=(soil,p)=>{
 const r=Math.hypot(p.x,p.z);
 return r>=soil.inner-1e-7&&r<=REACH_MAX+1e-7;
};
// Would a pile here run up against something that stands there?
const hemmed=(soil,p,r)=>{
 if(!soil.shut)return false;
 if(soil.shut(p.x,p.z))return true;
 for(let a=0;a<6.28;a+=.5)for(const k of [.5,.95])if(soil.shut(p.x+k*r*Math.sin(a),p.z+k*r*Math.cos(a)))return true;
 return false;
};
const clear=(points,p,r)=>points.every(q=>(q.x-p.x)**2+(q.z-p.z)**2>r*r);
// On a hillside a heap runs out further on its low side, so it needs more room
// above a cut than beside or below it.
const STANDS=.7;
const holdsOff=(soil,plan,p)=>{
 if(!soil.lie&&!soil.leans)return clear(plan.points,p,plan.radius+.42);
 const h=soil.lieAt,gx=(h(p.x-1,p.z)-h(p.x+1,p.z))/2,gz=(h(p.x,p.z-1)-h(p.x,p.z+1))/2,{radius}=plan;
 if(Math.hypot(gx,gz)<.04)return clear(plan.points,p,radius+.42);
 return plan.points.every(q=>{const x=q.x-p.x,z=q.z-p.z,d=Math.hypot(x,z)||1,fall=Math.min(.5,Math.max(0,(x*gx+z*gz)/d));return d>radius*STANDS/(STANDS-fall)+.42});
};
const radiusFor=kg=>Math.cbrt(3*kg/(LOOSE_DENSITY*Math.PI*.7));

// Follow the slope to the local crest. Two touching mounds may share
// loose soil, but the handle should stay on the one under the finger.
function crest(soil,p){
 const s=soil.step;
 let peak=p,h=soil.height(p.x,p.z);
 if(!(h>0))return p;
 for(;;){
  const x=Math.round(peak.x/s)*s,z=Math.round(peak.z/s)*s;
  const previous=peak;
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
   const q={x:x+i*s,z:z+j*s},y=soil.height(q.x,q.z);
   if(y>h){peak=q;h=y}
  }
  if(peak===previous)break;
 }
 // Soil is deposited at the nearest grid node. A legitimate drop on a
 // ring can put that node just outside the exact reach of the boom.
 if(reachable(soil,peak))return peak;
 const r=Math.hypot(peak.x,peak.z);
 const k=Math.min(REACH_MAX,Math.max(soil.inner,r))/(r||1);
 return {x:peak.x*k,z:peak.z*k};
}

// The tip of a visible pile projects behind its footprint. March toward
// grade on the camera ray before resolving the intended bank in plan view.
export function bankTarget(soil,p){
 if(soil.looseKg>0){
  for(let h=6;h>0;h-=.04){
   const z=p.z+h*RUN/RISE;
   if(soil.height(p.x,z)>=h)return crest(soil,{x:p.x,z});
  }
 }
 return p;
}

export function fits(soil,plan,p){
 return !!p&&reachable(soil,p)&&!hemmed(soil,p,plan.radius)&&soil.depth(p.x,p.z)<=.1&&holdsOff(soil,plan,p);
}

// A high crest can exceed the arm's vertical reach. Find the nearest
// ring with a free shoulder on this same pile before taking a new load.
export function landingPoint(soil,plan){
 const {to,points}=plan;
 if(!to||!reachable(soil,to))return null;
 if(soil.height(to.x,to.z)<2.5)return to;
 for(let r=1.35;r<=3.4;r+=.5){
  let choice,low=2.5;
  for(let i=0;i<24;i++){
   const a=i*Math.PI/12,p={x:to.x+r*Math.sin(a),z:to.z+r*Math.cos(a)};
   const h=soil.height(p.x,p.z);
   if(h>0&&h<low&&reachable(soil,p)&&clear(points,p,2)){
    choice=p;low=h;
   }
  }
  if(choice)return choice;
 }
 return null;
}

const rolls=(soil,p,r)=>{for(let a=0;a<6.28;a+=.4)if(soil.depth(p.x+r*Math.sin(a),p.z+r*Math.cos(a))>.2)return true;return false};

// On a hillside a pile belongs below the cut, or beside it, where it stays put.
const uphill=(soil,p,c)=>{
 if(!soil.lie)return 0;
 const h=soil.lieAt,gx=(h(p.x+1,p.z)-h(p.x-1,p.z))/2,gz=(h(p.x,p.z+1)-h(p.x,p.z-1))/2,d=distance(p,c)||1;
 return 14*Math.max(0,Math.hypot(gx,gz)-.12)+12*Math.max(0,(h(p.x,p.z)-h(c.x,c.z))/d-.05);
};
function findBank(soil,plan){
 let best=Infinity,spot;
 const occupied=[];
 for(let i=0;i<48;i++){
  const a=i*Math.PI/24;
  for(const r of [5.9,5.25,6.6,4.25,7.08,3.5]){
   const p={x:Math.sin(a)*r,z:Math.cos(a)*r};
   let score=distance(p,plan.center)+Math.abs(5.8-r)*1.3+
    Math.max(0,Math.abs(p.x)+plan.radius-8.3)*2+(soil.inner?(p.x< -2&&Math.abs(p.z)<2?1.6:0)+Math.max(0,plan.radius+2.5-r)*3:0)+Math.max(0,plan.radius+r-9.7)*3;
   score+=uphill(soil,p,plan.center);
   if(score>=best||!fits(soil,plan,p))continue;
   // The crew won't fill a low place nobody asked them to fill.
   if(rolls(soil,p,plan.radius)){score+=9;if(score>=best)continue}
   if(soil.height(p.x,p.z)>0){occupied.push(p);continue}
   best=score;spot=p;
  }
 }
 if(spot)return spot;
 // Only search existing piles when fresh ground is unavailable.
 const seen=new Set();
 for(const p of occupied){
  const q=crest(soil,p),key=q.x+','+q.z;
  if(seen.has(key))continue;
  seen.add(key);
  const test={...plan};
  planBank(soil,test,q);
  if(!test.error)return q;
 }
}

export function planBank(soil,plan,bank){
 plan.stackedKg=0;
 plan.radius=radiusFor(plan.kg);
 const p=bank??findBank(soil,plan);
 if(!p)plan.error='No room for a pile. Erase part of the cut.';
 else{
  const to=plan.to=crest(soil,p);
  if(soil.height(to.x,to.z)>0){
   plan.stackedKg=soil.loose(to.x,to.z);
   plan.radius=radiusFor(plan.kg+plan.stackedKg);
  }
  if(!reachable(soil,to))plan.error=soil.inner?'Keep the pile between the rings.':'Keep the pile closer to the cut.';
  else if(soil.depth(to.x,to.z)>.1)plan.error='Choose flat ground or a pile.';
  else if(!fits(soil,plan,to))plan.error=plan.stackedKg?'Combined pile would cover the cut.':'Move the pile away from the cut.';
  else if(!landingPoint(soil,plan))plan.error='Pile too high. Choose another spot.';
 }
 return plan;
}
