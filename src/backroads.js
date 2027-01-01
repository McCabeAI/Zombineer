// Minor lanes are surveyed once per world. They never become atlas destinations.
// Distances, widths, clearance checks and painting all use the same centreline.
import {rng} from './valley.js';
import {byLink,eachLink,extent,settlements,tracks,waterline,sites} from './region.js';
import {biome} from './relief.js';
import {hillDrive,hillLinks,cabinLinks} from './mirror-shore.js';
import {drives} from './lakeshore.js';
import {groundDetail} from './sand-track.js';

const {min,max,hypot,cos,sin,PI,ceil,floor,atan2}=Math;
const cell=x=>floor(x/256);
const key=(i,j)=>i*1024+j;
const gap=([x,z],[u,v])=>hypot(x-u,z-v);
const point=([x,z],[u,v],t)=>[x+(u-x)*t,z+(v-z)*t];

// Put segments in each cell they touch, including a margin for nearby trees.
// Long highway links are subdivided for indexing, never for the road topology.
export function roadIndex(links=[]){
 const cells=new Map(),empty=[];
 function put(link){
  const [x,z,u,v]=link,n=ceil(hypot(u-x,v-z)/256);
  for(let j=0;j<n;j++){
   const a=x+(u-x)*j/n,b=z+(v-z)*j/n,c=x+(u-x)*(j+1)/n,d=z+(v-z)*(j+1)/n;
   for(let i=cell(min(a,c)-40);i<=cell(max(a,c)+40);i++)
    for(let k=cell(min(b,d)-40);k<=cell(max(b,d)+40);k++){
     const id=key(i,k);
     if(!cells.has(id))cells.set(id,[]);
     const list=cells.get(id);
     if(list.at(-1)!==link)list.push(link);
    }
  }
 }
 for(const link of links)put(link);
 return {put,at:(x,z)=>cells.get(key(cell(x),cell(z)))||empty};
}

// Smooth long bends with smaller, uneven turns. The ends of a through path
// stay exactly on the two roads it joins. Walking trails follow tighter bends.
function wander(a,b,foot,random,bow=0){
 const d=gap(a,b),n=ceil((d+Math.abs(bow))/(foot?12:22));
 const dx=(b[0]-a[0])/d,dz=(b[1]-a[1])/d;
 const phase=random()*PI*2,sign=random()<.5?-1:1;
 const path=[a];
 for(let i=1;i<n;i++){
  const t=i/n,s=t*d,[x,z]=point(a,b,t);
  const bend=bow*sin(PI*t)+sign*min(105,d*.13)*sin(2*PI*t);
  const drift=sin(s/57+phase)*min(17,d*.045)+sin(s/22)*4+(foot?sin(s/7+phase)*1.7:0);
  const offset=bend+drift*min(1,s/64,(d-s)/64);
  path.push([x-dz*offset,z+dx*offset]);
 }
 path.push(b);
 return path;
}

