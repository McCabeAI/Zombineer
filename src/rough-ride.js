// A road vehicle on ground somebody has dug or piled. It keeps to its planned
// line, so everything the planner cleared stays clear. What changes is the
// rest: the body rides on four sprung wheels, falls when nothing is under
// them, rests on its belly when it is caught on an edge, and only gets along
// as well as its tires can pull. On untouched ground none of this runs.
import {vehicleSizes} from './fleet.js';
import {NODE} from './world-save.js';

const G=9.81,STEP=1/240,PIVOT=.74,SAG=.07,SPRING=G/SAG,DAMP=2*.5*Math.sqrt(SPRING);
const PACKED=.68,LOOSE=.5,HIT=7;
const {abs,min,max,sin,cos,sqrt,hypot,sign}=Math,clamp=(v,a,b)=>max(a,min(b,v));
const tall=new Set(['pickup','jeep','humvee','quad','armyTruck','dumpTruck','boxTruck','logTruck','fuelTruck','fireEngine','transitBus','ambulance','deliveryVan','farmTractor','harvester','armoredCarrier','battleTank']);

// May a wreck slide to (x,z)? Not if any side of it would run into a bank.
export function slides(pose,type,ground){
 const [w,d]=vehicleSizes[type],rim=[-1,0,1].flatMap(a=>[-1,0,1].map(b=>[a*w*.46,b*d*.48]));
 return (x,z)=>{
  const go=hypot(x-pose.x,z-pose.z);if(!ground.touched(pose.x,pose.z,d/2+go+.3))return true;
  const s=sin(pose.yaw),c=cos(pose.yaw),base=ground.at(pose.x,pose.z)+(pose.lift??0)+.3;
  return rim.every(([a,b])=>{
   const u=a*c+b*s,v=b*c-a*s,h=ground.at(x+u,z+v);return h<base||h-ground.at(pose.x+u,pose.z+v)<1.1*go+1e-6;
  });
 };
}

