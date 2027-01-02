// What stands in the way around any place on the map, measured from the models
// that are drawn there. Nothing is listed by hand, so a new building or a new
// kind of tree is in the way as soon as it is on the map.
import {createKit} from './kit.js';
import {drawn} from './models.js';
import {scenery} from './scenery.js';
import {fleet,vehicleSizes} from './fleet.js';
import {TILE} from './valley.js';
import {regionChunk} from './wilds.js';
import {waterline,eachLink,groundRoads,settlements} from './region.js';
import {roadIndex} from './backroads.js';
import {byways} from './landmarks.js';
import {drives} from './lakeshore.js';
import {hillLinks,cabinLinks} from './mirror-shore.js';
import {district} from './districts.js';
import {standing} from './solids.js';

const {sin,cos,abs,min,max,hypot,floor,ceil,round,sqrt}=Math;
// Between the height of a kerb and the top of a cab.
const KERB=.3,HEAD=2.3,ROOF=9,GRAIN=.2;
const WOOD=new Set(['tree','pine','fir']);
// Lies flat, or is soft enough to drive over and walk through.
const SOFT=new Set(['flowers','grass','pebble','reed','fallow','litter']);
const shapes=new Map();

// The outline of a model at the height of a truck: cells with something solid
// in them, and cells with only a roof over them.
export function outline(...args){const work=measure(...args);for(;;){const {done,value}=work.next();if(done)return value}}
// The same, with a rest now and then, because a big building takes a while.
function* measure(type,variant=0,scale=1){
 const s=max(.3,round(scale*10)/10),id=type+':'+variant+':'+s;
 if(shapes.has(id))return shapes.get(id);
 const kit=createKit();drawn[type](kit,0,variant);
 yield;const geo=kit.finish(),p=geo.attributes.position.array,index=geo.index.array,cells=new Map();
 const put=(x,z,bit)=>{const k=round(x*s/GRAIN)*4096+round(z*s/GRAIN);cells.set(k,cells.get(k)|bit)};
 // Keep the part of a face between two heights.
 const clip=(face,level,sign)=>{
  const out=[];
  for(let i=0;i<face.length;i++){
   const a=face[i],b=face[(i+1)%face.length],u=(a[1]-level)*sign,v=(b[1]-level)*sign;
   if(u>=0)out.push(a);
   if(u>=0!==v>=0){const t=u/(u-v);out.push(a.map((n,k)=>n+(b[k]-n)*t))}
  }
  return out;
 };
 yield;
 for(let i=0;i<index.length;i+=3){
  if(i%6000===5997)yield;
  const face=[0,1,2].map(k=>{const j=index[i+k]*3;return [p[j],p[j+1],p[j+2]]});
  for(const [lo,hi,bit] of [[KERB/s,HEAD/s,1],[HEAD/s,ROOF/s,2]]){
   if(face.every(q=>q[1]<lo)||face.every(q=>q[1]>hi))continue;
   const part=clip(clip(face,lo,1),hi,-1);
   for(let j=1;j<part.length-1;j++){
    const [a,b,c]=[part[0],part[j],part[j+1]],far=max(hypot(b[0]-a[0],b[2]-a[2]),hypot(c[0]-a[0],c[2]-a[2]),hypot(c[0]-b[0],c[2]-b[2])),n=max(1,ceil(far*s/(GRAIN*.8)));
    // Seen from above a wall is a line, so its edges are all there is to it.
    if(abs((b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2]))*s<far*GRAIN*.3){
     for(const [d,e] of [[a,b],[b,c],[c,a]])for(let u=0;u<=n;u++)put(d[0]+(e[0]-d[0])*u/n,d[2]+(e[2]-d[2])*u/n,bit);continue;
    }
    for(let u=0;u<=n;u++)for(let v=0;v<=n-u;v++){const w=n-u-v;put((a[0]*w+b[0]*u+c[0]*v)/n,(a[2]*w+b[2]*u+c[2]*v)/n,bit)}
   }
  }
 }
 geo.dispose();
 const list=new Float32Array(cells.size*3);let n=0,rad=0;
 for(const [k,bits] of cells){const x=round(k/4096),z=k-x*4096;list[n++]=x*GRAIN;list[n++]=z*GRAIN;list[n++]=bits;rad=max(rad,hypot(x,z)*GRAIN)}
 const shape={list,rad};shapes.set(id,shape);return shape;
}