export function makeBackroads(plots,ruts,seed=80492){
 const random=rng(seed),roads=[],buildings=[],remote=[];
 const existing=roadIndex(),minor=roadIndex();
 for(const link of [...eachLink,...drives,...cabinLinks,...hillLinks,...ruts.segments])existing.put(link);
 const avoid=[...plots.map(p=>[p.x,p.z,hypot(p.width,p.depth)/2+75]),
  ...[...settlements,sites.mine,sites.camp].map(p=>[p.x,p.z,p.kind==='village'?155:320])];
 function lay(path,foot,hidden,parent=-1,returns=false){
  const start=path[0],end=path.at(-1),width=foot?.68:1.98;
  const depth=parent<0?0:roads[parent].depth+1;
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity;
  for(const [x,z] of path){
   x0=min(x,x0);x1=max(x,x1);z0=min(z,z0);z1=max(z,z1);
   if(x<extent.west+60||x>extent.east-60||z<extent.north+60||z>extent.south-60||waterline(x,z)<100)return;
   if(hypot(x-start[0],z-start[1])<40||returns&&hypot(x-end[0],z-end[1])<40)continue;
   if(byLink(x,z,existing.at(x,z),19)||byLink(x,z,minor.at(x,z),19))return;
  }
  for(const [x,z,r] of avoid){
   if(x<x0-r||x>x1+r||z<z0-r||z>z1+r)continue;
   if(path.some(([u,v])=>(x-u)**2+(z-v)**2<r*r))return;
  }
  const index=roads.length;
  const road={path,foot,hidden,parent,depth,returns,x0,x1,z0,z1};
  roads.push(road);
  for(let j=1;j<path.length;j++)minor.put([...path[j-1],...path[j],width]);
  if(!returns&&random()<.79){
   const [u,v]=path.at(-2),dx=end[0]-u,dz=end[1]-v;
   const yaw=atan2(-dx,-dz),x=end[0]-5.5*sin(yaw),z=end[1]-5.5*cos(yaw);
   const item={x,z,yaw,type:'burnout',variant:floor(random()*4),scale:1,site:'spur-'+index,unlisted:true};
   buildings.push(item);
   road.building=item;
   // Reserve the foundation as a short strip aligned with the last turn.
   minor.put([x-2*cos(yaw),z+2*sin(yaw),x+2*cos(yaw),z-2*sin(yaw),7.65]);
   if(foot&&depth>=2&&hypot(x,z)>40000&&biome(x,z)==='forest'&&
     !byLink(x,z,eachLink,900)&&Math.abs(yaw)<1.12)remote.push(item);
  }
  return index;
 }
 function branch(a,b,foot,hidden,parent=-1){
  const angle=atan2(b[1]-a[1],b[0]-a[0])+(random()<.5?-1:1)*(1.16+random()*.8);
  const d=parent<0?190+random()**2*1410:110+random()*670;
  const end=[a[0]+cos(angle)*d,a[1]+sin(angle)*d];
  return lay(wander(a,end,foot,random),foot,hidden||foot,parent);
 }
 function fork(index,levels){
  const {path,hidden,foot}=roads[index];
  const j=floor((.36+.43*random())*(path.length-1));
  const child=branch(path[j],path[j+1],foot||levels===1||random()<.48,hidden,index);
  if(child!==undefined&&levels>1)fork(child,levels-1);
 }
 // A few old cut-throughs between different roads in the same district.
 for(const [a,b] of [
  [[-35500,-17000],[-26500,-24800]],[[14300,5210],[12300,17300]],
  [[29100,-3600],[17200,-8300]],[[46600,17100],[37500,21300]],
  [[34000,42700],[27600,45300]],[[22700,-30100],[39500,-29100]]
 ]){
  if([a,b].every(([x,z])=>byLink(x,z,eachLink,0)))
   lay(wander(a,b,false,random,950),false,false,-1,true);
 }
 // Space turnoffs along travelled distance, independent of how finely the
 // parent road was sampled. Give the faint, long drives their own false turns.
 for(const route of [...tracks,hillDrive,ruts.points]){
  const hidden=route===hillDrive||route===ruts.points;
  let next=280+random()*870;
  for(let i=1;i<route.length;i++){
   const a=route[i-1],b=route[i],len=gap(a,b);
   while(next<len){
    const pos=point(a,b,next/len);
    const woods=biome(...pos)==='forest';
    const foot=random()<(woods?.4:.25);
    const left=len-next;
    next+=(hidden||woods?640:1120)+random()*(hidden||woods?1460:2560);
    let id;
    if(left>1280&&random()<.24){
     const d=700+random()*min(left-800,2050);
     const end=point(pos,b,d/left),bow=d*(.23+random()*.35)*(random()<.5?1:-1);
     id=lay(wander(pos,end,foot,random,bow),foot,hidden||foot,-1,true);
     next+=d;
    }else id=branch(pos,b,foot,hidden);
    if(id!==undefined&&random()<(woods?.83:.48))fork(id,woods||random()<.42?2:1);
   }
   next-=len;
  }
 }
 // Choose only after all paths exist. No branch in the survey advertises
 // a reward. A saved world seed keeps the same unopened reserve on reload.
 if(remote.length){
  const house=remote[floor(rng(seed^0x317a)()*remote.length)];
  house.type='hillside';house.variant=0;
  house.reserve={condition:'untouched',supplies:'abundant'};
 }
 return {roads,buildings,near:minor.at};
}

// Gravel shows up locally; the much narrower footpaths and private forks
// only appear at ground scale. Reuse the same tangents for both wheel ruts.
export function paintBackroads(g,box,s,roads){
 if(s<.045)return;
 const close=s>=groundDetail;
 g.save();g.lineJoin='round';g.lineCap='round';
 for(const {path,foot,hidden,x0,x1,z0,z1,returns,building} of roads){
  if(hidden&&!close||x0>box.x1+10||x1<box.x0-10||z0>box.z1+10||z1<box.z0-10)continue;
  g.beginPath();
  for(const [x,z] of path)g.lineTo(x,z);
  function stroke(width,color){g.strokeStyle=color;g.lineWidth=width;g.stroke()}
  if(!close){
   stroke(max(1.5/s,4.25),'#5a422e91');stroke(max(.9/s,3.7),'#eac286da');
   continue;
  }
  if(foot){
   stroke(1.64,'#6d55253c');stroke(1.19,'#b18a588f');stroke(.71,'#f4cf897d');
  }else{
   stroke(4.38,'#66533b74');stroke(3.93,'#bb945ee3');stroke(3.15,'#cead79c4');
   stroke(.72,'#8393486e');
   for(const side of [-.92,.92]){
    g.beginPath();
    for(let j=0;j<path.length;j++){
     const [x,z]=path[j],[a,b]=path[j-1]||path[j],[u,v]=path[j+1]||path[j];
     const r=side/hypot(u-a,v-b);
     g.lineTo(x+(b-v)*r,z+(u-a)*r);
    }
    stroke(.63,'#8763439e');stroke(.32,'#f8d895a0');
   }
  }
  // At a disused end, patches of grass have grown through the last bend.
  if(!building&&!returns){
   const [x,z]=path.at(-1),[u,v]=path.at(-2);
   for(let i=0;i<9;i++){
    const t=i/10;
    g.beginPath();g.ellipse(x+(u-x)*t,z+(v-z)*t,foot?.75:2,1.29,i,0,2*PI);
    g.fillStyle='#76893948';g.fill();
   }
  }
 }
 g.restore();
}
