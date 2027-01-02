// The natural shape of the land, in metres, anywhere on the map. It is worked
// out from the same masks that paint the atlas, so it is never saved. What the
// player digs or piles comes on top of it. See lay.js and docs/land.md.
//
// Four layers, each simple by itself:
//  1. Broad country, kilometres across: ranges, downs and river valleys.
//  2. Hills you can see from the street, worn flat along roads.
//  3. Level pads, so every town, yard and building stands on even ground.
//  4. Beds and banks for the river, the lakes and the sea.
import {climate,noise,mountains} from './relief.js';
import {channel,bank,coast,lakes,waterline,eachLink,groundRoads,settlements,sites,nearCamp,tracks} from './region.js';
import {plots,byways,wheelRuts} from './landmarks.js';
import {scenery} from './scenery.js';
import {vehicleShadows} from './fleet.js';
import {drives} from './lakeshore.js';
import {cabinLinks,hillLinks} from './mirror-shore.js';

const {min,max,abs,hypot,floor,ceil,sqrt,sin,cos}=Math;
const ease=(a,b,v)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*t;

// Height of the water surface. The river falls gently from north to south and
// each lake it runs through is level. The sea is zero.
const falls=[[-72000,96],[-37600,62],[-18200,62],[0,44],[29900,20],[38700,20],[50350,13],[76000,.6],[82000,0]];
function runs(z){
 let i=1;while(i<falls.length-1&&z>falls[i][0])i++;
 const [a,h]=falls[i-1],[b,k]=falls[i];return mix(h,k,min(1,max(0,(z-a)/(b-a))));
}
// The coast and the river depend only on z, and ground is mostly asked for a
// row at a time, so remember the last answer.
const once=f=>{let at=NaN,v=0;return z=>z===at?v:(v=f(at=z))};
const coastAt=once(coast),channelAt=once(channel),bankAt=once(bank),runsAt=once(runs);
const spread=(x,z)=>runsAt(z)*(1-ease(-9000,-1200,x-coastAt(z)));
// The river winds toward the coast and back again on its way down, so near the
// sea it keeps its own level: never higher than it was upstream.
const FALL=60,START=-72000,own=[];
for(let z=START,h=Infinity;z<=82000;z+=FALL)own.push(h=min(h,spread(channel(z),z)));
const ownAt=once(z=>{const u=min(own.length-1.001,max(0,(z-START)/FALL)),i=floor(u);return mix(own[i],own[i+1],u-i)});
export function waterLevel(x,z){
 const far=x-coastAt(z),h=spread(x,z);if(far<-12000||far>0)return h;
 const k=1-ease(60,1500,abs(x-channelAt(z))-bankAt(z));return k>0?mix(h,ownAt(z),k):h;
}

// Broad country, on a coarse lattice that is filled in as it is visited.
const STEP=240,coarse=new Map(),mask=new Float32Array(8);
function country(i,j){
 const id=(i+1000)*4096+j+1000;let c=coarse.get(id);
 if(c)return c;
 const x=i*STEP,z=j*STEP,km=.001;
 climate(x*km,z*km,mask,0);
 const [m,trees,desert,valley,p,q,r,meadow]=mask;
 const ridge=m>.001?m*mountains(x*km,z*km,p,q,r):0;
 const downs=max(0,11+13*meadow+5*q+3*r)*(1-.5*valley);
 // Nothing rises straight out of the water.
 const shore=max(0,waterline(x,z)),away=ease(20,2600,shore);
 c=[1.5+away*(downs+ridge*6.4),.72+.28*ease(0,700,shore)+.9*min(1,m*1.25)+.25*trees,min(1,m*1.3),desert];
 if(coarse.size>60000)coarse.clear();
 coarse.set(id,c);return c;
}
const w0=new Float64Array(4),w1=new Float64Array(4);
function spline(t,w){
 const s=1-t;w[0]=s*s*s/6;w[1]=(3*t*t*t-6*t*t+4)/6;w[2]=(3*s*s*s-6*s*s+4)/6;w[3]=t*t*t/6;
}
const broad=new Float64Array(4);
function lattice(x,z){
 const u=x/STEP,v=z/STEP,i=floor(u),j=floor(v);spline(u-i,w0);spline(v-j,w1);
 broad[0]=broad[1]=broad[2]=broad[3]=0;
 for(let b=0;b<4;b++)for(let a=0;a<4;a++){
  const c=country(i+a-1,j+b-1),w=w0[a]*w1[b];
  broad[0]+=c[0]*w;broad[1]+=c[1]*w;broad[2]+=c[2]*w;broad[3]+=c[3]*w;
 }
}
// Hills within sight, in metres either side of the broad lie.
function hills(x,z,rough,rock,sand){
 const a=noise(x/210+3.1,z/210-7.7),b=noise(x/83-z/260+11,z/83+x/260),c=noise(x/31+5,z/31+x/90);
 let h=13*a+4.4*b+.5*c;
 if(rock>.01){
  const e=1-abs(noise(x/170-9,z/150+x/400)),f=1-abs(noise(x/62+z/140,z/58-4));
  h+=rock*(11*(e*e-.5)+3.2*(f*f-.5));
 }
 if(sand>.01){
  const d=sin(z/17+2.6*a+1.7*b+x/90);
  h=mix(h,10*a+3*b+1.5*(d-.3*cos(2*z/17+5.2*a+3.4*b)),sand);
 }
 // Banks with a top and a foot, where one level of ground gives way to the next.
 const e=noise(x/150-21.3,z/150+4.4)+.14*b,f=noise(x/97+z/300+40,z/97-13);
 const banks=(1-.7*sand)*(1-.45*rock)*(6.4*(ease(-.05,.05,e)-.5)*ease(.02,.2,abs(a)+.1)+3.6*(ease(-.056,.056,f-.18)-.3));
 // Round knolls to walk over, and crooked gullies that drain between them.
 const k=ease(.24,.62,noise(x/47-z/190+63,z/47+29));
 const g=1-min(1,abs(noise(x/118+z/260-52,z/118+18)+.22*c)/.18);
 h+=(1-sand)*(3.6*k*(1-.5*rock)-2.6*g*g*(3-2*g)*ease(-.15,.3,noise(x/260+71,z/260)));
 // Hills grow taller in the mountains. Their banks don't grow steeper.
 return h*rough+banks*min(1,rough);
}

