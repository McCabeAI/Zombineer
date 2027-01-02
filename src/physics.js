// The only file that knows which 3D engine the game uses. Metres, kilograms
// and seconds, +Y up. Nothing loads until a machine needs it.
import R from '@dimforge/rapier3d-simd-compat';
let ready;
export const loadPhysics=()=>ready??=R.init().catch(err=>{ready=null;throw err});
export const STEP=1/120;
// Bit 1 is the ground, bit 2 is everything solid standing on it.
const groups=(is,hits)=>is<<16|hits;
const GROUND=groups(1,0xffff),SOLID=groups(2,0xffff),ABOVE=groups(2,2);

export function createPhysics(){
 const world=new R.World({x:0,y:-9.81,z:0});
 world.timestep=STEP;
 let field;
 const fixed=(shape,x,y,z,yaw=0)=>world.createCollider(shape.setTranslation(x,y,z)
  .setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)}).setFriction(.45));
 // Heights run x first here and z first in the engine.
 function setGround(size,step,height){
  const n=size-1,h=new Float32Array(size*size);
  for(let i=0;i<size;i++)for(let j=0;j<size;j++)h[i*size+j]=height((i-n/2)*step,(j-n/2)*step);
  const next=R.ColliderDesc.heightfield(n,n,h,{x:n*step,y:1,z:n*step},R.HeightFieldFlags.FIX_INTERNAL_EDGES)
   .setFriction(.35).setCollisionGroups(GROUND);
  if(field)world.removeCollider(field,true);
  field=world.createCollider(next);
 }
 function box(x,z,w,h,d,yaw=0){fixed(R.ColliderDesc.cuboid(w/2,h/2,d/2).setCollisionGroups(SOLID),x,h/2,z,yaw)}
 // Solid things that come and go or move by themselves: people, a truck,
 // the excavator's arm. Call it again and they go to their new places.
 const visitors=[];
 function visit(list){
  list.forEach((s,i)=>{
   const h=(s.hi-s.lo)/2,size=[s.r??s.w,h,s.r??s.d].join(),v=visitors[i];
   if(v?.size!==size){
    if(v)world.removeCollider(v.body,true);
    const shape=s.r?R.ColliderDesc.cylinder(h,s.r):R.ColliderDesc.cuboid(s.w,h,s.d);
    visitors[i]={size,body:fixed(shape.setCollisionGroups(SOLID),s.x,s.lo+h,s.z,s.yaw??0)};return;
   }
   v.body.setTranslation({x:s.x,y:s.lo+h,z:s.z});v.body.setRotation({x:0,y:Math.sin((s.yaw??0)/2),z:0,w:Math.cos((s.yaw??0)/2)});
  });
  while(visitors.length>list.length)world.removeCollider(visitors.pop().body,true);
 }
 // Level ground all the way round a worksite of half-width r.
 function apron(r,far){
  const m=(r+far)/2,t=(far-r)/2;
  for(const [x,z,w,d] of [[m,0,t,far],[-m,0,t,far],[0,m,r,t],[0,-m,r,t]])
   fixed(R.ColliderDesc.cuboid(w,1,d).setCollisionGroups(GROUND),x,-1,z);
 }
 function body({x,y,z,q,mass,inertia,centre,hulls}){
  const b=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(x,y,z).setRotation(q)
   .setCcdEnabled(true).setAngularDamping(.12)
   .setAdditionalMassProperties(mass,centre,inertia,{x:0,y:0,z:0,w:1}));
  for(const {points,above,slick} of hulls)world.createCollider(R.ColliderDesc.convexHull(new Float32Array(points.flat()))
   .setDensity(0).setFriction(slick?0:.35).setFrictionCombineRule(slick?R.CoefficientCombineRule.Min:R.CoefficientCombineRule.Average).setCollisionGroups(above?ABOVE:SOLID),b);
  return b;
 }
 // Is the ground itself, and not a wheel or a shoe, against this body?
 const touching=b=>{
  let hit=false;
  for(let i=0;field&&!hit&&i<b.numColliders();i++)world.contactPair(b.collider(i),field,m=>{hit||=m.numContacts()>0});
  return hit;
 };
 return {setGround,box,visit,apron,body,touching,step:()=>world.step(),free:()=>world.free()};
}
