import {WALK,PATH} from './pace.js';
import {district,box} from './districts.js';
import {fleet,vehicleSizes} from './fleet.js';
import {sites} from './region.js';
import {TILE} from './valley.js';
import {regionChunk} from './wilds.js';

const {x:cx,z:cz}=sites.city;
export const driveBounds={west:cx-250,east:cx+350,north:cz-210,south:cz+210};
const {min,max,ceil,floor,round,hypot,abs}=Math;
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t});
const main=30/3.6;
function distanceSquared(p,b){
 const x=p.x-b.x,z=p.z-b.z;
 const u=max(0,abs(x*b.c-z*b.s)-b.w),v=max(0,abs(x*b.s+z*b.c)-b.d);
 return u*u+v*v;
}

// One area of the map that people and vehicles can find their way around.
// survey() stamps in its roads and everything that stands in the way.
export function driveArea({west,east,north,south},survey,{radius:swept=2.68,stroll=WALK,rough:slow=2.1}={}){
const cache=new Map();
// Metre grid for cars, half metres on foot. Costs are seconds per metre.
// Inflate obstacles by the swept radius so even a rotating wagon fits.
function terrain(walking){
 if(cache.has(walking))return cache.get(walking);
 const step=walking?.5:1,w=1+(east-west)/step,h=1+(south-north)/step;
 const radius=walking?.48:swept,rough=1/(walking?stroll:slow);
 const base=new Float32Array(w*h).fill(rough);
 // Blocking a cell with a wreck changes its travel cost, not its surface.
 const paved=walking?null:new Uint8Array(w*h);
 const obstacles=[];
 const index=p=>round((p.z-north)/step)*w+round((p.x-west)/step);
 const point=k=>({x:west+(k%w)*step,z:north+floor(k/w)*step});
 function stamp(grid,b,pad,cost=0,blocks=obstacles){
  if(!cost)blocks.push({...b,pad});
  const r=b.rad+pad;
  const x0=max(0,ceil((b.x-r-west)/step)),x1=min(w-1,floor((b.x+r-west)/step));
  const z0=max(0,ceil((b.z-r-north)/step)),z1=min(h-1,floor((b.z+r-north)/step));
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
   if(distanceSquared({x:west+i*step,z:north+j*step},b)>pad*pad)continue;
   grid[j*w+i]=min(grid[j*w+i],cost);
   if(cost&&paved)paved[j*w+i]=1;
  }
 }
 survey({walking,base,radius,stamp:(b,pad,cost)=>stamp(base,b,pad,cost)});
 // What each eight metre square has to look out for.
 const wide=ceil((east-west)/8)+1,squares=Array.from({length:wide*(ceil((south-north)/8)+1)},()=>[]);
 const each=(x0,x1,z0,z1,f)=>{
  const clip=(v,n)=>max(0,min(n-1,v)),deep=squares.length/wide;
  for(let j=clip(floor((z0-north)/8),deep);j<=clip(floor((z1-north)/8),deep);j++)for(let i=clip(floor((x0-west)/8),wide);i<=clip(floor((x1-west)/8),wide);i++)f(squares[j*wide+i]);
 };
 for(const b of obstacles){const r=b.rad+b.pad+.9;each(b.x-r,b.x+r,b.z-r,b.z+r,list=>list.push(b))}
 function around(x,z,dx,dz){const found=new Set();each(x-dx,x+dx,z-dz,z+dz,list=>{for(const b of list)found.add(b)});return [...found]}
 const map={around,base,paved,rough,index,point,w,h,step,stamp,radius,obstacles};
 cache.set(walking,map);
 return map;
}