// Roads, in cells, with how far their levelling reaches.
const CELL=128,cellOf=v=>floor(v/CELL),idOf=(i,j)=>(i+2000)*4096+j+2000;
const REACH=46,ways=new Map(),none=[];
function pave(list,track){
 for(const [x,z,u,v,w=1.2] of list){
  const n=max(1,ceil(hypot(u-x,v-z)/CELL)),r=w+1.6+REACH,link=[x,z,u,v,w+1.6,track,min(x,u)-r,max(x,u)+r,min(z,v)-r,max(z,v)+r];
  for(let k=0;k<n;k++){
   const a=mix(x,u,k/n),b=mix(z,v,k/n),c=mix(x,u,(k+1)/n),d=mix(z,v,(k+1)/n);
   for(let i=cellOf(min(a,c)-REACH);i<=cellOf(max(a,c)+REACH);i++)for(let j=cellOf(min(b,d)-REACH);j<=cellOf(max(b,d)+REACH);j++){
    const id=idOf(i,j);let l=ways.get(id);if(!l)ways.set(id,l=[]);if(l.at(-1)!==link)l.push(link);
   }
  }
 }
}
pave(eachLink,0);pave(groundRoads,0);pave(drives,0);pave(cabinLinks,0);pave(hillLinks,0);
for(const r of byways.roads)for(let i=1;i<r.path.length;i++)pave([[...r.path[i-1],...r.path[i],r.foot?.7:1.5]],r.foot?.55:.3);
pave(wheelRuts.segments,.3);
// How much of the hills is left here: none on a highway, all of it well away.
function wild(x,z){
 let keep=1;
 const list=ways.get(idOf(cellOf(x),cellOf(z)))??none;
 for(let i=0;i<list.length;i++){
  const l=list[i];if(x<=l[6]||x>=l[7]||z<=l[8]||z>=l[9])continue;
  const a=l[0],b=l[1],c=l[2],d=l[3],w=l[4],track=l[5],u=c-a,v=d-b,t=min(1,max(0,((x-a)*u+(z-b)*v)/(u*u+v*v||1))),dx=x-a-u*t,dz=z-b-v*t,q=dx*dx+dz*dz;
  if(q>=(w+REACH)**2)continue;
  const far=(sqrt(q)-w)/REACH,k=far<=0?0:far*far*(3-2*far);
  keep*=track+(1-track)*k;if(keep<1e-4)return 0;
 }
 return keep;
}
// Hollows flatten out as they near the height of the water table.
const open=(x,z)=>{
 lattice(x,z);const h=broad[0]+hills(x,z,broad[1],broad[2],broad[3])*wild(x,z)-.7,k=2.2;
 return waterLevel(x,z)+.7+(h>20?h:k*Math.log1p(Math.exp(h/k)));
};

