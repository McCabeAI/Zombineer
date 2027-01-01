// The port trial is a top-down slice of the 3D world. Planck XY is game XZ,
// so positive world yaw is negative planar rotation. Distances are metres.
import {World,Box,Vec2,MotorJoint} from 'planck';
import {naturalBody,portScenery} from './dozer-scenery.js';
import {vehicleSizes} from './fleet.js';
import {vehicleSpeeds} from './vehicle-speeds.js';

// Provisional operating masses in kg, keyed by body, not by wreck artwork.
const kg={bulldozer:13500,motorbike:210,sedan:1550,taxi:1650,stationWagon:1790,
 pickup:2350,deliveryVan:3120,transitBus:12800};
const dt=1/60,top=vehicleSpeeds.bulldozer/3.6;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const delta=a=>Math.atan2(Math.sin(a),Math.cos(a));

export function pushTrial({start,vehicles,obstacles=[],bounds}){
 const origin=start;
 const local=p=>new Vec2(p.x-origin.x,p.z-origin.z);
 const world=new World(),ground=world.createBody(),map=new Map();
 if(bounds){
  const {west,east,north,south}=bounds;
  const w=(east-west)/2,d=(south-north)/2;
  // Loose scenery can slide past the edge of the test. Only vehicles stop there.
  const wall={filterMaskBits:0xffff^naturalBody};
  for(const x of [west-.5,east+.5])ground.createFixture(new Box(.5,d+1,local({x,z:north+d})),wall);
  for(const z of [north-.5,south+.5])ground.createFixture(new Box(w+1,.5,local({x:west+w,z})),wall);
 }
 const scenery=portScenery(world,ground,origin,obstacles);
 const machine={type:'bulldozer',variant:0,topKph:vehicleSpeeds.bulldozer};
 function add(key,p){
  const body=world.createDynamicBody({position:local(p),angle:-p.yaw,userData:key});
  map.set(key,{x:p.x,z:p.z,yaw:p.yaw});
  return body;
 }
 const hull=add(machine,start);
 // The narrower track assembly can get past a wreck even when the
 // projecting blade catches its corner. Keep the pivot between the tracks.
 hull.createFixture(new Box(1.51,2.32,new Vec2(0,-.36)),{friction:.4});
 const blade=hull.createFixture(new Box(1.76,.39,new Vec2(0,2.35)),{friction:.53});
 hull.setMassData({mass:kg.bulldozer,center:new Vec2(),I:kg.bulldozer*3.05});
 const pose=map.get(machine);
 Object.assign(pose,{speed:0,load:0,pushing:0,tonnes:0,rocks:0,trees:0,rooted:false,stalled:false});
 const wrecks=vehicles.map(p=>{
  const mass=kg[p.body],[w,d]=vehicleSizes[p.type],body=add(p,p);
  if(!mass)throw Error('Missing test mass for '+p.body);
  body.createFixture(new Box(w/2,d/2),{density:mass/(w*d),friction:.43});
  // Zero position correction resists velocity without pulling back toward spawn.
  // A ground joint supplies both breakaway resistance and drag. Scraping
  // metal and crushed wheels resist motion more than rolling tires.
  const drag=p.pose!=='upright'?.64:p.damage==='burned'?.58:p.damage==='impact'?.45:.19;
  const force=9.81*mass*drag;
  world.createJoint(new MotorJoint({correctionFactor:0,collideConnected:true,maxForce:force,maxTorque:force*d*.146},ground,body));
  body.setAwake(false);
  return body;
 });
 function sync(b){
  const p=map.get(b.getUserData()),v=b.getPosition();
  p.x=v.x+origin.x;p.z=v.y+origin.z;p.yaw=-b.getAngle();
 }
 // Follow real contacts outward from the blade, counting each body once.
 // A vehicle slides free as soon as it loses contact. Reversing never tows.
 function payload(){
  const seen=new Set([hull]);
  let mass=0,cars=0,rocks=0,trees=0,rooted=false;
  for(const b of seen)for(let e=b.getContactList();e;e=e.next){
   const {contact:c,other}=e;
   if(!c.isTouching()||other===ground||seen.has(other))continue;
   if(b===hull&&c.getFixtureA()!==blade&&c.getFixtureB()!==blade)continue;
   seen.add(other);mass+=other.getMass();
   const key=other.getUserData(),item=scenery.poses.get(key);
   if(!item)cars++;
   else if(key.type==='rock')rocks++;
   else{trees++;if(!item.loose)rooted=true}
  }
  pose.pushing=cars;pose.rocks=rocks;pose.trees=trees;pose.rooted=rooted;
  pose.tonnes=mass/1000;
 }
 let best,idle;
 let goal=null,reverse=false,accumulator=0,stuck=0,throttle=0,braking=false;
 function order(point,back=false){
  goal=point;best=Infinity;idle=0;
  reverse=back;
  if(point){
   const heading=Math.atan2(point.x-pose.x,point.z-pose.z);
   if(Math.cos(heading-pose.yaw)<-.75)reverse=true;
  }
  pose.stalled=false;stuck=0;braking=!point;
 }
 function backup(){
  const x=pose.x-5*Math.sin(pose.yaw),z=pose.z-5*Math.cos(pose.yaw);
  order({x,z},true);
 }
 function step(){
  const dx=goal?goal.x-pose.x:0,dz=goal?goal.z-pose.z:0;
  const remaining=Math.hypot(dx,dz);
  const error=goal?delta(Math.atan2(dx,dz)-pose.yaw+(reverse?Math.PI:0)):0;
  const turn=clamp(error*3,-1.03,1.03);
  const v=hull.getLocalVector(hull.getLinearVelocity());
  // Differential steering. Pivot before driving across the old heading.
  // Drive force falls with speed and shares grip with lateral correction.
  const cap=reverse?1.85:top;
  const target=(reverse?-1:1)*Math.min(cap,Math.sqrt(4.8*remaining))*clamp(1-Math.abs(error)*1.2,0,1);
  throttle=clamp(Math.abs(target)>.05?throttle+dt*1.35:0,0,1);
  const brakingNow=target*v.y<0||Math.abs(target)<Math.abs(v.y);
  const limit=Math.abs(pose.z-start.roadZ)<3.35?4.1:3.35;
  const drive=brakingNow?clamp((target-v.y)*15,-3.9,3.9):
   (target-v.y)/cap*limit*throttle;
  const side=clamp(-v.x*16,-4,4);
  const scale=kg.bulldozer/Math.max(1,Math.hypot(side,drive)/4.2);
  hull.applyForceToCenter(hull.getWorldVector(new Vec2(side*scale,drive*scale)));
  hull.applyTorque(hull.getInertia()*clamp((-turn-hull.getAngularVelocity())*14,-3.2,3.2));
  world.step(dt,12,6);
  const settling=scenery.update(dt);
  sync(hull);
  for(const body of wrecks)sync(body);
  payload();
  pose.speed=hull.getLocalVector(hull.getLinearVelocity()).y;
  const strain=pose.tonnes&&!reverse?clamp(drive/limit,0,1):0;
  pose.load+=(strain-pose.load)*.14;
  const slow=Math.abs(pose.speed)<.13&&Math.abs(hull.getAngularVelocity())<.07;
  if(goal){
   stuck=slow?stuck+dt:0;
   // A lodged blade can rock back and forth without ever reaching zero
   // speed. Allow the initial pivot, then stop trying if distance stalls.
   if(remaining<best-.12){best=remaining;idle=0}
   else idle+=dt;
   if(remaining<.18||stuck>.85||idle>3.8){
    pose.stalled=remaining>=.18;
    goal=null;braking=true;
   }
  }
  if(!goal&&hull.getLinearVelocity().length()<.025&&Math.abs(hull.getAngularVelocity())<.02){
   hull.setAwake(false);pose.speed=0;throttle=0;
   braking=settling||wrecks.some(b=>b.getLinearVelocity().length()>.025||Math.abs(b.getAngularVelocity())>.02);
   if(!braking)for(const b of wrecks)b.setAwake(false);
  }
 }
 function exitPoint(){
  for(const side of [-1,1]){
   const {x,y}=hull.getWorldPoint(new Vec2(2.55*side,-.7));
   let clear=true;
   world.queryAABB({lowerBound:new Vec2(x-.47,y-.47),upperBound:new Vec2(x+.47,y+.47)},fixture=>{
    if(fixture.getBody()!==hull)clear=false;
    return clear;
   });
   if(clear)return {x:x+origin.x,z:y+origin.z,yaw:pose.yaw-side*Math.PI/2};
  }
 }
 return {map,scenery:scenery.poses,machine,pose,order,backup,exitPoint,
  get goal(){return goal},get reverse(){return reverse},
  get moving(){return !!goal||braking},
  advance(seconds){
   accumulator+=seconds;
   while(accumulator+1e-10>=dt){step();accumulator-=dt}
  }};
}
