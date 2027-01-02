// Once grip is lost the car leaves the planned route. Integrate the wreck
// at a fixed rate so a slow frame cannot skip a landing or a narrow obstacle.
const tick=1/120,pi=Math.PI;
export function wreckMotion(pose,{speed,heading,launch,clear=()=>true,turns=()=>true}){
 const side=Math.sign(pose.skid)||1;
 const kind=launch?'Rollover':speed>=11?'Spinout':'Fender bender';
 const spin=kind==='Spinout';
 const motion={kind,speed,advance};
 let vx=Math.sin(heading)*speed*(launch?.64:.84),vz=Math.cos(heading)*speed*(launch?.64:.84);
 let vy=launch?Math.min(10,speed*.36):0;
 let yawRate=side*(launch?1.28:spin?Math.min(6,speed*.29):1.8);
 let rollRate=launch?side*4.15:0,pitchRate=launch?-1.1:0;
 let time=0,acc=0,hits=0,settled=0,rest=0,done=false;
 Object.assign(pose,{crashed:!launch,impact:0,airborne:launch,lift:0,pitch:0,roll:0,pivot:.74});
 function impact(force){
  pose.impact=Math.max(pose.impact,Math.min(1,force));
  pose.crashed=true;
 }
 function simulate(){
  time+=tick;
  const v=Math.hypot(vx,vz),air=pose.airborne;
  const drag=air?.24:pose.offroad?8.6:6.8;
  const f=v?Math.max(0,1-drag*tick/v):0;
  vx*=f;vz*=f;
  const x=pose.x+vx*tick,z=pose.z+vz*tick;
  if(clear(x,z)){
   pose.x=x;pose.z=z;
  }else{
   // Deflect away from the blocked axis and dissipate most of the energy.
   const freeX=clear(x,pose.z),freeZ=clear(pose.x,z);
   vx*=freeX&&!freeZ?.53:-.24;vz*=freeZ&&!freeX?.53:-.24;
   yawRate*=-.65;impact(v/16);
  }
  // Nor does its tail swing round into somebody.
  const yaw=pose.yaw+yawRate*tick;if(turns(yaw))pose.yaw=yaw;else yawRate*=-.3;
  yawRate*=Math.exp(-(air?.25:spin?.86:2)*tick);
  if(air){
   pose.lift+=vy*tick-4.905*tick*tick;
   vy-=9.81*tick;
   pitchRate+=1.27*tick;pose.pitch+=pitchRate*tick;
   pose.roll+=rollRate*tick;
   // Keep body corners above the road as the car rotates about its centre.
   const floor=clearance();
   if(vy<0&&pose.lift<=floor){
    pose.lift=floor;impact(-vy/8);
    vy*=-.39;vx*=.59;vz*=.59;
    pitchRate*=-.48;rollRate*=.53;yawRate+=side*.74;
    if(++hits===2||vy<1.2){
     pose.airborne=false;
     rest=side*(Math.floor(Math.abs(pose.roll)/pi)*pi+pi/2);
    }
   }
  }else{
   if(!launch&&!settled)impact(spin?.84:.48);
   settled+=tick;
   if(launch){
    // Damp the last rock onto the side that caught the ground.
    rollRate+=((rest-pose.roll)*110-15*rollRate)*tick;
    pose.roll+=rollRate*tick;
    pose.pitch*=Math.exp(-9*tick);
    pose.lift=clearance();
   }else{
    pose.roll=side*(spin?.17:.09)*Math.sin(time*11)*Math.exp(-time*2.6);
    pose.pitch=.095*Math.sin(time*13)*Math.exp(-time*3.1);
    pose.lift=clearance();
   }
   if(v<.2&&settled>(launch?.78:spin?1.15:.62)){
    pose.pitch=0;pose.roll=rest;pose.lift=clearance();
    pose.skid=motion.speed=0;done=true;
    return;
   }
  }
  motion.speed=Math.hypot(vx,vz);
  pose.skid=air?0:side*Math.min(1,v/6);
 }
 function clearance(){
  const c=Math.cos(pose.roll),bottom=c>=0?.74:.95;
  return Math.max(0,Math.cos(pose.pitch)*(bottom*Math.abs(c)+.962*Math.abs(Math.sin(pose.roll)))+
   1.95*Math.abs(Math.sin(pose.pitch))-.74);
 }
 function advance(dt){
  pose.impact=0;
  acc+=dt;
  while(!done&&acc>=tick-1e-10){simulate();acc-=tick}
  return done;
 }
 return motion;
}