// How rocky and how sandy the country is here, from 0 to 1.
export function ground(x,z){lattice(x,z);return {rock:broad[2],sand:broad[3]}}

// Level ground. Each pad is a rectangle with a margin over which it meets the
// land around it. Pads that touch share one level.
const pads=[],padCells=new Map();
function pad(x,z,w,d,soft,yaw=0,wet=false){pads.push({x,z,w,d,soft,c:cos(yaw),s:sin(yaw),wet,root:null})}
for(const p of settlements)p.kind==='city'?pad(p.x,p.z,345,262,420):p.kind==='town'?pad(p.x,p.z,200,178,300):pad(p.x,p.z,104,100,170);
pad(0,0,84,84,150);
const park=nearCamp.find(p=>p.id==='park');pad(park.x,park.z,park.width/2+8,park.depth/2+8,110);
pad(sites.mine.x,sites.mine.z,64,58,120);
for(const p of plots){
 const wet=['span','dam','runner','cabin','landing','estate','port'].includes(p.kind);
 pad(p.x,p.z,p.w/2+3,p.d/2+3,max(36,min(180,hypot(p.w,p.d)*.5)),p.yaw,wet);
}
// Everything built on its own, such as a burnt shack up a dirt road.
const inPad=(x,z,r)=>pads.some(p=>{const u=x-p.x,v=z-p.z;return abs(u*p.c-v*p.s)<p.w-r&&abs(u*p.s+v*p.c)<p.d-r});
for(const p of scenery){
 if(p.site&&!p.site.startsWith('spur')||['tree','pine','fir','bush','flowers','rock','drybrush'].includes(p.type))continue;
 if(vehicleShadows[p.type]&&!['excavator','bulldozer','dumpTruck'].includes(p.type))continue;
 if(!inPad(p.x,p.z,4))pad(p.x,p.z,5.6*p.scale,5.6*p.scale,16,p.yaw);
}
{
 const find=p=>{while(p.root)p=p.root;return p},big=pads.filter(p=>p.soft>=36);
 for(let i=0;i<big.length;i++)for(let j=0;j<i;j++){
  const p=big[i],q=big[j],gap=hypot(p.x-q.x,p.z-q.z)-hypot(p.w,p.d)-hypot(q.w,q.d);
  if(gap<24){const a=find(p),b=find(q);if(a!==b)a.root=b}
 }
 for(const p of pads)if(!p.root)p.level=p.wet||waterline(p.x,p.z)<14?waterLevel(p.x,p.z)+.5:p.soft<20?open(p.x,p.z):(lattice(p.x,p.z),waterLevel(p.x,p.z)+broad[0]);
 for(const p of pads){p.level=find(p).level;
  const r=hypot(p.w,p.d)+p.soft;
  for(let i=cellOf(p.x-r);i<=cellOf(p.x+r);i++)for(let j=cellOf(p.z-r);j<=cellOf(p.z+r);j++){
   const id=idOf(i,j);let l=padCells.get(id);if(!l)padCells.set(id,l=[]);l.push(p);
  }
 }
}
function levelled(x,z){
 const list=padCells.get(idOf(cellOf(x),cellOf(z)));if(!list)return open(x,z);
 let sum=0,total=0,most=0;
 for(const p of list){
  const dx=x-p.x,dz=z-p.z,u=max(0,abs(dx*p.c-dz*p.s)-p.w),v=max(0,abs(dx*p.s+dz*p.c)-p.d);
  if(u>=p.soft||v>=p.soft)continue;
  const d=hypot(u,v)/p.soft;if(d>=1)continue;
  const k=1-d*d*(3-2*d),w=k*k/(1.0001-k);
  sum+=w*p.level;total+=w;most=1-(1-most)*(1-k);
 }
 // In the middle of a pad the hills make no difference, so leave them out.
 return most===1?sum/total:total?mix(open(x,z),sum/total,most):open(x,z);
}

