// The port bulldozer on real ground. On the flat it drives exactly as
// dozer.js does, with the same pull, turning and stopping rules. 3D adds only
// what a flat engine can't: slopes, grip, tipping and getting stuck.
// The hulls match the solid sizes in solids.js.
import {createPhysics,STEP} from './physics.js';
import {vehicleSpeeds} from './vehicle-speeds.js';

const mass=13500,gravity=9.81,top=vehicleSpeeds.bulldozer/3.6,turning=mass*3.3;
const CLAW=.75; // grip of a track on an edge its shoes don't rest on
const ORIGIN=.74; // the models turn about this height
const sides=[-1,1];
// Both ends of a track curve up, which is what lets it mount a slope.
const row=[[-2.2,.24],[-1.75,0],[-1.05,0],[-.35,0],[.35,0],[1.05,0],[1.75,0],[2.2,.24]];
const layout=sides.flatMap(s=>row.map(([z,y])=>({side:s,x:1.06*s,y:y-ORIGIN-.06,z,N:0})));
const share=mass/layout.length,spring=share*gravity/.05,damp=2*.6*Math.sqrt(spring*share);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// A shoe on a firm lip stays level until it is over the edge.
const gentler=(a,b)=>a*b<=0?0:Math.abs(a)<Math.abs(b)?a:b;
const turn=(q,x,y,z)=>{
 const a=2*(q.y*z-q.z*y),b=2*(q.z*x-q.x*z),c=2*(q.x*y-q.y*x);
 return [x+q.w*a+q.y*c-q.z*b,y+q.w*b+q.z*a-q.x*c,z+q.w*c+q.x*b-q.y*a];
};
const prism=(xs,profile)=>xs.flatMap(x=>profile.map(([z,y])=>[x,y-ORIGIN,z]));

