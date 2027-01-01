// One small interface over both candidates, so the scene, the machine and the
// crowd run the same code and only the engine differs.
// Units are metres, kilograms and seconds. Y is up.
// Groups: 1 is the ground and loose things, 2 is machines. Rays see only group 1,
// so a track never rests on its own hull.

const FLOOR=-4,SPAN=12;   // Bounce stores heights as 0..1 of a fixed span.

export async function loadRapier(){
 const R=await import('./vendor/rapier.js');
 await R.init();
 return {name:'Rapier',version:R.version(),create:()=>rapierWorld(R)};
}
export async function loadBounce(){
 const B=await import('./vendor/bounce.js');
 return {name:'Bounce',version:'1.10.0',create:slope=>bounceWorld(B,slope)};
}

function rapierWorld(R){
 const world=new R.World({x:0,y:-9.81,z:0});
 world.timestep=1/60;
 const groups=machine=>machine?0x0002ffff:0x0001ffff;
 const ray=new R.Ray({x:0,y:0,z:0},{x:0,y:-1,z:0});
 const a={x:0,y:0,z:0},b={x:0,y:0,z:0};
 return {
  // n is the number of squares along one side. heights holds (n+1)² metres, row by row along z.
  ground(x,z,size,n,heights){
   const m=n+1,h=new Float32Array(m*m);
   for(let j=0;j<m;j++)for(let i=0;i<m;i++)h[i*m+j]=heights[j*m+i];
   const c=world.createCollider(R.ColliderDesc.heightfield(n,n,h,{x:size,y:1,z:size},
    R.HeightFieldFlags.FIX_INTERNAL_EDGES)
    .setTranslation(x,0,z).setFriction(.7).setRestitution(0).setCollisionGroups(groups(false)));
   return c;
  },
  removeGround(c){world.removeCollider(c,true)},
  // parts: [{half:[x,y,z],at:[x,y,z]}] or one capsule {radius,height}
  body({parts,capsule,at,yaw=0,mass,friction=.5,machine=false,upright=false}){
   let d=R.RigidBodyDesc.dynamic().setTranslation(...at)
    .setRotation({x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)}).setLinearDamping(.05).setAngularDamping(.05);
   if(upright)d=d.lockRotations();
   if(machine)d=d.setCanSleep(false);
   const body=world.createRigidBody(d);
   const volume=capsule?0:parts.reduce((v,p)=>v+8*p.half[0]*p.half[1]*p.half[2],0);
   const add=(s,share)=>world.createCollider(s.setMass(mass*share).setFriction(friction).setRestitution(0).setCollisionGroups(groups(machine)),body);
   if(capsule)add(R.ColliderDesc.capsule(capsule.height/2,capsule.radius),1);
   else for(const p of parts)add(R.ColliderDesc.cuboid(...p.half).setTranslation(...p.at),8*p.half[0]*p.half[1]*p.half[2]/volume);
   return body;
  },
  remove(body){world.removeRigidBody(body)},
  step(){world.step()},
  read(body,o){
   const p=body.translation(),q=body.rotation();
   o.x=p.x;o.y=p.y;o.z=p.z;o.qx=q.x;o.qy=q.y;o.qz=q.z;o.qw=q.w;
  },
  motion(body,o){
   const v=body.linvel(),w=body.angvel(),c=body.worldCom();
   o.vx=v.x;o.vy=v.y;o.vz=v.z;o.wx=w.x;o.wy=w.y;o.wz=w.z;o.cx=c.x;o.cy=c.y;o.cz=c.z;
  },
  push(body,jx,jy,jz,x,y,z){a.x=jx;a.y=jy;a.z=jz;b.x=x;b.y=y;b.z=z;body.applyImpulseAtPoint(a,b,true)},
  // Steers a walker without touching its fall speed.
  walk(body,vx,vz){const v=body.linvel();a.x=vx;a.y=v.y;a.z=vz;body.setLinvel(a,true)},
  cast(x,y,z,dx,dy,dz,length,hit){
   Object.assign(ray.origin,{x,y,z});Object.assign(ray.dir,{x:dx,y:dy,z:dz});
   const r=world.castRayAndGetNormal(ray,length,false,undefined,0xffff0001);
   if(!r)return false;
   hit.t=r.timeOfImpact;hit.nx=r.normal.x;hit.ny=r.normal.y;hit.nz=r.normal.z;
   const other=r.collider.parent();
   hit.body=other&&other.isDynamic()?other:null;
   return true;
  },
  free(){world.free()}
 };
}