// Where the country is too steep for a road, the road is cut into the hill on
// the way up and banked out from it on the way down, so that it never climbs
// faster than GRADE. Only this one, over the mountains west of Northpine.
const GRADE=.078,NOTCH=20,notches=new Map();
for(const path of [tracks[25]]){
 const line=[];let run=0;
 for(let j=1;j<path.length;j++){
  const [x,z]=path[j-1],[u,v]=path[j],l=hypot(u-x,v-z),n=max(1,ceil(l/NOTCH));
  for(let k=0;k<n;k++){const a=mix(x,u,k/n),b=mix(z,v,k/n);line.push({x:a,z:b,s:run+l*k/n,h:levelled(a,b)})}
  run+=l;
 }
 // Halfway between the highest and the lowest road that is gentle enough.
 const bound=(pick,way)=>{
  const o=line.map(p=>p.h),n=o.length,step=k=>way*GRADE*(line[k].s-line[k-1].s);
  for(let k=1;k<n;k++)o[k]=pick(o[k],o[k-1]+step(k));
  for(let k=n-2;k>=0;k--)o[k]=pick(o[k],o[k+1]+step(k+1));
  return o;
 };
 const low=bound(min,1),high=bound(max,-1);
 line.forEach((p,k)=>{p.by=(low[k]+high[k])/2-p.h});
 line.forEach((p,k)=>{
  // Its slopes run out further the deeper it goes.
  if(!line.slice(max(0,k-5),k+6).some(q=>abs(q.by)>.05))return;
  p.wide=max(55,3.4*abs(p.by));
  for(let i=cellOf(p.x-p.wide-8);i<=cellOf(p.x+p.wide+8);i++)for(let j=cellOf(p.z-p.wide-8);j<=cellOf(p.z+p.wide+8);j++){
   const id=idOf(i,j);let l=notches.get(id);if(!l)notches.set(id,l=[]);l.push(p);
  }
 });
}
function notch(x,z){
 const list=notches.get(idOf(cellOf(x),cellOf(z)));if(!list)return 0;
 let sum=0,total=0,rest=1;
 for(const p of list){
  const r=hypot(x-p.x,z-p.z),d=max(0,r-8)/p.wide;if(d>=1)continue;
  // Shared out among the nearest few, so the road has no steps along it.
  const k=1-d*d*(3-2*d),w=k*Math.exp(-r*r/900);sum+=w*p.by;total+=w;rest*=1-k;
 }
 return total?sum/total*(1-rest):0;
}

// Signed distance to the nearest water's edge in true metres, and how deep
// that water gets. Negative is wet.
const edge={d:0,deep:0};
function shoreline(x,z){
 let d=coastAt(z)-x,deep=7;
 if(d<4000)d/=hypot(1,(coast(z+4)-coast(z-4))/8);
 if(z<76100){
  const c=channelAt(z),b=bankAt(z),slant=abs(x-c)<b+400?hypot(1,(channel(z+3)-channel(z-3))/6):1;
  const r=(abs(x-c)-b)/slant;
  if(r<d){d=r;deep=min(3.4,.5+b*.1)}
 }
 for(const l of lakes)if(abs(x-l.x)<l.w*1.65&&abs(z-l.z)<l.h*1.65){
  // Radial distance to the edge, straightened by its slope.
  const e=lakeGap(l,x,z);if(e<d){d=e;deep=6}
 }
 edge.d=d;edge.deep=deep;return edge;
}
function lakeGap(l,x,z){
 const f=(x,z)=>{const dx=(x-l.x)/l.w,dz=(z-l.z)/l.h;const t=Math.atan2(dz,dx);return hypot(dx,dz)-(1+.135*cos(3*t+.9)+.068*sin(5*t)+.034*cos(9*t)+.015*sin(21*t)+.008*sin(57*t))};
 const v=f(x,z);if(abs(v)>.1)return v*l.h;
 return v/max(1e-7,hypot(f(x+2,z)-f(x-2,z),f(x,z+2)-f(x,z-2))/4);
}
export const shore=(x,z)=>{const {d,deep}=shoreline(x,z);return {d,deep}};

export function land(x,z){
 const {d,deep}=shoreline(x,z),level=waterLevel(x,z);
 if(d<=0)return level-.04-deep*bedShape(-d/(deep*2.6));
 let h=levelled(x,z)+notch(x,z);
 // A low bank meets the water, steeper where the land behind is high.
 if(d<70){
  const top=level+.06+.5*ease(0,1.6,d)+d*.012;
  h=mix(min(h,top),max(h,level+.56),ease(1.2,70,d)**.7);
 }
 return h;
}
const bedShape=t=>t>=1?1:1-(1-t)*(1-t);
// Where a pier, a bridge or anybody crossing one stands. Never the river bed.
export function footing(x,z){const {d}=shoreline(x,z);return d<.8?waterLevel(x,z)+.5:land(x,z)}
// Ground under the river, or open water?
export const wet=(x,z)=>shoreline(x,z).d<0;
// Rise over run along each axis.
export function slopeAt(x,z,e=1){return {x:(land(x+e,z)-land(x-e,z))/(2*e),z:(land(x,z+e)-land(x,z-e))/(2*e)}}