// Things that never move, by map square.
let built;
function still(i,j){
 if(!built){
  built=new Map();
  for(const p of scenery){
   if(p.vehicle||SOFT.has(p.type)||!drawn[p.type])continue;
   const k=floor(p.x/TILE)*16384+floor(p.z/TILE);
   if(!built.has(k))built.set(k,[]);built.get(k).push(p);
  }
 }
 return built.get(i*16384+j)??[];
}
// The largest buildings reach two squares past their own.
const SPREAD=3;

let lanes;
const towns=settlements.filter(p=>p.kind==='city'||p.kind==='town');
// Every road near a place, as {x,z,u,v,r,speed}. Speeds are the ones the
// Eastport cars keep to.
export function roadsNear(x,z,reach){
 lanes??=roadIndex([...eachLink,...groundRoads,...drives,...hillLinks,...cabinLinks]);
 const found=new Map(),add=([a,b,c,d,w=2],speed)=>{
  const dx=c-a,dz=d-b,t=max(0,min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz||1)));
  if(hypot(a+dx*t-x,b+dz*t-z)<reach+w)found.set([a,b,c,d].join(),{x:a,z:b,u:c,v:d,r:w,speed});
 };
 for(let i=floor((x-reach)/256);i<=floor((x+reach)/256);i++)for(let j=floor((z-reach)/256);j<=floor((z+reach)/256);j++){
  const at=[i*256+1,j*256+1];
  for(const l of lanes.at(...at))add(l,l[4]>3.2?30/3.6:l[4]>2?6.4:4.7);
  for(const l of byways.near(...at))add(l,4.7);
 }
 for(const p of towns)if(abs(x-p.x)<420&&abs(z-p.z)<420)for(const s of district(p.id).segments){
  const {r,kind}=s.road,h=s.w-.36;
  add([p.x+s.x-s.c*h,p.z+s.z+s.s*h,p.x+s.x+s.c*h,p.z+s.z-s.s*h,r],kind==='main'?30/3.6:kind==='avenue'?6.4:4.7);
 }
 return [...found.values()].filter(l=>l.r>1);
}

