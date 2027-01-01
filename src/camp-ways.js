// Ways around Camp and the nearest woods, found by the same route planner
// that drives the Eastport cars. Roads are quicker on foot and on wheels.
import {driveArea} from './drive-route.js';
import {box} from './districts.js';
import {places,campPlaceCount,roads,campRoadCount,river,width,TILE} from './valley.js';
import {regionChunk} from './wilds.js';
import {journey} from './drive-motion.js';

export const campBounds={west:-9,east:62,north:-68,south:18};
// Half width and half depth of what people and trucks must go around.
const solid={cottage:[2.7,2.2],tank:[1.5,1.5],mill:[2.4,2],garden:[2.7,2.1],well:[1,1],cargo:[1,.8],logs:[1.5,.8],fence:[1.6,.2],sign:[.3,.3],rock:[.9,.9]};
const trunk=new Set(['tree','pine','fir']);

function survey(extra){
 return driveArea(campBounds,({walking,radius,stamp})=>{
  const {west,east,north,south}=campBounds,block=(x,z,r)=>stamp({...box(x,z,0,0,0),terrain:true},radius+r);
  for(const [ax,az,bx,bz,w] of roads.slice(0,campRoadCount)){
   const dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
   stamp(box((ax+bx)/2,(az+bz)/2,Math.atan2(dx,dz),w,length/2+w*.5),0,1/(walking?1.6:4.7));
  }
  for(let z=north;z<=south;z+=2)for(const s of [-.5,0,.5])block(river(z)+width(z)*s,z,width(z)*.55);
  for(const p of places.slice(0,campPlaceCount)){
   if(trunk.has(p.type))block(p.x,p.z,.48*p.scale);
   else if(solid[p.type]){
    const [w,d]=solid[p.type];
    stamp({...box(p.x,p.z,p.yaw,w*p.scale,d*p.scale)},radius);
   }
  }
  for(let i=Math.floor((west-5)/TILE);i<=Math.floor((east+5)/TILE);i++)
   for(let j=Math.floor((north-5)/TILE);j<=Math.floor((south+5)/TILE);j++)
    for(const p of regionChunk(i,j))if(trunk.has(p.type)||p.type==='rock')block(p.x,p.z,(p.type==='rock'?1:.48)*p.scale);
  for(const b of extra(walking))stamp(b,radius);
 },{radius:2.75,stroll:1.3});
}

const {sin,cos,PI,hypot,min,max,floor}=Math;
// A pickup's place at each end of the run. It faces the way out, so the
// driver pulls past and backs in, with the bed towards the logs.
const ahead=(p,f,s=0)=>({x:p.x+f*sin(p.yaw)+s*cos(p.yaw),z:p.z+f*cos(p.yaw)-s*sin(p.yaw)});
export const stacks={camp:{x:-5.1,z:-20.9,yaw:.2},woods:{x:28,z:-43.9,yaw:0}};
export const stops={camp:{x:1,z:-18,yaw:PI/2,turn:-1},woods:{x:28,z:-38,yaw:0,turn:1}};
export const door=(p,side=1)=>ahead(p,.2,1.8*side),tail=p=>ahead(p,-3.15);
// Where somebody stands to take a log from a stack or add one.
export const front=p=>ahead(p,1.7);
const SWING=5,point=({x,z})=>({x,z});
function backing({x,z,yaw,turn}){
 const c={x:x+turn*SWING*cos(yaw),z:z-turn*SWING*sin(yaw)},points=[];
 for(let i=12;i>=0;i--){
  const a=yaw+turn*i/12*PI/2;
  points.push({x:c.x-turn*SWING*cos(a),z:c.z+turn*SWING*sin(a),speed:2.1,offroad:true,avoiding:false});
 }
 return {points,metres:SWING*PI/2};
}
const area=survey(walking=>[
 box(stacks.camp.x,stacks.camp.z,stacks.camp.yaw,3.2,.95),box(stacks.woods.x,stacks.woods.z,stacks.woods.yaw,1.2,1.15),
 ...walking?Object.values(stops).map(p=>box(p.x,p.z,p.yaw,1.04,2.52)):[]]);