// A* with the fastest possible speed and octile distance as a lower bound.
// Values in the heap are (cell, estimated total seconds) pairs.
function search(grid,map,start,goal,fastest,target,snap){
 const {w,h,step}=map,from=new Int32Array(grid.length).fill(-1);
 const time=new Float64Array(grid.length).fill(Infinity),done=new Uint8Array(grid.length);
 const heap=[],gx=goal%w,gz=floor(goal/w);
 function queue(k,seconds,prev){
  time[k]=seconds;from[k]=prev;
  const a=abs(k%w-gx),b=abs(floor(k/w)-gz);
  const score=seconds+(max(a,b)+.41421356*min(a,b))*step/fastest;
  let i=heap.length;
  while(i){
   const parent=(i-1)>>1;
   if(heap[parent].score<=score)break;
   heap[i]=heap[parent];i=parent;
  }
  heap[i]={k,score};
 }
 queue(start,0,-1);
 let nearest=-1;
 while(heap.length){
  const k=heap[0].k,last=heap.pop();
  if(heap.length){
   let i=0;
   for(let j=1;j<heap.length;j=2*i+1){
    if(j+1<heap.length&&heap[j+1].score<heap[j].score)j++;
    if(heap[j].score>=last.score)break;
    heap[i]=heap[j];i=j;
   }
   heap[i]=last;
  }
  if(done[k])continue;
  if(k===goal){nearest=k;break}
  // A gap between wrecks can be clear yet disconnected from the road.
  // Prefer the closest reachable stop if the requested one is isolated.
  if(abs(k%w-gx)<=snap/step+1&&abs(floor(k/w)-gz)<=snap/step+1){
   const d=dist(map.point(k),target);
   if(d<snap){snap=d;nearest=k}
  }
  done[k]=1;
  const x=k%w,z=floor(k/w);
  for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){
   if(x+dx<0||x+dx>=w||z+dz<0||z+dz>=h)continue;
   const j=k+dz*w+dx;
   if(done[j]||!grid[j])continue;
   if(dx&&dz&&(!grid[k+dx]||!grid[k+dz*w]))continue;
   const seconds=time[k]+step*(dx&&dz?Math.SQRT2:1)*(grid[k]+grid[j])*.5;
   if(seconds<time[j])queue(j,seconds,k);
  }
 }
 if(nearest===-1)return null;
 const nodes=[];
 for(let i=nearest;i!==-1;i=from[i])nodes.push({...map.point(i),time:time[i]});
 return nodes.reverse();
}

const beside=({x,z})=>x>=west-12&&x<=east+12&&z>=north-12&&z<=south+12;
const parked=fleet.vehicles.filter(beside);
function inside(p){
 return p&&p.x>=west&&p.x<=east&&p.z>=north&&p.z<=south;
}

// A skid leaves the planned line. Reuse nearby footprints across physics
// steps, but test the exact centre against the same clearance as trace().
function clearance(obstacles){
 let near,anchor;
 return (x,z)=>{
  const p={x,z};
  if(!inside(p))return false;
  if(!anchor||abs(x-anchor.x)>8||abs(z-anchor.z)>8){
   anchor=p;
   near=obstacles.filter(b=>max(abs(x-b.x),abs(z-b.z))<=8+b.rad+b.pad);
  }
  return near.every(b=>distanceSquared(p,b)>=(b.pad-.11)**2);
 };
}

