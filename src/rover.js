// The excavator off its spot, while it pushes trees over with its arm. It
// stands here until the dig begins and it crawls to its first spot. Where it
// is and how far away it is belong to digger-trips.js. This adds which way it
// faces, how its arm is held, and what of it is solid.
import {actors} from './driver.js';
import {createDigger} from './digger.js';
import {excavator,tracks} from './solids.js';
import {land} from './land.js';
const {atan2,sin,cos,abs,min,max}=Math,KEY='work/rover',ok=Number.isFinite;
// The arm folded up for the road, against the trunk, and with the tree over.
export const TUCK={radius:2.7,height:2.6,curl:.31},HIT={radius:3.75,height:2.2,curl:.31},OVER={radius:6.1,height:1.1,curl:.31};
// As digger-trips.js holds it when it crawls.
const ROAD={radius:4.2,height:1.5,curl:.55};
export const between=(a,b,u)=>({radius:a.radius+(b.radius-a.radius)*u,height:a.height+(b.height-a.height)*u,curl:a.curl+(b.curl-a.curl)*u});
const mould=createDigger(0,0);let held='',shape=null;
// What it takes up at a pose, as vehicle() gives it for the others.
export function roverAt(p,arm=TUCK){
 const k=p.yaw+','+arm.radius+','+arm.height+','+arm.curl;
 if(k!==held){held=k;mould.pose({...arm,yaw:p.yaw,kg:0});shape=excavator(mould.parts,{x:0,z:0});shape[0]={...tracks,yaw:p.yaw}}
 return shape.map(s=>({...s,x:s.x+p.x,z:s.z+p.z}));
}
export function createRover(digger,world,change,called){
 const rig=createDigger(0,0),near=rig.parts.map(()=>({})),crawlers=rig.parts.find(p=>p.type==='digTracks');
 let at=null,arm={...TUCK};const site={x:0,z:0,hidden:new Set(),open:true,parts:near};actors.rover=null;
 const rover={kind:'arm',site,get at(){return at},get arm(){return arm},set,clear,load,save,reach,ready,moved:place,
  seconds:digger.seconds,minutes:digger.minutes,able:true,shape:p=>roverAt(p,arm)};
 return rover;
 function show(){
  if(!at)return;rig.pose({...arm,yaw:at.yaw,kg:0});crawlers.yaw=at.yaw;const on=land(at.x,at.z)+change(at.x,at.z);
  rig.parts.forEach((p,k)=>Object.assign(near[k],p,{x:p.x+at.x,z:p.z+at.z,on}));site.x=at.x;site.z=at.z;
 }
 // Here it is. Whatever dig it stood at, it has left.
 function set(p){if(!p)return;if(!at)called();at={x:p.x,z:p.z,yaw:p.yaw??0};Object.assign(arm,TUCK);actors.rover=rover;place();save()}
 function place(){digger.at&&at&&(digger.at.x=at.x,digger.at.z=at.z);show()}
 function clear(){if(!at)return;at=actors.rover=null;const w=world();if(!w.failed&&w.get(KEY))w.remove(KEY)}
 function save(){const w=world();if(!at||w.failed)return;digger.set(at);w.set(KEY,{...at})}
 async function load(){await world().load([KEY]);const r=world().get(KEY);if(r&&digger.at&&[r.x,r.z,r.yaw].every(ok)){at={x:r.x,z:r.z,yaw:r.yaw};actors.rover=rover;show()}return at}
 function reach(next){Object.assign(arm,next);show()}
 // Turns to where it is going and lowers its arm for the road. True once done.
 function ready(yaw,dt){
  const t=atan2(sin(yaw-at.yaw),cos(yaw-at.yaw)),step=max(-.6*dt,min(.6*dt,t));let done=abs(t)<.02;if(!done)at.yaw+=step;
  for(const [k,v] of [['radius',1.2],['height',1],['curl',.3]]){const d=ROAD[k]-arm[k];arm[k]+=max(-v*dt,min(v*dt,d));if(abs(d)>.02)done=false}
  show();return done;
 }
}