// Leave straight, arrive straight, and round off every turn in between.
function line(from,end,yaw){
 const exit=ahead(from,3),enter=ahead({...end,yaw},-5),trip=area.planTrip(exit,enter);
 if(!trip)throw Error('The truck has no way through');
 const raw=[from,...trip.points,{...end,speed:2.1,offroad:true}],points=[{...point(from),speed:2.1}];
 for(let i=1;i<raw.length;i++){
  const a=raw[i-1],b=raw[i],n=Math.ceil(hypot(a.x-b.x,a.z-b.z)/.5);
  for(let j=1;j<=n;j++)points.push({x:a.x+(b.x-a.x)*j/n,z:a.z+(b.z-a.z)*j/n,speed:b.speed??2.1,offroad:b.offroad??true,avoiding:false});
 }
 for(let pass=0;pass<50;pass++)for(let i=2;i<points.length-3;i++){
  const a=points[i-1],b=points[i],c=points[i+1];
  b.x+=((a.x+c.x)/2-b.x)*.6;b.z+=((a.z+c.z)/2-b.z)*.6;
 }
 let metres=0;
 for(let i=1;i<points.length;i++)metres+=hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z);
 return {points,metres,clear:trip.clear};
}

// Record a whole drive once, at the safe cruise of the original driving.
// Where the truck is then depends only on how long it has been going.
const TICK=.05,drives=new Map();
export function drive(to,topKph=130){
 const id=to+topKph;
 if(drives.has(id))return drives.get(id);
 const from=stops[to==='camp'?'woods':'camp'],goal=stops[to],back=backing(goal);
 const out=line(from,back.points[0],goal.yaw+goal.turn*PI/2);
 const pose={x:from.x,z:from.z,yaw:from.yaw},frames=[{...pose}];
 for(const route of [out,back]){
  const trip=journey(route,pose,false,{topKph});
  for(let done=false;!done;){done=trip.advance(TICK);frames.push({x:pose.x,z:pose.z,yaw:pose.yaw})}
 }
 const seconds=(frames.length-1)*TICK;
 const leg={seconds,clear:out.clear,metres:out.metres+back.metres,at(t){
  const n=max(0,min(frames.length-1,t/TICK)),a=frames[floor(n)],b=frames[min(frames.length-1,floor(n)+1)],u=n%1;
  const spin=Math.atan2(sin(b.yaw-a.yaw),cos(b.yaw-a.yaw));
  return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,yaw:a.yaw+spin*u};
 },path:frames};
 drives.set(id,leg);
 return leg;
}

// Quickest way on foot, with the seconds an unloaded walk takes.
const walks=new Map();
function open(p){
 for(let r=0;r<=2;r+=.5)for(let i=0;i<(r?8:1);i++){
  const q={x:p.x+r*sin(i*PI/4),z:p.z+r*cos(i*PI/4)},t=area.planTrip(q,{x:q.x+.01,z:q.z},undefined,true);
  if(t)return q;
 }
}
export function walk(a,b){
 const id=[a.x,a.z,b.x,b.z].map(n=>n.toFixed(2)).join();
 if(walks.has(id))return walks.get(id);
 const path=[point(a)],from=open(a),trip=from&&area.planTrip(from,b,undefined,true);
 let seconds=0;
 const add=p=>{const d=hypot(p.x-path.at(-1).x,p.z-path.at(-1).z);if(d>.02)path.push(point(p));return d};
 if(from)seconds+=add(from)/1.3;
 if(trip){for(const p of trip.points.slice(1))path.push(point(p));seconds+=trip.seconds}
 seconds+=add(b)/1.3;
 if(path.length<2)path.push(point(b));
 const way={path,seconds,clear:!!trip};
 walks.set(id,way);
 return way;
}