// Ground that has been dug or piled: {x,z,step} per square metre, where step is
// the steepest rise over run there. Nobody drives through a pit when there is
// another way, but it is never forbidden. They do slow down for it.
function planTrip(car,target,moved=new Map(),walking=false,extra=[],dug=[],plain=false){
 const origin=moved.get(car)??car;
 if(!inside(origin)||!inside(target))return null;
 const map=terrain(walking),{base,index,point,step}=map;
 const grid=base.slice(),obstacles=map.obstacles.slice();
 const nearby=new Set([...parked,...moved.keys()]);
 for(const p of nearby){
  if(p===car)continue;
  const {x,z,yaw}=moved.get(p)??p;
  if(!beside({x,z}))continue;
  const [width,length]=vehicleSizes[p.type];
  map.stamp(grid,{...box(x,z,yaw,width*.5,length*.5),vehicle:true},map.radius,0,obstacles);
 }
 for(const b of extra)map.stamp(grid,b,map.radius,0,obstacles);
 const care=new Map();
 for(const p of dug){
  if(!inside(p))continue;const k=index(p),steep=p.step>(walking?1:.7);
  if(!grid[k])continue;
  if(!walking)care.set(k,p.step<.15?0:steep?3:3.6);
  grid[k]+=steep?(walking?3:12):p.step*.5;
 }
 const added=obstacles.slice(map.obstacles.length),start=index(origin);
 if(!grid[start])return null;
 const snap=walking?1.5:10;
 let goal=index(target),end=target;
 if(!grid[goal]||obstacles.some(b=>distanceSquared(target,b)<b.pad*b.pad)){
  let best=snap;
  const r=ceil(best/step),centre=point(goal);
  let found=false;
  for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++){
   const p={x:centre.x+i*step,z:centre.z+j*step},d=dist(p,target);
   if(inside(p)&&d<best&&grid[index(p)]){
    best=d;goal=index(p);end=p;found=true;
   }
  }
  if(!found)return null;
 }
 const nodes=search(grid,map,start,goal,walking?PATH:main,target,snap);
 if(!nodes)return null;
 if(index(nodes.at(-1))!==goal)end=nodes.at(-1);
 const points=[{x:origin.x,z:origin.z}];
 let seconds=0,metres=0;
 // A clear shortcut is only useful when it is at least as fast as the
 // original road route. Integrate its time across surface boundaries.
 function trace(a,b,emit=false){
  const length=dist(a,b),samples=ceil(length/(step*.3));
  if(length<.00001)return 0;
  // Grid centres are safe, but a shortcut can shave the corner of a
  // parked car. Check the swept line against nearby rotated footprints.
  const x=(a.x+b.x)/2,z=(a.z+b.z)/2,dx=abs(a.x-b.x)/2,dz=abs(a.z-b.z)/2;
  // Only the final vehicle path needs the extra 0.9 m around each swept
  // footprint. Ordinary buildings and roadside planting do not count.
  const margin=emit&&!walking ? .9 : 0;
  const near=[...map.around(x,z,dx,dz),...added].filter(q=>abs(q.x-x)<=dx+q.rad+q.pad+margin&&abs(q.z-z)<=dz+q.rad+q.pad+margin);
  let time=0,previous,passing,dirt,slow;
  function append(p){
   const segment={x:p.x,z:p.z,speed:slow===undefined?1/previous:slow||1/(base[index(p)]||map.rough)};
   if(!walking){
    segment.offroad=dirt;
    segment.avoiding=passing;
   }
   points.push(segment);
  }
  for(let i=0;i<samples;i++){
   // The nearest cell centre can be blocked even when this part of
   // the cell is clear. Use the footprint for clearance at its edge.
   const p=lerp(a,b,(i+.5)/samples),k=index(p),cost=grid[k]||map.rough;
   const offroad=emit&&!walking&&!map.paved[k],gently=emit?care.get(k):undefined;
   let avoiding=false;
   for(const q of near){
    const d2=distanceSquared(p,q);
    if(d2<(q.pad-.11)**2)return Infinity;
    if(margin&&(q.vehicle||q.terrain&&offroad)&&d2<(q.pad+margin)**2)avoiding=true;
   }
   if(emit&&i&&(cost!==previous||avoiding!==passing||offroad!==dirt||gently!==slow))append(lerp(a,b,i/samples));
   time+=cost*length/samples;
   previous=cost;passing=avoiding;dirt=offroad;slow=gently;
  }
  if(emit){
   append(b);
   seconds+=time;metres+=length;
  }
  return time;
 }
 nodes[0]={...points[0],time:0};
 if(nodes.length===1)nodes.push({time:0});
 Object.assign(nodes.at(-1),{x:end.x,z:end.z});
 const line=[nodes[0]];
 for(let i=0;i<nodes.length-1;){
  let j=min(nodes.length-1,i+36);
  while(j>i+1&&trace(nodes[i],nodes[j])>nodes[j].time-nodes[i].time+.015)j--;
  line.push(nodes[j]);i=j;
 }
 // Trim each bend with a quadratic arc when all chords are clear.
 const path=[line[0]];
 for(let i=1;i<line.length-1;i++){
  const a=line[i-1],b=line[i],c=line[i+1];
  const l=dist(a,b),r=dist(b,c),cut=min(walking?.7:5,l*.45,r*.45);
  const u=lerp(b,a,cut/l),v=lerp(b,c,cut/r);
  const arc=[u];
  for(let t=.2;t<1;t+=.2)arc.push(lerp(lerp(u,b,t),lerp(b,v,t),t));
  arc.push(v);
  if(arc.slice(1).every((p,j)=>Number.isFinite(trace(arc[j],p))))path.push(...arc);
  else path.push(b);
 }
 path.push(line.at(-1));
 // Rounding a bend can clip something. Somebody on foot who has to get there
 // takes the corners square instead, and then the grid itself.
 const whole=list=>{points.length=1;seconds=metres=0;return list.slice(1).every((p,i)=>Number.isFinite(trace(list[i],p,true)))};
 if(!whole(path)&&!(plain&&(whole(line)||whole(nodes))))return null;
 if(points.length<2)return null;
 const route={points,seconds,metres};
 if(!walking)route.clear=clearance(obstacles);
 return route;
}
// The open grid point nearest to a place squeezed in beside something, with a
// clear straight step between the two. Null when the place itself is blocked.
function doorstep(p,walking=false,extra=[]){
 if(!inside(p))return null;
 const {base,index,point,step,around,radius}=terrain(walking),k=index(p),c=point(k);
 const near=[...around(p.x,p.z,2,2),...extra.map(b=>({...b,pad:radius}))].filter(b=>dist(b,p)<b.rad+b.pad+2);
 const open=(q)=>near.every(b=>distanceSquared(q,b)>=(b.pad-.06)**2);
 if(!open(p))return null;
 if(base[k]&&near.every(b=>distanceSquared(c,b)>=b.pad**2))return p;
 let best=null,far=1.6;
 for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
  const q={x:c.x+i*step,z:c.z+j*step},d=dist(p,q);
  if(d>=far||!inside(q)||!base[index(q)]||!near.every(b=>distanceSquared(q,b)>=b.pad**2))continue;
  let clear=true;
  for(let t=.1;t<1&&clear;t+=.1)clear=open(lerp(p,q,t));
  if(clear){best=q;far=d}
 }
 return best;
}
return {planTrip,doorstep};
}