// `firm` is the last place it stood on good ground, for a tow.
export function roughRide(pose,type,ground,firm={x:pose.x,z:pose.z,yaw:pose.yaw}){
 const [w,d]=vehicleSizes[type],high=tall.has(type),R=w>2.3?.5:high?.42:.36,under=high?.34:.22;
 // Where each tire meets the ground, and the lowest parts of the body.
 const wheels=[-1,1].flatMap(a=>[-1,1].map(b=>({x:a*.41*w,z:b*.3*d,N:0,slope:0})));
 const rows=Math.max(8,Math.ceil(d/.3)),along=Array.from({length:rows+1},(_,n)=>.96*n/rows-.48);
 const belly=[-.44,0,.44].flatMap(a=>along.map(b=>({x:a*w,z:b*d,y:under+(abs(b)>.3?.1:0)-PIVOT})));
 // The roof, for when it lands on that.
 for(const a of [-.36,.36])for(const b of [-.24,.2])belly.push({x:a*w,z:b*d,y:(high?1.85:1.5)-PIVOT});
 const nod=12/(d*d+2.2),sway=12/(w*w+2.2),far=d/2+.9;
 let y=PIVOT,vy=0,pitch=0,roll=0,wp=0,wr=0,on=false,lost=false,down=0,acc=0,idle=0,still=0,calm=0;
 const ride={advance,settle,get on(){return on},get firm(){return firm},get up(){return y-PIVOT},state:'',waiting:false,tilt:0};
 const near=reach=>ground.touched(pose.x,pose.z,far+reach);
 // The height a round tire rests at: the highest the ground reaches under any
 // part of it. Also how steeply it is being lifted, along the way ahead.
 const out={h:0,slope:0};
 function tire(x,z,s,c,dir){
  let top=-Infinity,at=0;
  for(let n=-4;n<=4;n++){
   const e=n/4*.98*R,h=ground.at(x+e*s*dir,z+e*c*dir)-R+sqrt(R*R-e*e);
   if(h>top+1e-7||abs(h-top)<=1e-7&&abs(e)<abs(at)){top=h;at=e}
  }
  out.h=top;
  // On a slope the finite samples are coarse, so ask the ground itself.
  out.slope=abs(at)<.05*R?0:clamp(at/sqrt(R*R-at*at),-4,4);
  return out;
 }
 const place=(p,px,pz,sy,cy)=>{
  // Turned by roll, then pitch, then yaw, as both renderers do.
  const x=p.x*cos(roll)-(p.y??-PIVOT)*sin(roll),b=p.x*sin(roll)+(p.y??-PIVOT)*cos(roll),z=p.z*cos(pitch)+b*sin(pitch);
  p.u=x;p.v=z;p.low=y+b*cos(pitch)-p.z*sin(pitch);p.wx=px+x*cy+z*sy;p.wz=pz-x*sy+z*cy;
 };
 function start(){
  on=true;lost=false;y=PIVOT+ground.at(pose.x,pose.z)+(pose.lift??0);pitch=pose.pitch??0;roll=pose.roll??0;vy=wp=wr=acc=idle=still=calm=0;
 }
 // One short step. `ask` is the speed the driver wants, `pull` how briskly.
 // Returns the speed it gets, and how far it may go along its line.
 let u=0;
 function step(ask,pull,dir){
  const sy=sin(pose.yaw),cy=cos(pose.yaw);
  let lift=0,tp=0,tr=0,hold=0,push=0,grip=0,scrape=0;
  for(const p of wheels){
   place(p,pose.x,pose.z,sy,cy);const {h,slope}=tire(p.wx,p.wz,sy,cy,dir),rate=vy-wp*p.v+wr*p.u;
   const sink=h-p.low+SAG;let N=0;
   if(sink>0)N=clamp((SPRING*sink+(sink>.2?SPRING*4*(sink-.2):0)-DAMP*(rate-slope*u))/4,0,G*3);
   // A bank lifts a wreck off itself. It doesn't throw it.
   if(calm&&sink>.2&&rate>.5)N=0;
   p.h=h;p.N=N;lift+=N;tp-=N*p.v;tr+=N*p.u;push+=N*(dir<0?min(slope,1.1):slope);
   const soft=ground.soft(p.wx,p.wz)>.05;grip+=N*(soft?LOOSE:PACKED);hold+=N*(soft?.09:.015);
  }
  let touching=0;
  for(const p of belly){place(p,pose.x,pose.z,sy,cy);p.h=ground.at(p.wx,p.wz);if(p.h>p.low)touching++}
  // Backing out, it follows the groove it wore on the way in: the lip is
  // rounded and the belly slides on it. A lip too high for a wheel still stops it.
  // However much of it is down, it is one body on one piece of ground.
  const share=min(1,12/touching);
  for(const p of belly){
   const sink=p.h-p.low;if(sink<=0)continue;
   const rate=vy-wp*p.v+wr*p.u;let N=clamp((420*sink-16*rate)*share,0,G*4);
   if((calm||lost)&&rate>.5)N=0;
   lift+=N;tp-=N*p.v;tr+=N*p.u;scrape+=N*(dir<0?.12:.35);
  }
  // Nobody steers a car that is going over.
  if(lost){grip=0;scrape*=2.2}
  const along=clamp((ask-u)*10,-4.5,pull);
  // The engine makes up for the hill as well as it can find grip.
  const drive=clamp(along+push+hold+(u>.02||along>0?min(scrape,2):0),-grip,min(grip,6.5));
  let a=drive-push;const rub=hold+scrape;
  if(u>1e-4||a>rub)a-=rub;else a=min(a,0);
  u=max(0,u+a*STEP);
  vy+=(lift-G)*STEP;wp+=tp*nod*STEP-wp*1.2*STEP;wr+=tr*sway*STEP-wr*1.2*STEP;
  // Metal on dirt soon takes the spin out of a tumble.
  if(lost&&lift){const k=Math.exp(-(7+40*max(0,calm-6))*STEP);wp*=k;wr*=k}
  if(w<1.3)wr=roll=0;
  y+=vy*STEP;pitch+=wp*STEP;roll+=wr*STEP;
  // Nothing drives into the side of a bank. Look where this step would end.
  let ds=u*STEP,bump=0;
  if(ds>0){
   const reach=max(ds,.02),dx=reach*sy*dir,dz=reach*cy*dir;
   for(const p of wheels){
    if(p.v*dir<0&&wheels.some(q=>q.v*dir>0&&q.N>0&&q.h-q.low>R*.8))continue;
    const h=tire(p.wx+dx,p.wz+dz,sy,cy,dir).h;if(h-p.low>R*.8&&h-p.h>1.3*reach)bump=u;
   }
   for(const p of belly){const h=ground.at(p.wx+dx,p.wz+dz);if(h-p.low>.12&&h-p.h>1.1*reach)bump=u}
   if(bump){ds=0;u=0}
  }
  return {ds,bump};
 }
 function show(){
  const g=ground.at(pose.x,pose.z);pose.lift=y-PIVOT-g;pose.pitch=pitch;pose.roll=roll;pose.pivot=PIVOT;
  ride.tilt=Math.acos(clamp(cos(pitch)*cos(roll),-1,1));
 }
 const over=()=>cos(pitch)*cos(roll)<.5;
 function clean(){on=false;for(const k of ['lift','pitch','roll','pivot'])delete pose[k];ride.tilt=0;ride.state=''}
 const level=()=>abs(y-PIVOT)<.012&&abs(pitch)<.006&&abs(roll)<.006&&abs(vy)<.06&&abs(wp)<.06&&abs(wr)<.06;
 // Drive for a while. `blocked(reach)` says whether somebody stands within
 // that distance ahead. Returns true when the trip is over, one way or
 // another: see `state`.
 function advance(trip,dt,blocked=()=>false){
  ride.state='';ride.waiting=false;
  const dir=trip.reverse?-1:1,quick=trip.speed*dt+1.2;
  const rough=near(quick),shut=blocked(trip.speed**2/8+1.6);
  if(!on){
   if(!rough&&!shut){
    firm={x:pose.x,z:pose.z,yaw:pose.yaw};return trip.advance(dt);
   }
   u=trip.speed;start();
  }
  ride.waiting=shut;acc+=dt;
  while(acc>=STEP-1e-10){
   acc-=STEP;
   const ask=shut?0:trip.wanted,{ds,bump}=step(ask,2.45+.9*trip.level,dir);
   if(bump>HIT){show();ride.state='hit';ride.force=bump;trip.speed=0;return true}
   if(trip.roll(ds,u)){show();ride.state=trip.crashed?'crashed':'there';return true}
   const tilt=Math.acos(clamp(cos(pitch)*cos(roll),-1,1));
   if(tilt>1.05&&!lost){lost=true;down=0}
   if(lost){
    still=u<.05&&abs(vy)+abs(wp)+abs(wr)<.05?still+STEP:0;
    if(still>.3||(down+=STEP)>8){show();still=0;lost=false;if(tilt<.8)continue;ride.state='tipped';trip.speed=0;return true}
   }else idle=u<.2&&ask>.25?idle+STEP:max(0,idle-STEP*2);
   if(idle>1.6){show();ride.state='stuck';trip.speed=0;return true}
  }
  if(!shut&&!lost&&!near(.3)&&level()){clean();trip.resume(u)}else show();
  return false;
 }
 // A wreck that came down against the side of a pit slides off it, toward the
 // low side, when `free` says there is room.
 function slip(free){
  let gx=0,gz=0;
  for(const p of belly)if(p.h-p.low>.2){
   const f=p.h-p.low;gx+=f*(ground.at(p.wx-.35,p.wz)-ground.at(p.wx+.35,p.wz));gz+=f*(ground.at(p.wx,p.wz-.35)-ground.at(p.wx,p.wz+.35));
  }
  const g=hypot(gx,gz);if(g<.02)return;
  const k=.8*STEP/g,x=pose.x+gx*k,z=pose.z+gz*k;if(free(x,z)){pose.x=x;pose.z=z}
 }
 // Nobody is driving. Let it come to rest. Returns true while it moves.
 function settle(dt,free=()=>true){
  const felt=near(0);if(!on){if(!felt)return false;start()}
  u=0;
  for(acc+=dt;acc>=STEP-1e-10;acc-=STEP){
   // Metal on dirt takes the spin out of a wreck, more of it as time goes on.
   calm+=STEP;lost=over()||calm>2;step(0,0,1);u=0;if(lost)slip(free);
   still=calm>9?1:abs(vy)+abs(wp)+abs(wr)<.02?still+STEP:0;
  }
  lost=false;
  if(!near(0)&&level()){clean();return false}
  show();if(still<.3)return true;calm=still=vy=wp=wr=0;return false;
 }
 return ride;
}