// height(x,z) is the live ground, loose(x,z) the depth of spoil on it.
export function createCrawler({start,height,loose,size,cell,blocks=[],reach=40,blade=null,visitors=null,riders=null}){
 // Loose spoil gives way under the belly, packed earth does not.
 const firm=(x,z)=>height(x,z)-Math.min(.6,loose(x,z));
 const feelers=layout.map(f=>({...f}));
 const physics=createPhysics(),half=(size-1)*cell/2;
 physics.apron(half,reach);physics.setGround(size,cell,firm);
 for(const b of blocks)physics.box(b.x,b.z,b.w,b.h,b.d,b.yaw);
 let about=visitors?.()??[];physics.visit(about);
 const q=start.q??{x:0,y:Math.sin(start.yaw/2),z:0,w:Math.cos(start.yaw/2)};
 const body=physics.body({x:start.x,y:start.y??height(start.x,start.z)+ORIGIN+.02,z:start.z,q,mass,
  centre:{x:0,y:.18,z:0},inertia:{x:mass*3.4,y:mass*3.3,z:mass*1.45},
  hulls:[{points:prism([-1.45,1.45],[[-2.42,.8],[-1.9,.33],[1.9,.33],[2.42,.8],[2.42,1.15],[-2.42,1.15]]),slick:true},
   {points:prism([-1.05,1.05],[[-2.2,1],[1.6,1],[1.6,2.2],[-.2,2.9],[-2.2,2.9]])},
   {points:prism([-1.78,1.78],[[2.05,.1],[2.74,.1],[2.05,1.3],[2.74,1.3]]),above:true}]});
 // Other things with weight, such as wrecks, share this world.
 riders?.join(physics,body);
 const pose={x:start.x,z:start.z,yaw:0,pitch:0,roll:0,lift:0,pivot:ORIGIN,speed:0,slip:0,load:0,tilt:0,stuck:false,blocked:false,heavy:false,tipped:false};
 let stale=0;
 let goal=null,reverse=false,acc=0,best=Infinity,idle=0,still=0,throttle=0,quiet=0,asleep=false;

 function order(point,back=false,forward=false){
  goal=point;best=Infinity;idle=still=quiet=0;asleep=false;pose.stuck=pose.blocked=pose.heavy=false;reverse=back;
  if(!point)return;
  body.wakeUp();
  const a=Math.atan2(point.x-pose.x,point.z-pose.z)-pose.yaw;
  if(!forward&&Math.cos(a)<-.75)reverse=true;
 }
 // Back straight out the way the machine points, whatever the slope.
 // If backing is what got it stuck, the way out is forward.
 // `ok` says how far it may go. False when there is no room at all.
 function backup(ok=()=>true){
  const out=pose.stuck&&reverse,at=k=>({x:pose.x-k*Math.sin(pose.yaw),z:pose.z-k*Math.cos(pose.yaw)});
  let d=5;while(d>=.75&&!ok(at(out?-d:d)))d-=.25;
  if(d<.75)return false;
  const k=out?-d:d;
  order({x:pose.x-k*Math.sin(pose.yaw),z:pose.z-k*Math.cos(pose.yaw)},!out,out);
  return true;
 }

 // Is the leading edge up against something solid, rather than the ground?
 function against(){
  const s=Math.sin(pose.yaw),c=Math.cos(pose.yaw),z=reverse?-2.42:2.74;
  return [...blocks,...about.map(s=>({x:s.x,z:s.z,yaw:s.yaw??0,w:2*(s.r??s.w),d:2*(s.r??s.d)}))].some(b=>[-1.7,0,1.7].some(x=>{
   const dx=pose.x+x*c+z*s-b.x,dz=pose.z-x*s+z*c-b.z,bs=Math.sin(b.yaw),bc=Math.cos(b.yaw);
   return Math.abs(dx*bc-dz*bs)<b.w/2+.6&&Math.abs(dx*bs+dz*bc)<b.d/2+.6;
  }));
 }

 // What the driver asks for: forward pull and a rate of turn.
 function drive(v,spin){
  if(!goal||pose.tipped){throttle=0;return {pull:clamp(-v*60,-3.9,3.9),turn:0,braking:true}}
  const dx=goal.x-pose.x,dz=goal.z-pose.z,far=Math.hypot(dx,dz);
  const a=Math.atan2(dx,dz)-pose.yaw+(reverse?Math.PI:0),err=Math.atan2(Math.sin(a),Math.cos(a));
  // The driver eases off on a slope, so the nose comes down gently.
  const cap=(reverse?1.85:top)*(1-Math.min(.55,1.5*Math.max(0,pose.tilt-.06)));
  const target=(reverse?-1:1)*Math.min(cap,Math.sqrt(4.8*far))*clamp(1-Math.abs(err)*1.2,0,1);
  throttle=clamp(Math.abs(target)>.05?throttle+STEP*1.35:0,0,1);
  const braking=target*v<0||Math.abs(target)<Math.abs(v);
  const pull=braking?clamp((target-v)*15,-3.9,3.9):(target-v)/cap*3.35*throttle;
  still=Math.abs(v)<.13&&Math.abs(spin)<.07?still+STEP:0;
  if(far<best-.12){best=far;idle=0}else idle+=STEP;
  // With a load on, close is good enough. Don't grind round for the last yard.
  const near=blade?.load>200&&far<2.5&&idle>.8;
  if(far<.18||near||still>.85||idle>3.8){
   if(far>=.18&&!near){pose.stuck=true;pose.blocked=pose.tilt<.2&&against();pose.heavy=blade?.load>1500}
   goal=null;
  }
  return {pull,turn:clamp(err*3,-1.03,1.03),braking};
 }

 function step(){
  const t=body.translation(),r=body.rotation(),v=body.linvel(),w=body.angvel(),c=body.worldCom();
  const ahead=turn(r,0,0,1),up=turn(r,0,1,0),right=turn(r,1,0,0),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  body.resetForces(false);body.resetTorques(false);
  // The ground holds each shoe up along its own slope.
  let weight=0,mx=0,my=0,mz=0,grip=0;
  for(const f of feelers){
   f.N=0;
   const [ox,oy,oz]=turn(r,f.x,f.y,f.z),x=t.x+ox,y=t.y+oy,z=t.z+oz;
   const h=height(x,z),depth=h-y;
   // Higher than a track can mount is a wall. The hull deals with that.
   if(depth<=0||depth>.62||up[1]<.25)continue;
   const e=.3,nx0=-gentler(h-height(x-e,z),height(x+e,z)-h)/e,nz0=-gentler(h-height(x,z-e),height(x,z+e)-h)/e;
   const k=1/Math.hypot(nx0,1,nz0),nx=nx0*k,ny=k,nz=nz0*k,px=x-c.x,py=y-c.y,pz=z-c.z;
   const sink=(v.x+w.y*pz-w.z*py)*nx+(v.y+w.z*px-w.x*pz)*ny+(v.z+w.x*py-w.y*px)*nz;
   const N=clamp(spring*Math.min(depth*ny,.2)-damp*sink,0,share*gravity*6);
   if(!N)continue;
   Object.assign(f,{N,px:x,py:y,pz:z});
   weight+=N;mx+=N*nx;my+=N*ny;mz+=N*nz;grip+=(loose(x,z)>.05?.8:.92)*N;
   body.addForceAtPoint({x:nx*N,y:ny*N,z:nz*N},{x,y,z},false);
  }
  const along=v.x*ahead[0]+v.y*ahead[1]+v.z*ahead[2],slide=v.x*right[0]+v.y*right[1]+v.z*right[2];
  const spin=w.x*up[0]+w.y*up[1]+w.z*up[2],want=drive(along,spin);
  let drag=0;
  if(blade){
   const b=blade.step(pose,reverse,STEP,!goal);
   if(b.moved)stale||=STEP;
   drag=along>0?b.drag*Math.min(1,along/.12):0;
  }
  if(riders?.before(STEP))stale||=STEP;
  // The hull's copy of the ground can lag a little. The tracks' can't.
  if(stale&&(stale+=STEP)>.15){stale=0;physics.setGround(size,cell,firm)}
  // Thirty thousand pounds rocks over slowly. Soak up nodding and rolling,
  // but leave turning alone.
  const ease=-turning*4,nod=(w.x-spin*up[0])*ease,lean=(w.y-spin*up[1])*ease,sway=(w.z-spin*up[2])*ease;
  body.addTorque({x:nod,y:lean,z:sway},false);
  let slip=0;
  // Astride an edge, the belly carries weight that the shoes can't feel. The
  // tracks still run along that edge and claw at it, or the machine would hang
  // there for good. Falling free, nothing is carried and nothing grips.
  const belly=Math.abs(v.y)<.5&&pose.tilt<.9&&physics.touching(body)?clamp(mass*gravity-weight,0,mass*gravity):0;
  if(weight||belly){
   mx+=belly*up[0];my+=belly*up[1];mz+=belly*up[2];grip+=CLAW*belly;weight+=belly;
   const k=1/Math.hypot(mx,my,mz),n=[mx*k,my*k,mz*k];
   const flat=a=>{const d=dot(a,n),q=[a[0]-d*n[0],a[1]-d*n[1],a[2]-d*n[2]],l=1/(Math.hypot(...q)||1);return q.map(u=>u*l)};
   const fore=flat(ahead),across=flat(right),held=Math.min(1,weight/(mass*gravity*.6));
   let pull=want.pull,side=clamp(-slide*(goal?16:60),-4,4);
   const share=Math.min(1,4.2/(Math.hypot(pull,side)||1));pull*=share;side*=share;
   // Hold the machine's weight on a slope. The engine only makes up part of
   // a climb or a load, which is why both slow it down.
   const uphill=gravity*fore[1],work=drag/mass,driving=!want.braking&&uphill*want.pull>0;
   let hold=uphill*(driving?.45:1)+work*.6,keep=gravity*across[1];
   const need=Math.hypot(pull+hold,side+keep)*mass,got=Math.min(1,grip/(need||1));
   slip=need>grip?1:clamp(Math.abs(pull+hold)*mass/grip-.75,0,.25)*4;
   // Pull acts through the middle, so flat starts and stops stay level.
   // Weight is held at the shoes, so a steep enough bank can tip it.
   const q=(a,b,m)=>({x:(fore[0]*a+across[0]*b)*m,y:(fore[1]*a+across[1]*b)*m,z:(fore[2]*a+across[2]*b)*m});
   body.addForce(q(pull*held*got,side*held*got,mass),false);
   if(weight>belly)for(const f of feelers)if(f.N)body.addForceAtPoint(q(hold*got,keep*got,mass*f.N/weight),{x:f.px,y:f.py,z:f.pz},false);
   const twist=turning*clamp((want.turn-spin)*14,-3.2,3.2)*held;
   body.addTorque({x:up[0]*twist,y:up[1]*twist,z:up[2]*twist},false);
  }
  if(drag>1){
   const [px,py,pz]=turn(r,0,.35-ORIGIN,2.74);
   body.addForceAtPoint({x:-ahead[0]*drag,y:-ahead[1]*drag,z:-ahead[2]*drag},{x:t.x+px,y:t.y+py,z:t.z+pz},false);
  }
  physics.step();
  riders?.after(STEP);
  read();
  pose.slip+=(slip-pose.slip)*.07;
  pose.load+=((goal&&!reverse?Math.max(slip,clamp(drag/45000,0,1)):0)-pose.load)*.07;
  // Lost under the ground would be a bug. Put it back on top, never leave it.
  if(body.translation().y<height(pose.x,pose.z)-.9){
   body.setTranslation({x:pose.x,y:height(pose.x,pose.z)+ORIGIN+.1,z:pose.z},true);body.setLinvel({x:0,y:0,z:0},true);read();
  }
  const a=body.linvel(),b=body.angvel();
  quiet=!goal&&Math.hypot(a.x,a.y,a.z)<.03&&Math.hypot(b.x,b.y,b.z)<.03?quiet+STEP:0;
  if(quiet>.25){asleep=true;pose.speed=pose.load=0;body.setLinvel({x:0,y:0,z:0},false);body.setAngvel({x:0,y:0,z:0},false)}
 }
 // Yaw, then pitch, then roll, the order both renderers use.
 function read(){
  const t=body.translation(),r=body.rotation(),v=body.linvel();
  const [ax,ay,az]=turn(r,0,0,1),up=turn(r,0,1,0),right=turn(r,1,0,0);
  pose.x=t.x;pose.z=t.z;pose.lift=t.y-ORIGIN;
  pose.yaw=Math.atan2(ax,az);pose.pitch=-Math.asin(clamp(ay,-1,1));pose.roll=Math.atan2(right[1],up[1]);
  if(Math.abs(pose.pitch)<.004&&Math.abs(pose.roll)<.004)pose.pitch=pose.roll=0;
  pose.speed=v.x*ax+v.y*ay+v.z*az;
  pose.tilt=Math.acos(clamp(up[1],-1,1));pose.tipped=up[1]<.35;
  if(pose.tipped&&goal){goal=null;pose.stuck=true}
 }
 read();
 return {pose,order,backup,
  get goal(){return goal},get reverse(){return reverse},get moving(){return !asleep||!!riders?.moving},
  reshape(){physics.setGround(size,cell,firm);asleep=false;quiet=0;body.wakeUp()},
  advance(dt){if(visitors&&(!asleep||riders?.moving))physics.visit(about=visitors());acc+=dt;while(acc+1e-10>=STEP){acc-=STEP;if(!asleep||riders?.moving)step()}},
  // Enough to put the machine back exactly where it stopped.
  save(){const t=body.translation(),q=body.rotation();return {x:t.x,y:t.y,z:t.z,q:{x:q.x,y:q.y,z:q.z,w:q.w}}},
  free(){riders?.leave();physics.free()}};
}