function surveyCity({walking,radius,stamp}){
 const {west,east,north,south}=driveBounds;
 const city=district('city');
 if(!walking){
  for(const b of city.segments){
   const {r,kind}=b.road;
   const speed=kind==='main'?main:kind==='avenue'?6.4:4.7;
   // Keep wheels on the asphalt and blend in the highway at either end.
   stamp({...b,x:b.x+cx,z:b.z+cz,d:r-.8},0,1/speed);
  }
  stamp(box(cx,cz,0,360,2.7),0,1/main);
  // The north/south through road bends inside town. Only its ends
  // extend in straight lines from the city survey to the test boundary.
  stamp(box(cx,cz-207,0,2,4),0,1/6.4);
  stamp(box(cx,cz+202,0,2,9),0,1/6.4);
 }
 for(const b of city.lots)stamp({...b,x:b.x+cx,z:b.z+cz},radius);
 const block=(x,z,r)=>stamp({...box(x,z,0,0,0),terrain:true},radius+r);
 block(cx+city.common.x,cz+city.common.z,5.3);
 for(const p of city.items)if(['tree','fir','pine'].includes(p.type))block(cx+p.x,cz+p.z,.48*p.scale);
 for(let i=floor((west-5)/TILE);i<=floor((east+5)/TILE);i++)
  for(let j=floor((north-5)/TILE);j<=floor((south+5)/TILE);j++)
   for(const p of regionChunk(i,j))if(['tree','fir','pine','rock'].includes(p.type))block(p.x,p.z,(p.type==='rock'?1:.48)*p.scale);
}
export const {planTrip}=driveArea(driveBounds,surveyCity);
