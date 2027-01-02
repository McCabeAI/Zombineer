// Ways around Camp and the nearest woods, found by the same route planner
// that drives the Eastport cars. Roads are quicker on foot and on wheels.
import {driveArea} from './drive-route.js';
import {box} from './districts.js';
import {places,campPlaceCount,roads,campRoadCount,river,width,TILE} from './valley.js';
import {regionChunk} from './wilds.js';
import {WALK,PATH} from './pace.js';
import {fleet,vehicleSizes} from './fleet.js';
import {journey} from './drive-motion.js';

export const campBounds={west:-14,east:62,north:-68,south:18};
// Half width and half depth of what people and trucks must go around.
// Measured from the models, up to head height.
const solid={cottage:[2.67,2.48],tank:[2.45,1.65],mill:[2.45,3.1],pipe:[2.4,.65],garden:[3.96,2.95],well:[1.24,1.05],cargo:[1.22,1],logs:[1.48,.74],sign:[.8,.3]};
const fences={3:2.51,4:3.31},size=p=>p.type==='fence'?[fences[p.variant],.2]:solid[p.type];
export const PERSON=.48;
// A conifer's skirt reaches the ground. A broad tree can be walked under.
export const girth=p=>p.type==='rock'||p.type==='bush'?p.scale:p.type==='tree'?.48*p.scale:.95*p.scale;
// The stacks and the pickup, as half widths and half depths.
export const bulk={camp:[3.3,1.1],woods:[1.53,1.1],pickup:[1,2.5]};
const trunk=new Set(['tree','pine','fir']);

// How fast the crew takes the pickup over grass and backs it into a spot, in
// metres a second. Eastport's cars cross open ground at the same speed.
const OFFROAD=2.1,BACKING=2.1;
function survey(extra){
 return driveArea(campBounds,({walking,radius,stamp})=>{
  const {west,east,north,south}=campBounds,block=(x,z,r)=>stamp({...box(x,z,0,0,0),terrain:true},radius+r);
  for(const [ax,az,bx,bz,w] of roads.slice(0,campRoadCount)){
   const dx=bx-ax,dz=bz-az,length=Math.hypot(dx,dz);
   stamp(box((ax+bx)/2,(az+bz)/2,Math.atan2(dx,dz),w,length/2+w*.5),0,1/(walking?PATH:4.7));
  }
  for(let z=north;z<=south;z+=2)for(const s of [-.5,0,.5])block(river(z)+width(z)*s,z,width(z)*.55);
  for(const p of places.slice(0,campPlaceCount)){
   if(trunk.has(p.type)||p.type==='rock')block(p.x,p.z,walking?girth(p):.48*p.scale);
   else if(size(p)){
    const [w,d]=size(p);
    // Smoothing a drive can shave a little off this.
    stamp({...box(p.x,p.z,p.yaw,w*p.scale,d*p.scale)},radius+(walking?0:.35));
   }
  }
  for(let i=Math.floor((west-5)/TILE);i<=Math.floor((east+5)/TILE);i++)
   for(let j=Math.floor((north-5)/TILE);j<=Math.floor((south+5)/TILE);j++)
    for(const p of regionChunk(i,j))if((trunk.has(p.type)||p.type==='rock'||walking&&p.type==='bush')&&!(walking&&makesWay(p)))block(p.x,p.z,walking?girth(p):(p.type==='rock'?1:.48)*p.scale);
  for(const b of extra(walking))stamp(b,radius);
 },{radius:2.75,rough:OFFROAD});
}

const {sin,cos,PI,hypot,min,max,floor,round}=Math;
// A pickup's place at each end of the run. It faces the way out, so the
// driver pulls past and backs in, with the bed towards the logs.
export const ahead=(p,f,s=0)=>({x:p.x+f*sin(p.yaw)+s*cos(p.yaw),z:p.z+f*cos(p.yaw)-s*sin(p.yaw)});
// In the woods there is one by each group of trees, with room behind it for
// logs that wait. Found by trying every clear patch the pickup can reach.
export const stops={camp:{x:1,z:-17.5,yaw:PI/2,turn:-1},woods:{x:28,z:-38.8,yaw:0,turn:1},
 west:{x:7,z:-32,yaw:0,turn:1},north:{x:38,z:-58,yaw:PI/2,turn:-1}};