// A square of map around a place, as grids. wall is solid at the height of a
// person or a cab. shade is under a roof or a tree. room is how far each cell is
// from anything a vehicle can't go through, and berth the same for people.
// moved replaces parked vehicles that have gone somewhere else, extra adds
// solids {x,z,yaw,w,d} or {x,z,r}, gone leaves things out, and ground says where
// the ground itself is too rough or too wet. height is the ground's height in
// metres at any point. Ground steeper than a truck climbs is in its way, and
// ground too steep to walk up is in everybody's.
export const CELL=.25,CLIMB=.4,SCRAMBLE=.85;
const VERGE=3;
// Measuring a town for the first time takes a moment, so it can be spread over
// frames: step through survey(), or call surroundings() to have it at once.
export function surroundings(...args){const work=survey(...args);for(;;){const {done,value}=work.next();if(done)return value}}
export function* survey({x,z},reach=64,{moved=new Map(),extra=[],gone=()=>false,ground,height,wade=false}={}){
 const n=2*ceil(reach/CELL)+1,west=x-(n-1)/2*CELL,north=z-(n-1)/2*CELL;
 const wall=new Uint8Array(n*n),bar=new Uint8Array(n*n),shade=new Uint8Array(n*n);
 const col=v=>round((v-west)/CELL),row=v=>round((v-north)/CELL);
 const mark=(u,v,bits)=>{
  const i=col(u),j=row(v);if(i<0||j<0||i>=n||j>=n)return;
  const k=j*n+i;if(bits&1)wall[k]=bar[k]=1;if(bits&2){shade[k]=1;if(!(bits&4))bar[k]=1}
 };
 // A cell counts once any of it is touched.
 const disc=(p,r,bits)=>{r+=bits&1?.13:0;for(let u=-r;u<=r;u+=CELL)for(let v=-r;v<=r;v+=CELL)if(u*u+v*v<=r*r)mark(p.x+u,p.z+v,bits)};
 const slab=(p,w,d,bits=1)=>{
  w+=.06;d+=.06;const c=cos(p.yaw??0),s=sin(p.yaw??0),a=ceil(2*w/.2),b=ceil(2*d/.2);
  for(let i=0;i<=a;i++)for(let j=0;j<=b;j++){const u=-w+2*w*i/a,v=-d+2*d*j/b;mark(p.x+u*c+v*s,p.z-u*s+v*c,bits)}
 };
 function* model(p){
  // A truck fits under a broad crown. A conifer's skirt reaches the ground.
  if(p.type==='tree'){disc(p,2.3*p.scale,6);disc(p,.48*p.scale,1);return}
  if(WOOD.has(p.type)){disc(p,1.75*p.scale,6);disc(p,1.15*p.scale,1);return}
  // Stones are wider at the foot than where the bumper is.
  if(standing[p.type])disc(p,standing[p.type][0]*p.scale,1);
  const {list,rad}=yield* measure(p.type,p.visual??p.variant??0,p.scale??1);
  if(abs(p.x-x)>reach+rad||abs(p.z-z)>reach+rad)return;
  const c=cos(p.yaw??0),s=sin(p.yaw??0);
  for(let i=0;i<list.length;i+=3)mark(p.x+list[i]*c+list[i+1]*s,p.z-list[i]*s+list[i+1]*c,list[i+2]);
 }
 const i0=floor((x-reach)/TILE),i1=floor((x+reach)/TILE),j0=floor((z-reach)/TILE),j1=floor((z+reach)/TILE);
 for(let i=i0-SPREAD;i<=i1+SPREAD;i++)for(let j=j0-SPREAD;j<=j1+SPREAD;j++){
  for(const p of still(i,j))if(!gone(p))yield* model(p);
  if(i>=i0-1&&i<=i1+1&&j>=j0-1&&j<=j1+1)for(const p of regionChunk(i,j))if(!SOFT.has(p.type)&&!gone(p))yield* model(p);
  yield;
 }
 yield;
 const cars=[];
 for(const p of new Set([...fleet.vehicles,...moved.keys()])){
  if(gone(p))continue;
  const q=moved.get(p)??p;if(abs(q.x-x)>reach+8||abs(q.z-z)>reach+8)continue;
  const [w,d]=vehicleSizes[p.type];slab(q,w/2,d/2);cars.push({x:q.x,z:q.z,yaw:q.yaw,w:w/2,d:d/2});
 }
 for(const s of extra)s.r?disc(s,s.r,1):slab(s,s.w,s.d);
 // Roads, as seconds a metre, and how near the middle of one a cell is.
 const roads=roadsNear(x,z,reach*1.5),pace=new Float32Array(n*n),middle=new Float32Array(n*n).fill(9),lie=new Float32Array(n*n).fill(9),off=new Float32Array(n*n).fill(9);
 yield;
 for(const l of roads){
  const dx=l.u-l.x,dz=l.v-l.z,long=dx*dx+dz*dz||1;
  const r=l.r+VERGE,yaw=Math.atan2(dx,dz),a=max(0,col(min(l.x,l.u)-r)),b=min(n-1,col(max(l.x,l.u)+r)),c=max(0,row(min(l.z,l.v)-r)),d=min(n-1,row(max(l.z,l.v)+r));
  for(let j=c;j<=d;j++)for(let i=a;i<=b;i++){
   const u=west+i*CELL,v=north+j*CELL,t=max(0,min(1,((u-l.x)*dx+(v-l.z)*dz)/long)),gap=hypot(u-l.x-dx*t,v-l.z-dz*t),k=j*n+i;
   // Beside a road things stand square with it.
   if(gap>r)continue;
   if(gap-l.r<off[k]){off[k]=gap-l.r;lie[k]=yaw}
   if(gap>l.r)continue;
   pace[k]=max(pace[k],l.speed);middle[k]=min(middle[k],gap/l.r);
  }
 }
 yield;
 // Water, except where a road crosses it. The shore is smooth, so look every metre.
 for(let j=0;j<n;j+=4)for(let i=0;i<n;i+=4){
  if(!wade&&waterline(west+i*CELL,north+j*CELL)<1)for(let b=-2;b<2;b++)for(let a=-2;a<2;a++){const u=i+a,v=j+b,k=v*n+u;if(u>=0&&v>=0&&u<n&&v<n&&!pace[k])bar[k]=wall[k]=1}
 }
 // Dug or piled ground. A trench can be narrow, so look every half metre.
 if(ground)for(let j=0;j<n;j+=2){
  if(j%32===30)yield;
  for(let i=0;i<n;i+=2)if(ground(west+i*CELL,north+j*CELL))for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){const u=i+a,v=j+b;if(u>=0&&v>=0&&u<n&&v<n)bar[v*n+u]=1}
 }
 // How high the ground is, every metre, and how steep.
 const m=(n-1)/4+1,tall=height?new Float32Array(m*m):null,grade=new Float32Array(n*n);
 if(height){
  for(let j=0;j<m;j++){if(j%12===11)yield;for(let i=0;i<m;i++)tall[j*m+i]=height(west+i,north+j)}
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const u=min(m-2,i>>2),v=min(m-2,j>>2),p=(i-u*4)/4,q=(j-v*4)/4,h=v*m+u,a=tall[h],b=tall[h+1],c=tall[h+m],d=tall[h+m+1],k=j*n+i;
   const g=grade[k]=hypot((b-a)*(1-q)+(d-c)*q,(c-a)*(1-p)+(d-b)*p);
   if(g>CLIMB)bar[k]=1;if(g>SCRAMBLE)wall[k]=1;
  }
 }
 const up=(u,v)=>{
  if(!tall)return 0;
  u=max(0,min(m-1.001,u-west));v=max(0,min(m-1.001,v-north));const i=floor(u),j=floor(v),p=u-i,q=v-j,h=j*m+i;
  return (tall[h]*(1-p)+tall[h+1]*p)*(1-q)+(tall[h+m]*(1-p)+tall[h+m+1]*p)*q;
 };
 yield;const room=distance(bar,n);yield;const berth=distance(wall,n);
 return {x,z,n,west,north,reach,wall,bar,shade,pace,middle,lie,roads,cars,room,berth,grade,up,
  at:(u,v)=>{const i=col(u),j=row(v);return i<0||j<0||i>=n||j>=n?-1:j*n+i},point:k=>({x:west+k%n*CELL,z:north+floor(k/n)*CELL})};
}

