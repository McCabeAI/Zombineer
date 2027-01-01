// Local XZ contacts use the same Planck world as the blade and the wrecks.
// Only the trial has these bodies. Never write back into a scenery chunk.
import {Circle,MotorJoint,Vec2} from 'planck';

export const naturalBody=2;
const gravity=9.81;

export function portScenery(world,ground,origin,items){
 const poses=new Map();
 const objects=items.map(p=>{
  const rock=p.type==='rock',oak=p.type==='tree',s=p.scale;
  if(!(s>0&&Number.isFinite(p.yaw)))throw Error('Invalid port scenery pose for '+p.type);
  const rest=rock?0:oak?1.26:1.34;
  const base=new Vec2(p.x-origin.x,p.z-origin.z);
  const body=world.createDynamicBody({position:base,angle:-p.yaw,userData:p,fixedRotation:!rock});
  const pose={x:p.x,z:p.z,yaw:p.yaw,pivot:0,pitch:0,roll:0,lift:0,scale:s};
  poses.set(p,pose);
  // Volume determines weight. A rock starts bedded in soil. Tree roots
  // resist a sideways load according to the trunk's cross section.
  const mass=(rock?2350:oak?1150:820)*s**3;
  const force=rock?mass*gravity*.88:(oak?24800:17900)*s*s;
  const contact={filterCategoryBits:naturalBody,friction:rock?.63:.54};
  body.createFixture(new Circle((rock?.77:oak?.37:.29)*s),contact);
  if(rock){
   // The low shoulder lets a glancing push spin the rock off the blade.
   body.createFixture(new Circle(new Vec2(-.51*s,.29*s),.43*s),contact);
  }
  body.setMassData({mass,center:new Vec2(),I:mass*.31*s*s});
  const joint=world.createJoint(new MotorJoint({correctionFactor:rock?0:.13,
   collideConnected:true,maxForce:force,maxTorque:force*.26*s},ground,body));
  body.setAwake(false);
  return {body,pose,base,joint,contact,mass,rock,oak,s,rest,laid:0};
 });

 function release(o,angle){
  const {body,pose,joint,mass,rock,s}=o;
  pose.loose=true;
  joint.setCorrectionFactor(0);
  const drag=mass*gravity*(rock?.48:.59);
  joint.setMaxForce(drag);
  joint.setMaxTorque(drag*s*(rock?.16:1.25));
  if(rock)return;
  body.setAngle(-angle);
  body.setFixedRotation(false);
  body.setMassData({mass,center:new Vec2(),I:mass*2*s*s});
  o.omega=.42+Math.min(.62,body.getLinearVelocity().length()*.21);
 }

 function fall(o,dt){
  const {body,pose,s,oak,mass,contact,rest}=o;
  const height=(oak?5.8:7.1)*s;
  if(pose.pitch>=rest)return;
  // Gravity accelerates the crown around the torn base. The hard part
  // of the trunk reaches the ground progressively. Leaves can compress.
  o.omega+=1.5*gravity/height*Math.sin(pose.pitch)*dt;
  pose.pitch=Math.min(rest,pose.pitch+o.omega*dt);
  pose.lift=.34*s*Math.sin(pose.pitch);
  if(pose.pitch===rest)pose.fallen=true;
  const reach=height*.67*Math.sin(pose.pitch)*pose.pitch/rest;
  const step=.45*s;
  while((o.laid+1)*step<=reach){
   const length=++o.laid*step;
   body.createFixture(new Circle(new Vec2(0,length),.27*s),contact);
   // Move the centre of mass along the trunk as its footprint grows.
   body.setMassData({mass,center:new Vec2(0,length*.5),I:mass*(.4*s*s+length*length/3)});
  }
 }

 function update(dt){
  let moving=false;
  for(const o of objects){
   const {body,pose,base,s,rock}=o;
   if(!body.isAwake()&&!(pose.loose&&pose.pitch<o.rest))continue;
   const pos=body.getPosition();
   pose.x=origin.x+pos.x;pose.z=origin.z+pos.y;
   if(!pose.loose){
    const x=pos.x-base.x,z=pos.y-base.y,d=Math.hypot(x,z);
    if(!rock){
     if(d>.0001)pose.yaw=Math.atan2(x,z);
     pose.twist=body.getUserData().yaw-pose.yaw;
     pose.pitch=Math.min(.22,d/s);
    }
    if(d>=(rock?.09:.22)*s)release(o,pose.yaw);
   }
   if(rock||pose.loose)pose.yaw=-body.getAngle();
   if(!rock&&pose.loose)fall(o,dt);
   if(body.getLinearVelocity().length()>.025||Math.abs(body.getAngularVelocity())>.02||
      pose.loose&&pose.pitch<o.rest)moving=true;
  }
  return moving;
 }
 return {poses,update};
}