// Where the pickup drives out of Camp on a trip too far to draw, and how long
// the rest of the way to Iron Ridge takes, up to the mine road. The seconds are placeholders.
export const ends={out:{x:32,z:8,yaw:0}};
export const TRIP={walk:30,ride:4,enter:11};
// Where the pickup is when parked, or just leaving the map.
export const spotOf=k=>stops[k]??ends[k];
export const sites=Object.keys(stops).filter(k=>k!=='camp');
export const stacks={camp:{x:.6,z:-22.3,yaw:0},...Object.fromEntries(sites.map(k=>{const {x,z}=ahead(stops[k],-6.5);return [k,{x,z,yaw:stops[k].yaw}]}))};
export const door=(p,side=1)=>ahead(p,.2,1.8*side);
const SWING=5,point=({x,z})=>({x,z});
function backing({x,z,yaw,turn}){
 const c={x:x+turn*SWING*cos(yaw),z:z-turn*SWING*sin(yaw)},points=[];
 for(let i=12;i>=0;i--){
  const a=yaw+turn*i/12*PI/2;
  points.push({x:c.x-turn*SWING*cos(a),z:c.z+turn*SWING*sin(a),speed:BACKING,offroad:true,avoiding:false});
 }
 return {points,metres:SWING*PI/2};
}
const area=survey(walking=>[
 ...Object.entries(stacks).map(([k,p])=>box(p.x,p.z,p.yaw,...bulk[k==='camp'?k:'woods'])),
 ...walking?Object.values(stops).map(p=>box(p.x,p.z,p.yaw,1.04,2.52)):[]]);