function bounceWorld(B,slope){
 const world=new B.World({gravity:[0,-9.81,0],timeStepSizeSeconds:1/60,friction:.5,restitution:0});
 const ray=B.Ray.create({origin:[0,0,0],direction:[0,-1,0],length:1});
 const a=new B.Vec3(),b=new B.Vec3(),capsules=new Map();
 const still=new Set();
 return {
  // Despite its documentation, Bounce reads the heights column by column.
  ground(x,z,size,n,heights){
   const m=n+1,norm=new Float32Array(m*m);
   for(let j=0;j<m;j++)for(let i=0;i<m;i++)norm[i*m+j]=Math.min(1,Math.max(0,(heights[j*m+i]-FLOOR)/SPAN));
   const shape=world.createHeightMap({width:n+1,depth:n+1},{x:size,y:SPAN,z:size},norm);
   return world.createStaticBody({shape,position:[x,FLOOR,z],friction:.7,restitution:0,belongsToGroups:1});
  },
  removeGround(g){world.destroyShape(g.shape)},
  body({parts,capsule,at,yaw=0,mass,friction=.5,machine=false,upright=false}){
   let shape;
   if(capsule){
    const key=capsule.radius+':'+capsule.height;
    shape=capsules.get(key);
    if(!shape)capsules.set(key,shape=world.createCapsule(capsule));
   }else if(parts.length===1&&!parts[0].at.some(Boolean)){
    const [x,y,z]=parts[0].half;shape=world.createBox({width:2*x,height:2*y,depth:2*z});
   }else shape=world.createCompoundShape(parts.map(p=>({
    shape:world.createBox({width:2*p.half[0],height:2*p.half[1],depth:2*p.half[2]}),transform:{position:p.at}})));
   const body=world.createDynamicBody({shape,position:at,orientation:[0,Math.sin(yaw/2),0,Math.cos(yaw/2)],mass,friction,
    restitution:0,belongsToGroups:machine?2:1,isSleepingEnabled:!machine});
   if(upright)still.add(body);
   return body;
  },
  remove(body){still.delete(body);world.destroyBody(body)},
  step(){
   // Bounce has no way to stop a body turning, so walkers are stood back up before each step.
   for(const s of still)if(!s.isSleeping){s.orientation.set([0,0,0,1]);s.angularVelocity.set([0,0,0])}
   world.takeOneStep(1/60);
  },
  read(body,o){
   const p=body.position,q=body.orientation;
   o.x=p.x;o.y=p.y;o.z=p.z;o.qx=q.x;o.qy=q.y;o.qz=q.z;o.qw=q.w;
  },
  motion(body,o){
   const v=body.linearVelocity,w=body.angularVelocity,c=body.computedCenterOfMassPosition;
   o.vx=v.x;o.vy=v.y;o.vz=v.z;o.wx=w.x;o.wy=w.y;o.wz=w.z;o.cx=c.x;o.cy=c.y;o.cz=c.z;
  },
  push(body,jx,jy,jz,x,y,z){a.x=jx;a.y=jy;a.z=jz;b.x=x;b.y=y;b.z=z;if(body.isSleeping)body.wakeUp();body.applyImpulse(a,b,false)},
  walk(body,vx,vz){if(body.isSleeping)body.wakeUp();body.linearVelocity.x=vx;body.linearVelocity.z=vz},
  cast(x,y,z,dx,dy,dz,length,hit){
   ray.origin.x=x;ray.origin.y=y;ray.origin.z=z;ray.direction.x=dx;ray.direction.y=dy;ray.direction.z=dz;ray.length=length;
   ray.computeCenterAndHalfExtents();
   let found=false;
   // Bounce 1.10's closest-hit mode forgets earlier bodies, and it returns no
   // slope for height maps. Collect every hit and take the slope from our own grid.
   world.castRay(r=>{
    const t=r.fraction*length;
    if(found&&t>=hit.t)return;
    found=true;hit.t=t;hit.nx=r.normal.x;hit.ny=r.normal.y;hit.nz=r.normal.z;
    hit.body=r.body&&r.body.type===B.BodyType.dynamic?r.body:null;
   },ray,false,2,1,true);
   if(found&&!hit.nx&&!hit.ny&&!hit.nz)slope(x+dx*hit.t,z+dz*hit.t,hit);
   return found;
  },
  free(){}
 };
}
