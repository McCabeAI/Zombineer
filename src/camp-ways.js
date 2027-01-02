// Ways around Camp and the nearest woods, found by the same route planner
// that drives the Eastport cars. Roads are quicker on foot and on wheels.
import {driveArea} from './drive-route.js';
import {box} from './districts.js';
import {places,campPlaceCount,roads,campRoadCount,river,width,TILE} from './valley.js';
import {regionChunk} from './wilds.js';
import {WALK,PATH} from './pace.js';
import {fleet,vehicleSizes} from './fleet.js';
import {timed,unpack} from './park.js';
import {yard,rack,ends,bulk,BEHIND} from './camp-yard.js';
import {stops as parked,drives as ways} from './crew-parking.js';

export const campBounds={west:-14,east:62,north:-68,south:18};
// Half width and half depth of what people and trucks must go around.
// Measured from the models, up to head height.
const solid={cottage:[2.67,2.48],tank:[2.45,1.65],mill:[2.45,3.1],pipe:[2.4,.65],garden:[3.96,2.95],well:[1.24,1.05],cargo:[1.22,1],logs:[1.48,.74],sign:[.8,.3]};
const fences={3:2.51,4:3.31},size=p=>p.type==='fence'?[fences[p.variant],.2]:solid[p.type];
export const PERSON=.48;
// A conifer's skirt reaches the ground. A broad tree can be walked under.
export const girth=p=>p.type==='rock'||p.type==='bush'?p.scale:p.type==='tree'?.48*p.scale:.95*p.scale;
export {ends,bulk};
const trunk=new Set(['tree','pine','fir']);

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
 },{radius:2.75,rough:2.1});
}

const {sin,cos,PI,hypot,min,max,floor,round}=Math;
export const ahead=(p,f,s=0)=>({x:p.x+f*sin(p.yaw)+s*cos(p.yaw),z:p.z+f*cos(p.yaw)-s*sin(p.yaw)});
// Camp has its own loading bay. In the woods the crew parks where it costs the
// least walking and driving for the trees around, found by src/park.js as it
// is anywhere else. tools/park-camp.mjs works it out ahead of time.
export const stops={camp:yard,...parked};
// How long the rest of the way to Iron Ridge takes, up to the mine road. The seconds are placeholders.
export const TRIP={walk:30,ride:4,enter:11};
// Where the pickup is when parked, or just leaving the map.
export const spotOf=k=>stops[k]??ends[k];
export const sites=Object.keys(stops).filter(k=>k!=='camp');
export const stacks={camp:rack,...Object.fromEntries(sites.map(k=>{const {x,z}=ahead(stops[k],-BEHIND);return [k,{x,z,yaw:stops[k].yaw}]}))};
export const door=(p,side=1)=>ahead(p,.2,1.8*side);
const point=({x,z})=>({x,z});
const area=survey(walking=>[
 ...Object.entries(stacks).map(([k,p])=>box(p.x,p.z,p.yaw,...bulk[k==='camp'?k:'woods'])),
 ...walking?Object.values(stops).map(p=>box(p.x,p.z,p.yaw,1.04,2.52)):[]]);

// A whole drive, at the safe cruise of the original driving. Where the truck is
// then depends only on how long it has been going.
const drives=new Map();
export function drive(to,start=to==='camp'?'woods':'camp',topKph=130){
 const id=start+' '+to,key=id+topKph;
 if(drives.has(key))return drives.get(key);
 const {frames,...leg}=timed(null,unpack(ways[id]),topKph);
 const way={...leg,path:frames};
 drives.set(key,way);return way;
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

// Ground in and around Camp that has been dug or piled, and ground where
// people are digging now. Rows of half metre cells, kept by camp-ground.js.
// Nobody walks over the first. They only cut across the second when there is
// no other way.
const flat=[];let rough=flat,busy=flat,turn=0;
const over=(p,list,r)=>list.some(b=>Math.abs(p.x-b.x)<b.w+r&&Math.abs(p.z-b.z)<b.d+r);
export const ground={
 get version(){return turn},
 set(a,b){rough=a;busy=b;turn++;walks.clear()},
 // Is this on changed ground, or in among the digging?
 rough:(p,r=PERSON)=>over(p,rough,r),busy:(p,r=PERSON)=>over(p,busy,r)||over(p,rough,r),
 // Can the pickup still make this drive? Nothing is in its way when flat.
 open(to,from){
  if(!rough.length&&!busy.length)return true;
  const id=from+' '+to+turn;if(!passes.has(id)){if(passes.size>60)passes.clear();passes.set(id,!drive(to,from).path.some((q,i)=>i%4===0&&[-2,0,2].some(f=>ground.busy(ahead(q,f),1.05))))}
  return passes.get(id);
 }};
const passes=new Map();
// Quickest way on foot, with the seconds an unloaded walk takes. Null when
// there is none. inWay lists people and falling trees to go around.
const walks=new Map();
export const clearSpot=p=>!!area.doorstep(p,true)&&!ground.busy(p);
// Round dug ground and everybody working on it. Failing that, past the people
// at work. Somebody the digging has shut in climbs out the quickest way, and
// `sure` takes an untidy way rather than none, and `climb` is for when there is nothing else left to do.
export function walk(a,b,inWay=[],sure=false,climb=false){
 if(!turn||!rough.length&&!busy.length)return way(a,b,inWay,sure);
 const off=list=>list.filter(q=>!over(a,[q],.56)),in_=ground.rough(a,.56);
 for(const list of [[...rough,...busy],rough]){
  if(over(b,list,.5))continue;
  const found=way(a,b,[...inWay,...off(list)],sure);if(found)return found;
 }
 return climb||in_&&!ground.rough(b,.5)?way(a,b,inWay,sure):null;
}
function way(a,b,inWay,sure){
 const id=[a.x,a.z,b.x,b.z,...inWay.flatMap(o=>[o.x,o.z,o.w])].map(n=>n.toFixed(2)).join()+(sure?'!':'');
 if(walks.has(id))return walks.get(id);
 let from=area.doorstep(a,true,inWay),trip=null;
 // Stopped half way round a corner, brushing against it. One step clears it.
 if(sure&&!from)for(let n=0;n<24&&!from;n++)from=area.doorstep(ahead({...a,yaw:n*PI/4},.2+.2*floor(n/8)),true,inWay);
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
  if(sure)trip??=area.planTrip(from,to,undefined,true,inWay,[],true);
 }
 const end=trip?trip.points.at(-1):to;
 let found=null;
 if((trip||near)&&hypot(end.x-to.x,end.z-to.z)<.02){
  const path=[point(a)],steps=hypot(a.x-from.x,a.z-from.z)+hypot(b.x-to.x,b.z-to.z);
  for(const p of [from,...trip?trip.points.slice(1):[],b])if(hypot(p.x-path.at(-1).x,p.z-path.at(-1).z)>.01)path.push(point(p));
  if(path.length<2)path.push(point(b));
 found={path,seconds:steps/WALK+(trip?trip.seconds:0)};
 }
 // Detours depend on who stands where, so only the common ways are kept.
 if(walks.size>4000)walks.clear();
 walks.set(id,found);
 return found;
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
