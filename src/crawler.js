// A tracked machine on real ground. Each track is a row of feelers that
// press on the soil, grip it and slip. Climbing, sliding, tipping and
// sticking all come from those forces and the solid hull.
import {createPhysics,STEP} from './physics.js';

const mass=13500,gravity=9.81,power=72000,top=2.6;
const ORIGIN=.74; // the models turn about this height
const sides=[-1,1];
// Both ends of a track curve up, which is what lets it mount a slope.
const row=[[-2.2,.24],[-1.75,0],[-1.05,0],[-.35,0],[.35,0],[1.05,0],[1.75,0],[2.2,.24]];
const layout=sides.flatMap(s=>row.map(([z,y])=>({side:s,x:1.06*s,y:y-ORIGIN-.06,z,bx:0,by:0,bz:0})));
const share=mass/layout.length,spring=share*gravity/.05,damp=2*.6*Math.sqrt(spring*share);
const bristle=share*520,rub=share*26;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// A shoe on a firm lip stays level until it is over the edge.
const gentler=(a,b)=>a*b<=0?0:Math.abs(a)<Math.abs(b)?a:b;
const turn=(q,x,y,z)=>{
 const a=2*(q.y*z-q.z*y),b=2*(q.z*x-q.x*z),c=2*(q.x*y-q.y*x);
 return [x+q.w*a+q.y*c-q.z*b,y+q.w*b+q.z*a-q.x*c,z+q.w*c+q.x*b-q.y*a];
};
const prism=(xs,profile)=>xs.flatMap(x=>profile.map(([z,y])=>[x,y-ORIGIN,z]));

