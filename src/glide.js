import {BLADE} from './blade.js';
import {vehicleSpeeds} from './vehicle-speeds.js';

// The bulldozer without the 3D engine, for work nobody is watching. It goes
// at the same speeds and its blade moves the same soil, so a job gets done
// the same way. It can't tip or slide, so the operator keeps it off ground
// where that could happen.
const MASS=13500,top=vehicleSpeeds.bulldozer/3.6,STEP=1/30;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export function createGlide({start,height,loose,blade,free=null}){
 const firm=(x,z)=>height(x,z)-Math.min(.06,loose(x,z));
 const pose={x:start.x,z:start.z,yaw:start.yaw,pitch:0,roll:0,lift:0,pivot:.74,speed:0,slip:0,load:0,tilt:0,
  stuck:false,blocked:false,heavy:false,tipped:false};
 let goal=null,reverse=false,acc=0,best=Infinity,idle=0,resting=false,held=0,throttle=0,spin=0;
 function order(p,back=false,forward=false){
  goal=p;best=Infinity;idle=held=0;pose.stuck=pose.heavy=pose.blocked=false;reverse=back;resting=false;
  if(p&&!forward&&Math.cos(Math.atan2(p.x-pose.x,p.z-pose.z)-pose.yaw)<-.75)reverse=true;
 }
 // Rest on the ground under the two ends of both tracks.
 function seat(ease){
  const s=Math.sin(pose.yaw),c=Math.cos(pose.yaw),at=(l,f)=>firm(pose.x+l*c+f*s,pose.z-l*s+f*c);
  const a=(at(-1.06,1.75)+at(1.06,1.75))/2,b=(at(-1.06,-1.75)+at(1.06,-1.75))/2,m=(at(-1.06,0)+at(1.06,0))/2;
  const l=(at(-1.06,1.2)+at(-1.06,-1.2))/2,r=(at(1.06,1.2)+at(1.06,-1.2))/2;
  const pitch=-Math.atan2(a-b,3.5),roll=Math.atan2(r-l,2.12),lift=Math.max((a+b)/2,(a+b+m)/3);
  pose.pitch+=(pitch-pose.pitch)*ease;pose.roll+=(roll-pose.roll)*ease;pose.lift+=(lift-pose.lift)*ease;
  pose.tilt=Math.hypot(pose.pitch,pose.roll);
 }
 function step(){
  const v=pose.speed,was={x:pose.x,z:pose.z,yaw:pose.yaw};
  let target=0,turn=0,cap=top;
  if(goal){
   const dx=goal.x-pose.x,dz=goal.z-pose.z,far=Math.hypot(dx,dz);
   const err=wrap(Math.atan2(dx,dz)-pose.yaw+(reverse?Math.PI:0));
   cap=(reverse?1.85:top)*(1-Math.min(.55,1.5*Math.max(0,pose.tilt-.06)));
   target=(reverse?-1:1)*Math.min(cap,Math.sqrt(4.8*far))*clamp(1-Math.abs(err)*1.2,0,1);
   turn=clamp(err*3,-1.03,1.03);
   if(far<best-.12){best=far;idle=0}else idle+=STEP;
   const near=blade.load>200&&far<2.5&&idle>.8;
   if(far<.18||near||idle>3.8){pose.stuck=far>=.18&&!near;goal=null;target=turn=0}
  }
  const b=blade.step(pose,reverse,STEP,!goal);
  pose.heavy=pose.stuck&&blade.load>1500;
  // The engine takes a moment to pick up, and a climb or a full blade slows it
  // down, just as in 3D. Otherwise the time the player is told comes out short.
  throttle=clamp(Math.abs(target)>.05?throttle+STEP*1.35:0,0,1);
  if(target*v<0||Math.abs(target)<Math.abs(v)||!goal)pose.speed+=clamp(target-v,-3.9*STEP,3.9*STEP);
  else{
   const way=target<0?-1:1,uphill=-Math.sin(pose.pitch)*9.81*way,work=way>0?b.drag/MASS:0;
   pose.speed+=way*Math.max(way*(target-v)/cap*3.35*throttle-.55*Math.max(0,uphill)-.4*work,-Math.abs(v)/STEP)*STEP;
  }
  if(!goal&&Math.abs(pose.speed)<.02)pose.speed=0;
  spin+=clamp((turn-spin)*14,-3.2,3.2)*STEP;pose.yaw=wrap(pose.yaw+spin*STEP);
  pose.x+=Math.sin(pose.yaw)*pose.speed*STEP;pose.z+=Math.cos(pose.yaw)*pose.speed*STEP;
  // It stops against anything solid, just as it does in 3D.
  if(free&&!free(was,pose)){Object.assign(pose,was);pose.speed=0;held+=STEP;if(held>1.2&&goal){goal=null;pose.stuck=pose.blocked=true}}else held=0;
  pose.load=goal&&!reverse?clamp(b.drag/45000,0,1):0;
  seat(.2);resting=!goal&&!pose.speed;
 }
 seat(1);
 return {pose,order,get goal(){return goal},get reverse(){return reverse},get moving(){return !resting},
  advance(dt){acc+=dt;while(acc+1e-10>=STEP){acc-=STEP;if(!resting)step();else blade.hold(pose,false,STEP)}},
  save(){return {x:pose.x,y:pose.lift+.76,z:pose.z,q:{x:0,y:Math.sin(pose.yaw/2),z:0,w:Math.cos(pose.yaw/2)}}},
  free(){}};
}