// The same place with more in the way of a vehicle: ground about to be dug, a
// heap, or a machine standing there. Discs {x,z,r}.
export function without(land,discs){
 const bar=land.bar.slice(),{n,west,north}=land;
 for(const p of discs){
  const i0=max(0,ceil((p.x-p.r-west)/CELL)),i1=min(n-1,floor((p.x+p.r-west)/CELL)),j0=max(0,ceil((p.z-p.r-north)/CELL)),j1=min(n-1,floor((p.z+p.r-north)/CELL));
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++)if((west+i*CELL-p.x)**2+(north+j*CELL-p.z)**2<=p.r*p.r)bar[j*n+i]=1;
 }
 return {...land,bar,room:distance(bar,n)};
}

// Metres from every cell to the nearest marked one, exact to the cell.
function distance(grid,n){
 const INF=1e9,f=new Float64Array(n),out=new Float32Array(n*n),v=new Int32Array(n),z=new Float64Array(n+1),cols=new Float32Array(n*n);
 const pass=(get,set)=>{
  for(let q=0;q<n;q++)f[q]=get(q);
  let k=0;v[0]=0;z[0]=-INF;z[1]=INF;
  for(let q=1;q<n;q++){
   let s;
   do{const p=v[k];s=((f[q]+q*q)-(f[p]+p*p))/(2*q-2*p)}while(s<=z[k]&&--k>=0);
   k++;v[k]=q;z[k]=s;z[k+1]=INF;
  }
  k=0;for(let q=0;q<n;q++){while(z[k+1]<q)k++;const d=q-v[k];set(q,d*d+f[v[k]])}
 };
 for(let i=0;i<n;i++)pass(j=>grid[j*n+i]?0:1e6,(j,d)=>{cols[j*n+i]=d});
 for(let j=0;j<n;j++)pass(i=>cols[j*n+i],(i,d)=>{out[j*n+i]=sqrt(d)*CELL});
 return out;
}
