// Positions in metres, velocities in m/s. Only the controls use km/h.
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const bearing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const angle=t=>Math.atan2(Math.sin(t),Math.cos(t));
const mainSpeed=30/3.6;

export function speedSteps(top){
 if(!(top>0))return [0];
 const cruise=Math.min(30,Math.floor(top/2)),step=top>=60?5:1;
 return [...new Set([cruise,...[1/6,1/3,2/3].map(f=>
  Math.min(top,step*Math.round((cruise+f*(top-cruise))/step))),top])];
}

// Trial chance of losing control per metre of exposure. A hard bend is
// riskier than a gentle one. Hazard factors add when they coincide.
export function exposure(level,speed,segment){
 const pace=level/4;
 const moving=Math.min(1,speed/Math.max(.1,segment.limit));
 return .0009*pace**2.6*moving**2*
  (1+3*segment.offroad+3.5*segment.turn+4*segment.avoiding);
}
function samples(points,pose,reverse,walking){
 const path=[{...points[0],distance:0,limit:Infinity,turn:0}];
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],length=distance(a,b);
  if(length<.00001)continue;
  const steps=Math.max(2,Math.ceil(length/.6));
  const limit=reverse?Math.min(b.speed,3.2):b.speed,from=path.at(-1);
  from.limit=Math.min(from.limit,limit);
  for(let n=1;n<=steps;n++){
   const t=n/steps;
   path.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,distance:from.distance+length*t,
    limit,offroad:!!b.offroad,avoiding:!!b.avoiding,turn:0});
  }
 }
 for(let i=0;i<path.length;i++){
  const p=path[i],a=path[i-1],b=path[i+1];
  if(a&&b&&!walking){
   const change=Math.abs(angle(bearing(p,b)-bearing(a,p)));
   if(change>.005){
    const radius=Math.max(.7,(b.distance-a.distance)/(2*change));
    p.curve=Math.sqrt(2.6*radius);
    // Include the short approach and exit, even for an unsmoothed corner.
    for(const dir of [-1,1])for(let j=i;path[j];j+=dir){
     if(Math.abs(path[j].distance-p.distance)>3)break;
     path[j].turn=Math.max(path[j].turn,Math.min(1,8/radius));
    }
   }
  }
  const tangent=bearing(path[Math.max(0,i-2)],path[Math.min(path.length-1,i+2)]);
  const yaw=tangent+(reverse?Math.PI:0);
  p.yaw=walking?yaw:yaw+angle(pose.yaw-yaw)*Math.max(0,1-p.distance/3.2);
 }
 return path;
}

export function journey(route,pose,walking=false,{topKph=60,level=0,random=Math.random}={}){
 const {points}=route,first=bearing(points[0],points[1]);
 const reverse=!walking&&route.metres<=8&&Math.cos(first-pose.yaw)<-.55;
 const path=samples(points,pose,reverse,walking),end=path.at(-1);
 const steps=walking||reverse?[Math.min(topKph,11.52)]:speedSteps(topKph);
 if(!walking&&topKph<=0)throw Error('Cannot drive an unpowered vehicle');
 const brake=walking?5:4.5;
 let seconds=0,index=1,threshold=null,spent=0;
 const trip={pose,end,reverse,remaining:end.distance,speed:0,crashed:false,level:-1,
  setLevel,advance,trail(){return [pose,...path.slice(index)]}};
 function describe(segment){
  trip.segment=segment;
  trip.risk=1-Math.exp(-100*segment.rate);
 }
 // Replan only the road still ahead. Keep the current position and speed,
 // braking over real distance when the player lowers the requested speed.
 function setLevel(n){
  n=Math.max(0,Math.min(steps.length-1,n));
  if(trip.level===n||trip.crashed||trip.remaining<=0)return;
  if(trip.level>=0){
   const d=end.distance-trip.remaining;
   while(path[index].distance<=d+1e-9&&index<path.length-1)index++;
   path.splice(0,index,{...pose,distance:d});
   index=1;seconds=0;
  }
  trip.level=n;trip.target=steps[n];
  // One random threshold per trip. Changing speed or rendering more
  // frames cannot create a fresh roll. Normal journeys never draw one.
  if(n&&threshold===null)threshold=-Math.log1p(-random());
  const priorPace=trip.segment?.pace??0;
  const accel=walking?4:2.45+n*.9;
  end.v=0;
  for(let i=path.length-2;i>0;i--){
   const p=path[i],b=path[i+1];
   const road=walking?p.limit:reverse?Math.min(p.limit,topKph/3.6):trip.target/3.6*Math.min(1,p.limit/mainSpeed);
   p.v=Math.min(road,(p.curve??Infinity)*(1+n*.42),
    Math.sqrt(b.v*b.v+2*brake*(b.distance-p.distance)));
  }
  Object.assign(path[0],{v:trip.speed,time:0,loss:spent});
  for(let i=1;i<path.length;i++){
   const p=path[i],a=path[i-1],dx=p.distance-a.distance;
   const planned=p.v;
   p.v=Math.max(Math.sqrt(Math.max(0,a.v*a.v-2*brake*dx)),
    Math.min(p.v,Math.sqrt(a.v*a.v+2*accel*dx)));
   p.time=a.time+2*dx/(p.v+a.v);
   // A lower order takes effect as the car actually sheds excess speed.
   const excess=Math.max(0,p.v-planned-1e-6);
   const fraction=Math.min(1,excess/Math.max(.01,trip.speed-planned));
   p.pace=n+Math.max(0,priorPace-n)*fraction;
   p.rate=exposure(p.pace,(a.v+p.v)/2,p);
   p.loss=a.loss+p.rate*dx;
  }
  trip.seconds=end.time;
  describe(path[1]);
 }
 function advance(dt){
  if(trip.crashed||!trip.remaining)return true;
  seconds=Math.min(end.time,seconds+dt);
  while(index<path.length-1&&path[index].time<seconds&&
   (threshold===null||path[index].loss<=threshold))index++;
  const a=path[index-1],b=path[index],elapsed=Math.min(seconds,b.time)-a.time;
  const speed=a.v+(b.v-a.v)*elapsed/(b.time-a.time);
  let travel=Math.min(b.distance-a.distance,(a.v+speed)*.5*elapsed);
  spent=a.loss+travel*b.rate;
  if(threshold!==null&&spent>threshold){
   travel=(threshold-a.loss)/b.rate;
   trip.crashed=true;
  }
  const t=travel/(b.distance-a.distance);
  pose.x=a.x+(b.x-a.x)*t;pose.z=a.z+(b.z-a.z)*t;
  pose.yaw=a.yaw+angle(b.yaw-a.yaw)*t;
  if(walking)pose.step=(a.distance+travel)*4.2;
  trip.speed=speed;trip.remaining=end.distance-a.distance-travel;trip.seconds=end.time-seconds;
  describe(b);
  if(trip.crashed){
   pose.crashed=true;pose.yaw+=.52;
   trip.seconds=trip.speed=0;
   return true;
  }
  if(seconds===end.time){
   Object.assign(pose,{x:end.x,z:end.z,yaw:end.yaw});
   if(walking)pose.step=0;
   trip.speed=trip.remaining=0;
   return true;
  }
  return false;
 }
 setLevel(level);
 return trip;
}
