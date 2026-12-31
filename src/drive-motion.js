// Plan speeds in metres and seconds. Build a speed envelope in both directions
// so the driver brakes before the next corner, slower surface or final stop.
const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z);
const bearing=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z);
const angle=t=>Math.atan2(Math.sin(t),Math.cos(t));
export function journey(route,pose,walking=false){
 const {points}=route;
 const path=[{...points[0],distance:0,v:0,time:0}];
 const first=bearing(points[0],points[1]);
 const reverse=!walking&&route.metres<=8&&Math.cos(first-pose.yaw)<-.55;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],length=distance(a,b);
  if(length<.00001)continue;
  const steps=Math.max(2,Math.ceil(length/.6));
  const speed=reverse?Math.min(b.speed,3.2):b.speed;
  const from=path.at(-1);
  from.v=Math.min(from.v,speed);
  for(let n=1;n<=steps;n++){
   const t=n/steps;
   path.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t,distance:from.distance+length*t,v:speed});
  }
 }
 const end=path.at(-1);
 end.v=0;
 const accel=walking?4:2.45,brake=walking?5:4.5;
 for(let i=0;i<path.length;i++){
  const p=path[i],a=path[i-1],b=path[i+1];
  if(a&&b&&!walking){
   const turn=Math.abs(angle(bearing(p,b)-bearing(a,p)));
   if(turn>.005)p.v=Math.min(p.v,Math.sqrt(2.6*Math.max(.7,(b.distance-a.distance)/(2*turn))));
  }
  if(a)p.v=Math.min(p.v,Math.sqrt(a.v*a.v+2*accel*(p.distance-a.distance)));
  const tangent=bearing(path[Math.max(0,i-2)],path[Math.min(path.length-1,i+2)]);
  const yaw=tangent+(reverse?Math.PI:0);
  p.yaw=walking?yaw:yaw+angle(pose.yaw-yaw)*Math.max(0,1-p.distance/3.2);
 }
 for(let i=path.length-2;i>=0;i--){
  const p=path[i],b=path[i+1];
  p.v=Math.min(p.v,Math.sqrt(b.v*b.v+2*brake*(b.distance-p.distance)));
 }
 for(let i=1;i<path.length;i++){
  const p=path[i],a=path[i-1];
  p.time=a.time+2*(p.distance-a.distance)/(p.v+a.v);
 }
 let seconds=0,index=1;
 const trip={pose,end,reverse,remaining:end.distance,speed:0,seconds:end.time,
  advance(dt){
   seconds=Math.min(end.time,seconds+dt);
   while(index<path.length-1&&path[index].time<seconds)index++;
   const a=path[index-1],b=path[index],elapsed=seconds-a.time;
   const speed=a.v+(b.v-a.v)*elapsed/(b.time-a.time);
   const travel=(a.v+speed)*.5*elapsed,t=Math.min(1,travel/(b.distance-a.distance));
   pose.x=a.x+(b.x-a.x)*t;pose.z=a.z+(b.z-a.z)*t;
   pose.yaw=a.yaw+angle(b.yaw-a.yaw)*t;
   if(walking)pose.step=(a.distance+travel)*4.2;
   trip.speed=speed;trip.remaining=end.distance-a.distance-travel;trip.seconds=end.time-seconds;
   if(seconds===end.time){
    Object.assign(pose,{x:end.x,z:end.z,yaw:end.yaw});
    if(walking)pose.step=0;
    trip.speed=trip.remaining=0;
    return true;
   }
   return false;
  },
  trail(){return [pose,...path.slice(index)]}
 };
 return trip;
}