// Leave straight, arrive straight, and round off every turn in between.
function line(from,end,yaw){
 const exit=ahead(from,3),enter=ahead({...end,yaw},-5),trip=area.planTrip(exit,enter);
 if(!trip)throw Error('The truck has no way through');
 const raw=[from,...trip.points,{...end,speed:OFFROAD,offroad:true}],points=[{...point(from),speed:OFFROAD}];
 for(let i=1;i<raw.length;i++){
  const a=raw[i-1],b=raw[i],n=Math.ceil(hypot(a.x-b.x,a.z-b.z)/.5);
  for(let j=1;j<=n;j++)points.push({x:a.x+(b.x-a.x)*j/n,z:a.z+(b.z-a.z)*j/n,speed:b.speed??OFFROAD,offroad:b.offroad??true,avoiding:false});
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
export function drive(to,start=to==='camp'?'woods':'camp',topKph=130){
 const id=[start,to,topKph].join();
 if(drives.has(id))return drives.get(id);
 const away=ends[start],from=away?{...away,yaw:away.yaw+PI}:stops[start],goal=spotOf(to),back=ends[to]?{points:[],metres:0}:backing(goal);
 const out=ends[to]?line(from,goal,goal.yaw):line(from,back.points[0],goal.yaw+goal.turn*PI/2);
 const pose={x:from.x,z:from.z,yaw:from.yaw},frames=[{...pose}];
 for(const route of ends[to]?[out]:[out,back]){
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

// Bushes, stones and flowers make way for the stacks and the truck.
let lane;const lanes=new Map();
export function makesWay(p){
 if(p.x<-12||p.x>50||p.z>-9||p.z<-68||trunk.has(p.type))return false;
 if(!lane){
  lane=true;
  const cell=q=>round(q.x/2)+','+round(q.z/2);
  for(const a in stops)for(const b in stops)if(a!==b)drive(b,a).path.forEach((q,i)=>{if(i%8===0){const k=cell(q);if(!lanes.has(k))lanes.set(k,[]);lanes.get(k).push(q)}});
 }
 if(hypot(p.x-stacks.camp.x,p.z-stacks.camp.z)<5.6||sites.some(k=>hypot(p.x-stacks[k].x,p.z-stacks[k].z)<4.4))return true;
 if(Object.values(stops).some(s=>{const q=ahead(s,-3.85);return hypot(p.x-q.x,p.z-q.z)<2.6}))return true;
 const i=round(p.x/2),j=round(p.z/2);
 for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(lanes.get((i+a)+','+(j+b))?.some(q=>hypot(p.x-q.x,p.z-q.z)<1.9))return true;
 return false;
}

// Quickest way on foot, with the seconds an unloaded walk takes. Null when
// there is none. inWay lists people and falling trees to go around.
const walks=new Map();
export const clearSpot=p=>!!area.doorstep(p,true);
export function walk(a,b,inWay=[]){
 const id=[a.x,a.z,b.x,b.z,...inWay.flatMap(o=>[o.x,o.z,o.w])].map(n=>n.toFixed(2)).join();
 if(walks.has(id))return walks.get(id);
 let from=area.doorstep(a,true,inWay),trip=null;
 const to=from&&area.doorstep(b,true,inWay);
 const near=to&&hypot(from.x-to.x,from.z-to.z)<.01;
 if(to&&!near){
  trip=area.planTrip(from,to,undefined,true,inWay);
  // Now and then a smoothed path clips a corner. Set off from a step aside.
  for(let i=0;!trip&&i<8;i++){
   const q=ahead({...from,yaw:i*PI/4},.5),half=ahead({...from,yaw:i*PI/4},.25);
   if(area.doorstep(q,true,inWay)!==q||!area.doorstep(half,true,inWay))continue;
   trip=area.planTrip(q,to,undefined,true,inWay);
   if(trip)from=q;
  }
 }
 const end=trip?trip.points.at(-1):to;
 let way=null;
 if((trip||near)&&hypot(end.x-to.x,end.z-to.z)<.02){
  const path=[point(a)],steps=hypot(a.x-from.x,a.z-from.z)+hypot(b.x-to.x,b.z-to.z);
  for(const p of [from,...trip?trip.points.slice(1):[],b])if(hypot(p.x-path.at(-1).x,p.z-path.at(-1).z)>.01)path.push(point(p));
  if(path.length<2)path.push(point(b));
  way={path,seconds:steps/WALK+(trip?trip.seconds:0)};
 }
 // Detours depend on who stands where, so only the common ways are kept.
 if(walks.size>4000)walks.clear();
 walks.set(id,way);
 return way;
}

// A log rides on the right shoulder, sticking out in front and behind.
export const LOG={length:2.2,radius:.2};
export const shouldered=p=>({...ahead(p,0,.53),yaw:p.yaw});
export const TIPS=[-1.1,-.55,0,.55,1.1];
// Distance from a point to the edge of a turned rectangle. Zero inside.
export const toBlock=(p,b,[w,d])=>{
 const x=p.x-b.x,z=p.z-b.z,c=cos(b.yaw),s=sin(b.yaw);
 return hypot(max(0,Math.abs(x*c-z*s)-w),max(0,Math.abs(x*s+z*c)-d));
};
// What stands as high as a shouldered log: [x, z, yaw, half width, half depth].
let tall;
function standing(){
 if(tall)return tall;
 const {west,east,north,south}=campBounds,add=p=>{
  const n=trunk.has(p.type)?.32*p.scale:p.type==='rock'&&p.scale>1.3?.9*p.scale:0;
  if(n)tall.push({x:p.x,z:p.z,yaw:0,w:n,d:n});
  else if(solid[p.type])tall.push({x:p.x,z:p.z,yaw:p.yaw,w:solid[p.type][0]*p.scale,d:solid[p.type][1]*p.scale,built:true});
 };
 tall=fleet.vehicles.filter(p=>p.x>west-5&&p.x<east+5&&p.z>north-5&&p.z<south+5).map(p=>{const [w,d]=vehicleSizes[p.type];return {x:p.x,z:p.z,yaw:p.yaw,w:w/2,d:d/2,built:true}});
 places.slice(0,campPlaceCount).forEach(add);
 for(let i=floor(west/TILE);i<=floor(east/TILE);i++)for(let j=floor(north/TILE);j<=floor(south/TILE);j++)regionChunk(i,j).forEach(add);
 for(const k in stops){
  const [w,d]=bulk[k==='camp'?k:'woods'];
  tall.push({...stacks[k],w,d,built:true},{...stops[k],w:bulk.pickup[0],d:bulk.pickup[1],built:true});
 }
 return tall;
}
// Would a falling tree of this width hit anything built, parked or stacked?
export const struck=(a,b,r)=>standing().some(s=>s.built&&[0,.25,.5,.75,1].some(t=>toBlock({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},s,[s.w,s.d])<r));
// Is there room to turn on the spot with a log, from facing one way to
// either side of it?
export const roomy=(p,face)=>{
 const yaw=Math.atan2(face.x-p.x,face.z-p.z),wild=standing().filter(b=>!b.built&&hypot(b.x-p.x,b.z-p.z)<4);
 return [-1.5,-1,-.5,0,.5,1,1.5].every(a=>{const log=shouldered({x:p.x,z:p.z,yaw:yaw+a});return !wild.some(b=>TIPS.some(t=>toBlock(ahead(log,t),b,[b.w,b.d])<LOG.radius+.03))});
};
// The first thing a shouldered log would touch, if any. What stands near each
// two metre square is worked out once.
const close=new Map();
export function snag(p){
 const log=shouldered(p),i=Math.round(log.x/2),j=Math.round(log.z/2),id=i*4096+j;
 let list=close.get(id);
 if(!list)close.set(id,list=standing().filter(b=>hypot(b.x-i*2,b.z-j*2)<hypot(b.w,b.d)+3));
 return list.find(b=>TIPS.some(t=>toBlock(ahead(log,t),b,[b.w,b.d])<LOG.radius+.03));
}