// height(x,z) is the live ground, loose(x,z) the depth of spoil on it.
export function createCrawler({start,height,loose,size,cell,blocks=[],reach=40,blade=null}){
 // Loose spoil gives way under the belly, packed earth does not.
 const firm=(x,z)=>height(x,z)-Math.min(.6,loose(x,z));
 const feelers=layout.map(f=>({...f}));
 const physics=createPhysics(),half=(size-1)*cell/2;
 physics.apron(half,reach);physics.setGround(size,cell,firm);
 for(const b of blocks)physics.box(b.x,b.z,b.w,b.h,b.d,b.yaw);
 const q=start.q??{x:0,y:Math.sin(start.yaw/2),z:0,w:Math.cos(start.yaw/2)};
 const body=physics.body({x:start.x,y:start.y??height(start.x,start.z)+ORIGIN+.02,z:start.z,q,mass,
  centre:{x:0,y:.18,z:-.1},inertia:{x:mass*3.4,y:mass*3.3,z:mass*1.45},
  hulls:[{points:prism([-1.45,1.45],[[-2.42,.8],[-1.9,.33],[1.9,.33],[2.42,.8],[2.42,1.15],[-2.42,1.15]])},
   {points:prism([-.95,.95],[[-1.9,1],[1.5,1],[-1.7,2.75],[.6,2.75]])},
   {points:prism([-1.78,1.78],[[2.05,.1],[2.74,.1],[2.05,1.3],[2.74,1.3]]),above:true}]});
 const pose={x:start.x,z:start.z,yaw:0,pitch:0,roll:0,lift:0,pivot:ORIGIN,speed:0,slip:0,tilt:0,stuck:false,blocked:false,heavy:false,tipped:false};
 const left={v:0},right={v:0};
 let stale=0;
 let goal=null,reverse=false,acc=0,best=Infinity,idle=0,quiet=0,asleep=false;

 function order(point,back=false){
  goal=point;best=Infinity;idle=quiet=0;asleep=false;pose.stuck=pose.blocked=pose.heavy=false;reverse=back;
  if(!point)return;
  body.wakeUp();
  const a=Math.atan2(point.x-pose.x,point.z-pose.z)-pose.yaw;
  if(Math.cos(a)<-.75)reverse=true;
 }
 // Back straight out the way the machine points, whatever the slope.
 function backup(d=5){order({x:pose.x-d*Math.sin(pose.yaw),z:pose.z-d*Math.cos(pose.yaw)},true)}

 // Is the leading edge up against something solid, rather than the ground?
 function against(){
  const s=Math.sin(pose.yaw),c=Math.cos(pose.yaw),z=reverse?-2.42:2.74;
  return blocks.some(b=>[-1.7,0,1.7].some(x=>{
   const dx=pose.x+x*c+z*s-b.x,dz=pose.z-x*s+z*c-b.z,bs=Math.sin(b.yaw),bc=Math.cos(b.yaw);
   return Math.abs(dx*bc-dz*bs)<b.w/2+.6&&Math.abs(dx*bs+dz*bc)<b.d/2+.6;
  }));
 }

 function drive(){
  let want=0,spin=0;
  if(goal&&!pose.tipped){
   const dx=goal.x-pose.x,dz=goal.z-pose.z,far=Math.hypot(dx,dz);
   const a=Math.atan2(dx,dz)-pose.yaw+(reverse?Math.PI:0),err=Math.atan2(Math.sin(a),Math.cos(a));
   want=(reverse?-.75:1)*Math.min(top,Math.sqrt(2.2*far)+.1)*clamp(1.15-Math.abs(err)*1.3,0,1);
   spin=clamp(err*1.7,-.75,.75)*clamp(far/.8,0,1);
   if(far<.25){goal=null;return [0,0]}
   if(far<best-.1){best=far;idle=0}else idle+=STEP;
   // With a load on, close is good enough. Don't grind round for the last yard.
   if(blade?.load>200&&far<2.5&&idle>.8){goal=null;return [0,0]}
   // Turning on the spot makes no headway, so allow time for it.
   if(idle>(Math.abs(err)>.35?6:3.2)){pose.stuck=true;pose.blocked=against();pose.heavy=blade?.load>1500;goal=null;return [0,0]}
  }
  return [want+spin*1.06,want-spin*1.06];
 }

 function step(){
  const t=body.translation(),r=body.rotation(),v=body.linvel(),w=body.angvel(),c=body.worldCom();
  const [wl,wr]=drive(),ramp=STEP*2.2;
  left.v+=clamp(wl-left.v,-ramp,ramp);right.v+=clamp(wr-right.v,-ramp,ramp);
  const ahead=turn(r,0,0,1),up=turn(r,0,1,0);
  body.resetForces(false);body.resetTorques(false);
  let touching=0,slip=0;
  // Engine power is shared by every shoe, so a hard climb is a slow one.
  const pull=power/(feelers.length*Math.max(.45,Math.abs(pose.speed)));
  // A slewing track gives up most of its sideways hold.
  const hold=.6-.38*clamp(Math.abs(left.v-right.v),0,1);
  for(const f of feelers){
   const [ox,oy,oz]=turn(r,f.x,f.y,f.z),x=t.x+ox,y=t.y+oy,z=t.z+oz;
   const depth=height(x,z)-y;
   // Higher than a track can mount is a wall. The hull deals with that.
   if(depth<=0||depth>.62||up[1]<.25){f.bx=f.by=f.bz=0;continue}
   const e=.3,h=y+depth,nx0=-gentler(h-height(x-e,z),height(x+e,z)-h)/e,nz0=-gentler(h-height(x,z-e),height(x,z+e)-h)/e;
   const k=1/Math.hypot(nx0,1,nz0),nx=nx0*k,ny=k,nz=nz0*k;
   const px=x-c.x,py=y-c.y,pz=z-c.z;
   let vx=v.x+w.y*pz-w.z*py,vy=v.y+w.z*px-w.x*pz,vz=v.z+w.x*py-w.y*px;
   const sink=vx*nx+vy*ny+vz*nz;
   const N=clamp(spring*Math.min(depth*ny,.2)-damp*sink,0,share*gravity*6);
   if(!N)continue;
   touching++;
   const s=f.side>0?right.v:left.v,d=ahead[0]*nx+ahead[1]*ny+ahead[2]*nz;
   let lx=ahead[0]-d*nx,ly=ahead[1]-d*ny,lz=ahead[2]-d*nz;const ll=1/(Math.hypot(lx,ly,lz)||1);
   lx*=ll;ly*=ll;lz*=ll;
   // Movement of the shoe against the ground, including the turning track.
   vx-=sink*nx+s*lx;vy-=sink*ny+s*ly;vz-=sink*nz+s*lz;
   f.bx+=vx*STEP;f.by+=vy*STEP;f.bz+=vz*STEP;
   let fx=-bristle*f.bx-rub*vx,fy=-bristle*f.by-rub*vy,fz=-bristle*f.bz-rub*vz;
   const into=fx*nx+fy*ny+fz*nz;fx-=into*nx;fy-=into*ny;fz-=into*nz;
   let along=fx*lx+fy*ly+fz*lz;
   let gx=fx-along*lx,gy=fy-along*ly,gz=fz-along*lz;
   const grip=(loose(x,z)>.05?.8:.92)*N,cross=Math.hypot(gx,gy,gz),over=cross>grip*hold?grip*hold/cross:1;
   gx*=over;gy*=over;gz*=over;
   const limit=Math.min(grip,along*s>0?pull:Infinity),held=clamp(along,-limit,limit);
   if(Math.abs(along)>grip)slip++;
   fx=gx+held*lx;fy=gy+held*ly;fz=gz+held*lz;
   if(held!==along||over<1){
    f.bx=-(fx+rub*vx)/bristle;f.by=-(fy+rub*vy)/bristle;f.bz=-(fz+rub*vz)/bristle;
   }
   body.addForceAtPoint({x:fx+nx*N,y:fy+ny*N,z:fz+nz*N},{x,y,z},false);
  }
  if(blade){
   const {moved,drag}=blade.step(pose,reverse||!goal,STEP);
   if(moved)stale||=STEP;
   // The hull's copy of the ground can lag a little. The tracks' can't.
   if(stale&&(stale+=STEP)>.15){stale=0;physics.setGround(size,cell,firm)}
   const on=pose.speed>0?drag*Math.min(1,pose.speed/.12):0;
   if(on>1){
    const [px,py,pz]=turn(r,0,.35-ORIGIN,2.74);
    body.addForceAtPoint({x:-ahead[0]*on,y:-ahead[1]*on,z:-ahead[2]*on},{x:t.x+px,y:t.y+py,z:t.z+pz},false);
   }
  }
  physics.step();
  read();
  pose.slip+=(clamp(slip/Math.max(4,touching),0,1)-pose.slip)*.05;
  // Lost under the ground would be a bug. Put it back on top, never leave it.
  if(body.translation().y<height(pose.x,pose.z)-.9){
   body.setTranslation({x:pose.x,y:height(pose.x,pose.z)+ORIGIN+.1,z:pose.z},true);body.setLinvel({x:0,y:0,z:0},true);read();
  }
  const a=body.linvel(),b=body.angvel();
  const still=Math.hypot(a.x,a.y,a.z)<.03&&Math.hypot(b.x,b.y,b.z)<.03&&!goal;
  quiet=still?quiet+STEP:0;
  if(quiet>.6){asleep=true;pose.speed=0;body.setLinvel({x:0,y:0,z:0},false);body.setAngvel({x:0,y:0,z:0},false)}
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
  get goal(){return goal},get reverse(){return reverse},get moving(){return !asleep},
  reshape(){physics.setGround(size,cell,firm);asleep=false;quiet=0;body.wakeUp()},
  advance(dt){acc+=dt;while(acc+1e-10>=STEP){acc-=STEP;if(!asleep)step()}},
  // Enough to put the machine back exactly where it stopped.
  save(){const t=body.translation(),q=body.rotation();return {x:t.x,y:t.y,z:t.z,q:{x:q.x,y:q.y,z:q.z,w:q.w}}},
  free:physics.free};
}
