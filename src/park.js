// Where a crew leaves its vehicle, anywhere on the map. Nothing here knows any
// place by name. It gets the work, the ground around it (map-solids.js) and
// where the vehicle comes from, tries every spot that fits, and prices each in
// seconds: driving there and away again, everybody's walk, and carrying things
// to and from the tailgate. The cheapest wins. So crews back in when the load
// is heavy, tuck in at the kerb in a street and walk further from a place that is
// hard to get out of, without being told to.
import {CELL} from './map-solids.js';
import {vehicleSizes} from './fleet.js';
import {journey} from './drive-motion.js';
import {best} from './crew-choice.js';
import {WALK} from './pace.js';
const {sin,cos,PI,abs,min,max,hypot,floor,ceil,round,atan2,acos,sqrt}=Math;
const TAU=2*PI,turnBy=a=>atan2(sin(a),cos(a));
export const ahead=(p,f,s=0)=>({x:p.x+f*sin(p.yaw)+s*cos(p.yaw),z:p.z+f*cos(p.yaw)-s*sin(p.yaw)});

// The tightest turn the truck makes, and how fast it goes off the road and
// backwards, in metres and metres a second. The same as the tree crew's.
export const TURN=5,ROUGH=2.1,BACK=2.1;
const GAP=.16,TIGHT=.12,NOSE=.17,LEAN=.11,LONG=90000,PERSON=.48,SHIFT=3;

// A vehicle as a row of circles, so one look at the room map checks each.
function body(type){
 const [w,d]=vehicleSizes[type],n=ceil(d/w*1.6),half=w/2,step=d/n;
 return {w:half,d:d/2,r:hypot(half,step/2),spots:Array.from({length:n},(_,i)=>-d/2+step*(i+.5))};
}
const fits=(land,b,p,gap=b.gap??GAP)=>{
 const s=sin(p.yaw),c=cos(p.yaw);
 for(const f of b.spots){const k=land.at(p.x+f*s,p.z+f*c);if(k<0||land.room[k]<b.r+gap+.05)return false}
 return true;
};
// In a tight place, the whole drive is looked at again corner by corner.
const square=(land,b,p)=>{
 const s=sin(p.yaw),c=cos(p.yaw),w=b.w+.03,d=b.d+.03;
 for(let i=0;i<=24;i++)for(const [u,v] of [[w,-d+i*d/12],[-w,-d+i*d/12],[-w+i*w/12,d],[-w+i*w/12,-d]]){const k=land.at(p.x+u*c+v*s,p.z-u*s+v*c);if(k<0||land.bar[k])return false}
 return true;
};
const clean=(land,b,runs)=>runs.every(({line})=>line.every((p,i)=>{
 if(!i)return square(land,b,p);
 const q=line[i-1],n=ceil(hypot(p.x-q.x,p.z-q.z)/.12);
 for(let j=1;j<=n;j++)if(!square(land,b,{x:q.x+(p.x-q.x)*j/n,z:q.z+(p.z-q.z)*j/n,yaw:q.yaw+turnBy(p.yaw-q.yaw)*j/n}))return false;
 return true;
}));

// Cheapest seconds from some cells to every other. step is in cells of the map.
function spread(land,step,from,price){
 const m=floor((land.n-1)/step)+1,cost=new Float64Array(m*m).fill(Infinity),heap=[],cell=(i,j)=>j*step*land.n+i*step;
 const push=(v,k)=>{let i=heap.length;heap.push(0);while(i){const p=(i-1)>>1;if(heap[p][0]<=v)break;heap[i]=heap[p];i=p}heap[i]=[v,k]};
 const pop=()=>{const top=heap[0],last=heap.pop(),n=heap.length;if(n){let i=0;for(let j=1;j<n;j=2*i+1){if(j+1<n&&heap[j+1][0]<heap[j][0])j++;if(heap[j][0]>=last[0])break;heap[i]=heap[j];i=j}heap[i]=last}return top};
 const each=new Float32Array(m*m);for(let j=0;j<m;j++)for(let i=0;i<m;i++)each[j*m+i]=price(cell(i,j));
 const index=p=>{const i=round((p.x-land.west)/CELL/step),j=round((p.z-land.north)/CELL/step);return i<0||j<0||i>=m||j>=m?-1:j*m+i};
 for(const p of from){const k=index(p),v=p.cost??0;if(k>=0&&each[k]<Infinity&&v<cost[k]){cost[k]=v;push(v,k)}}
 while(heap.length){
  const [v,k]=pop();if(v>cost[k])continue;
  const i=k%m,j=floor(k/m);
  for(let b=-1;b<2;b++)for(let a=-1;a<2;a++){
   if(!a&&!b||i+a<0||j+b<0||i+a>=m||j+b>=m)continue;
   const q=k+b*m+a;if(each[q]===Infinity||a&&b&&(each[k+a]===Infinity||each[k+b*m]===Infinity))continue;
   const u=v+(a&&b?1.4142:1)*step*CELL*(each[k]+each[q])/2;
   if(u<cost[q]-1e-4){cost[q]=u;push(u,q)}
  }
 }
 // Which way it gets cheaper, for a truck following it.
 const slope=p=>{
  const k=index(p);let low=cost[k],to=null;const i=k%m,j=floor(k/m);
  for(let b=-3;b<4;b++)for(let a=-3;a<4;a++){const u=i+a,v=j+b;if(u<0||v<0||u>=m||v>=m)continue;const c=cost[v*m+u];if(c<low){low=c;to=[a,b]}}
  return to?atan2(...to):null;
 };
 return {cost,index,slope,at:p=>{const k=index(p);return k<0?Infinity:cost[k]}};
}

// The shortest way forwards between two poses for something that turns in
// circles: an arc, a straight or a third arc, and another arc.
function dubins(a,b,r=TURN){
 const dx=b.x-a.x,dz=b.z-a.z,D=hypot(dx,dz)/r,th=atan2(dx,dz),mod=v=>((v%TAU)+TAU)%TAU,A=mod(a.yaw-th),B=mod(b.yaw-th);
 const sa=sin(A),sb=sin(B),ca=cos(A),cb=cos(B),cab=cos(A-B),ways=[];
 const add=(t,p,q,m)=>{if([t,p,q].every(Number.isFinite))ways.push({t,p,q,m,long:(t+p+q)*r})};
 let p2=2+D*D-2*cab+2*D*(sa-sb),u=atan2(cb-ca,D+sa-sb);if(p2>=0)add(mod(u-A),sqrt(p2),mod(B-u),[1,0,1]);
 p2=2+D*D-2*cab+2*D*(sb-sa);u=atan2(ca-cb,D-sa+sb);if(p2>=0)add(mod(A-u),sqrt(p2),mod(u-B),[-1,0,-1]);
 p2=-2+D*D+2*cab+2*D*(sa+sb);if(p2>=0){const p=sqrt(p2);u=atan2(-ca-cb,D+sa+sb)-atan2(-2,p);add(mod(u-A),p,mod(u-B),[1,0,-1])}
 p2=-2+D*D+2*cab-2*D*(sa+sb);if(p2>=0){const p=sqrt(p2);u=atan2(ca+cb,D-sa-sb)-atan2(2,p);add(mod(A-u),p,mod(B-u),[-1,0,1])}
 // Rounding can turn no turn at all into a full circle, or miss the end.
 const ends=w=>{const e=trace(a,w,99).at(-1)??a;return hypot(e.x-b.x,e.z-b.z)<.02&&abs(sin((e.yaw-b.yaw)/2))<.01};
 return ways.filter(ends).sort((x,y)=>x.long-y.long);
}
const arc=(p,turn,d,r=TURN)=>{
 if(!turn)return {x:p.x+d*sin(p.yaw),z:p.z+d*cos(p.yaw),yaw:p.yaw};
 const k=turn/r,yaw=p.yaw+k*d;
 return {x:p.x+(cos(p.yaw)-cos(yaw))/k,z:p.z+(sin(yaw)-sin(p.yaw))/k,yaw};
};
function trace(a,way,step=.4){
 const out=[];let p=a;
 for(const [turn,long] of [[way.m[0],way.t*TURN],[way.m[1],way.p*TURN],[way.m[2],way.q*TURN]]){
  const n=ceil(long/step);for(let i=1;i<=n;i++)out.push(arc(p,turn,long*i/n));
  if(n)p=out.at(-1);
 }
 return out;
}

// Seconds a metre for the truck at a cell, more where it is a squeeze.
const rate=(land,k)=>(land.pace[k]?1/land.pace[k]:1/ROUGH)*(1+.5*max(0,2.4-land.room[k]))*(1+2.5*land.grade[k]);

// Drive from a pose to one of the gates, or from a gate to the pose: both are
// the same search, run outwards from the exact place to park. A truck can follow
// any track the other way round, so arriving is leaving with time reversed.
const HEADINGS=32,FACING=Array.from({length:24},(_,i)=>i*TAU/24-PI);
function* route(land,b,field,gates,start,arriving,limit=Infinity,most=3000,spent={n:0}){
 const nodes=[],heap=[],seen=new Map(),sign=arriving?-1:1;
 const key=(p,g)=>(round(p.x-land.west)*400+round(p.z-land.north))*80+((round(p.yaw/TAU*HEADINGS)%HEADINGS+HEADINGS)%HEADINGS)*2+(g>0?1:0);
 const guess=p=>{const t=field.at(p),way=field.slope(p);return t===Infinity?Infinity:t+(way===null?0:3*(1-cos(p.yaw-way-(arriving?PI:0))))};
 const push=n=>{
  const h=guess(n.p);if(h===Infinity)return;
  n.f=n.g+h;let i=heap.length;heap.push(n);while(i){const q=(i-1)>>1;if(heap[q].f<=n.f)break;heap[i]=heap[q];i=q}heap[i]=n;
 };
 const pop=()=>{const top=heap[0],last=heap.pop(),n=heap.length;if(n){let i=0;for(let j=1;j<n;j=2*i+1){if(j+1<n&&heap[j+1].f<heap[j].f)j++;if(heap[j].f>=last.f)break;heap[i]=heap[j];i=j}heap[i]=last}return top};
 const price=list=>{let s=0;for(let i=1;i<list.length;i++)s+=hypot(list[i].x-list[i-1].x,list[i].z-list[i-1].z)*rate(land,land.at(list[i].x,list[i].z));return s};
 // A clean sweep forwards from here to the gate.
 const shot=n=>{
  let found=null;
  for(const g of gates){
   if(hypot(g.x-n.p.x,g.z-n.p.z)>60)continue;
   // Gates face inwards. Going out, leave through them the other way.
   const a=arriving?g:n.p,z=arriving?n.p:{...g,yaw:g.yaw+PI};
   for(const way of dubins(a,z).slice(0,2)){
    if(way.long>hypot(a.x-z.x,a.z-z.z)*1.5+8)continue;
    const line=[a,...trace(a,way)];if(!line.every(p=>fits(land,b,p)))continue;
    const cost=price(line)+(g.cost??0);
    if(!found||cost<found.cost)found={cost,line,gate:g};
    break;
   }
  }
  return found;
 };
 push({p:start,g:0,gear:0,turn:0,line:[start],from:null});
 let n,end=null,count=0;
 while(heap.length&&count<most){
  n=pop();if(count%120===119)yield;
  if(end&&n.f>=end.total||n.f>limit)break;
  const id=key(n.p,n.gear);if(seen.has(id)&&seen.get(id)<=n.g)continue;seen.set(id,n.g);count++;
  if(count%4===1||field.at(n.p)<6){
   const s=shot(n);
   if(s){const total=n.g+s.cost+(n.gear<0?SHIFT:0);if(total<(end?.total??Infinity))end={total,node:n,shot:s};if(total<=n.f*1.06+.6)break}
  }
  for(const gear of [1,-1])for(const turn of [0,-1,1,-.5,.5]){
   const line=[];let ok=true,cost=0;
   for(let i=1;i<=3&&ok;i++){
    const p=arc(n.p,turn,gear*sign*.4*i);ok=fits(land,b,p);line.push(p);
    if(ok)cost+=.4*(gear>0?rate(land,land.at(p.x,p.z)):1.4/BACK);
   }
   if(!ok)continue;
   if(n.gear&&gear!==n.gear)cost+=SHIFT;
   cost+=.06*abs(turn)+.1*abs(turn-n.turn);
   // Nobody reverses a long way when they can turn round.
   const back=gear<0?(n.gear<0?n.back:0)+1.2:0;if(back>9)cost+=1;
   const p=line[2],g=n.g+cost,id=key(p,gear);if(seen.has(id)&&seen.get(id)<=g)continue;
   push({p,g,gear,turn,line,back,from:n});
  }
 }
 spent.n+=count;
 if(!end)return null;
 // Put the pieces together in the order they are driven.
 const runs=[];let node=end.node;
 const chain=[];while(node.from){chain.unshift(node);node=node.from}
 let last=start;
 for(const c of chain){
  if(runs.at(-1)?.gear!==c.gear)runs.push({gear:c.gear,line:[last]});
  runs.at(-1).line.push(...c.line);last=c.p;
 }
 if(arriving){for(const r of runs)r.line.reverse();runs.reverse()}
 const sweep=end.shot.line;
 if(arriving){if(runs[0]?.gear>0)runs[0].line.unshift(...sweep.slice(0,-1));else runs.unshift({gear:1,line:sweep})}
 else if(runs.at(-1)?.gear>0)runs.at(-1).line.push(...sweep.slice(1));else runs.push({gear:1,line:sweep});
 return {runs:runs.filter(r=>r.line.length>1).map(r=>r.gear>0?{...r,line:iron(land,b,r.line)}:r),seconds:end.total,gate:end.shot.gate,count};
}
// In thick woods, feel the way in from the road and stop at the best place to
// work from that can be reached at all. Every pose on the way could be the spot,
// so one search does for all of them.
function* creep(land,b,field,gates,score,most=LONG){
 const heap=[],seen=new Map();let best=null,count=0;
 const key=(p,g)=>((round((p.x-land.west)*2)*800+round((p.z-land.north)*2))*HEADINGS+((round(p.yaw/TAU*HEADINGS)%HEADINGS+HEADINGS)%HEADINGS))*2+(g>0?1:0);
 const push=n=>{
  const h=field.at(n.p);if(h===Infinity)return;
  n.f=n.g+h;let i=heap.length;heap.push(n);while(i){const q=(i-1)>>1;if(heap[q].f<=n.f)break;heap[i]=heap[q];i=q}heap[i]=n;
 };
 const pop=()=>{const top=heap[0],last=heap.pop(),n=heap.length;if(n){let i=0;for(let j=1;j<n;j=2*i+1){if(j+1<n&&heap[j+1].f<heap[j].f)j++;if(heap[j].f>=last.f)break;heap[i]=heap[j];i=j}heap[i]=last}return top};
 for(const g of gates)push({p:g,g:g.cost??0,gear:0,turn:0,line:[g],from:null,gate:g});
 while(heap.length&&count<most){
  const n=pop();if(count%60===59)yield;
  if(best&&n.f>=best.total)break;
  const id=key(n.p,n.gear);if(seen.has(id)&&seen.get(id)<=n.g)continue;seen.set(id,n.g);count++;
  const s=score(n.p,n.g);
  if(s&&n.g*2.2+s.cost<(best?.cost??Infinity)){
   const runs=[];for(let m=n;m.from;m=m.from){if(runs[0]?.gear!==m.gear)runs.unshift({gear:m.gear,line:[]});runs[0].line.unshift(...m.line)}
   runs.forEach((r,i)=>r.line.unshift(i?runs[i-1].line.at(-1):n.gate));
   if(runs.length&&clean(land,b,runs))best={spot:s,runs,seconds:n.g,gate:n.gate,cost:n.g*2.2+s.cost,total:n.g+s.cost};
  }
  for(const gear of [1,-1])for(const turn of [0,-1,1,-.5,.5]){
   const line=[];let ok=true,cost=0;
   for(let i=1;i<=3&&ok;i++){
    const p=arc(n.p,turn,gear*.4*i);ok=fits(land,b,p);line.push(p);
    if(ok)cost+=.4*(gear>0?rate(land,land.at(p.x,p.z)):1.4/BACK);
   }
   if(!ok)continue;
   if(n.gear&&gear!==n.gear)cost+=SHIFT;
   cost+=.06*abs(turn)+.1*abs(turn-n.turn);
   const p=line[2],g=n.g+cost,id=key(p,gear);if(seen.has(id)&&seen.get(id)<=g)continue;
   push({p,g,gear,turn,line,from:n,gate:n.gate});
  }
 }
 return best;
}
// The same drive the other way round.
export const undo=runs=>runs.map(({gear,line})=>({gear:-gear,line:[...line].reverse()})).reverse();
// Take out small wobbles: join two points of a drive with one clean sweep
// wherever that is clear and no slower.
function iron(land,b,line){
 const cost=list=>{let s=0;for(let i=1;i<list.length;i++)s+=hypot(list[i].x-list[i-1].x,list[i].z-list[i-1].z)*rate(land,land.at(list[i].x,list[i].z));return s};
 const out=[line[0]];
 for(let i=0;i<line.length-1;){
  let next=null;
  for(let j=min(line.length-1,i+70);j>i+3;j-=j-i>20?5:2){
   const way=dubins(line[i],line[j])[0],run=line.slice(i,j+1);if(!way||way.long>hypot(line[i].x-line[j].x,line[i].z-line[j].z)*1.6+3)continue;
   const q=trace(line[i],way);
   if(!q.every(p=>fits(land,b,p))||cost([line[i],...q])>cost(run)*1.02+.05)continue;
   next={q,j};break;
  }
  if(next){out.push(...next.q);i=next.j}else out.push(line[++i]);
 }
 return out;
}

// Where roads come into the square, each facing in. With no road near enough,
// anywhere on the edge that is open ground.
function gatesOf(land,b,home,roadless){
 const R=land.reach-5,list=[];
 const far=p=>hypot(p.x-home.x,p.z-home.z);
 if(!roadless)for(const l of land.roads){
  if(l.r<1.1)continue;
  const dx=l.u-l.x,dz=l.v-l.z,a=dx*dx+dz*dz,ex=l.x-land.x,ez=l.z-land.z,h=ex*dx+ez*dz,c=ex*ex+ez*ez-R*R,q=h*h-a*c;
  if(q<=0||!a)continue;
  for(const s of [-1,1]){
   const t=(-h+s*sqrt(q))/a;if(t<0||t>1)continue;
   const yaw=atan2(dx,dz)+(s<0?0:PI),p={x:l.x+dx*t,z:l.z+dz*t,yaw,speed:l.speed};
   // Keep to the right where there is room for two.
   const side=l.r>2.5?ahead(p,0,-min(1.6,l.r-1.3)):p,g=[{...p,...side},p].find(g=>fits(land,b,g));
   if(g)list.push({...g,cost:0});
  }
 }
 if(roadless)for(let i=0;i<32;i++){
  const yaw=i*TAU/32,p={x:land.x-R*sin(yaw),z:land.z-R*cos(yaw),yaw,speed:ROUGH};if(fits(land,b,p))list.push({...p,cost:0});
 }
 // The side they come from costs nothing extra.
 const close=min(...list.map(far));for(const g of list)g.cost=min(25,(far(g)-close)/12);
 return list;
}

const why=(land,job)=>{const k=land.at(job.x,job.z);return land.wall[k]&&land.berth[land.at(job.x,job.z)]===0&&!land.pace[k]?'blocked':'cut off'};
// loads is how many times somebody walks between the tailgate and the work
// with something heavy. work is {x,z,r}, with r the room the work itself needs,
// and many for work in several places. start is where the vehicle stands now, when
// it comes straight from there, and back where it goes when it leaves.
export function* seekParking(land,work,{type='pickup',people=3,loads=4,home={x:0,z:0},within=45,tries=24,clear=()=>true,start=null,back=null,budget=5000}={}){
 const b={...body(type),gap:GAP},job={r:2,...work},began=globalThis.performance?.now()??0;
 // Everyone's walk from the work. Work spread over many places, such as the
 // trees of a wood, counts the average walk to the ones that can be reached.
 const onFoot=k=>land.berth[k]>=PERSON-.06?1/WALK:Infinity,around=at=>{const ring=[];for(let u=-at.r-1;u<=at.r+1;u+=.5)for(let v=-at.r-1;v<=at.r+1;v+=.5)if(hypot(u,v)<=at.r+1)ring.push({x:at.x+u,z:at.z+v});return ring};
 let feet;
 if(job.many){
  const each=[];for(const p of job.many){each.push(spread(land,2,around({r:1,...p}),onFoot));yield}
  feet={at:p=>{let sum=0,n=0;for(const f of each){const t=f.at(p);if(t<Infinity){sum+=t;n++}}return n*2>each.length?sum/n+(each.length-n)*3:Infinity}};
 }else feet=spread(land,2,around(job),onFoot);
 // clear() can turn a spot down, or give the seconds it costs there.
 const allow=s=>{const c=clear(s);if(c===false)return false;if(c!==true)s.cost+=c;return s.cost<Infinity};
 const spots=[];yield;
 // By road if there is one, then across country, then squeezing through. Only
 // when all of that fails, think much longer.
 for(const [roadless,gap,long] of [[false,GAP],[true,GAP],[false,TIGHT],[false,TIGHT,1],[true,TIGHT,1]]){
  const many=tries,total=budget,most=max(3000,budget/10);
  b.gap=gap;
  const gates=gatesOf(land,b,home,roadless);if(!gates.length)continue;
  const doorsIn=start?[{...start,cost:0}]:gates;
  const wheels=spread(land,4,gates,k=>land.room[k]>=b.w+b.gap?rate(land,k):Infinity);
  // Coming from close by, the way in starts where the truck stands now.
  const near0=start?spread(land,4,doorsIn,k=>land.room[k]>=b.w+b.gap?rate(land,k):Infinity):wheels;
  spots.length=0;yield;
  const R=min(within,land.reach-12);
  for(let u=-R;u<=R;u++,yield)for(let v=-R;v<=R;v++){
   const x=job.x+u,z=job.z+v,gap=hypot(u,v);if(gap>R||!job.many&&gap<job.r+b.w+.3)continue;
   const reach=wheels.at({x,z}),walk=feet.at({x,z});if(reach===Infinity||walk===Infinity||walk*WALK>within)continue;
   if(!fits(land,{spots:[0],r:b.w,gap:b.gap},{x,z,yaw:0}))continue;
   const here=[];
   for(const yaw of [...FACING,...along(land,{x,z})]){const q={x,z,yaw},s=judge(land,b,feet,job,q,people,loads,reach);if(s&&allow(s))here.push(s)}
   // The best few ways to face here are enough to go on.
   if(here.length>4)here.sort((p,q)=>p.cost-q.cost).length=4;
   spots.push(...here);
  }
  if(!spots.length)continue;
  spots.sort((p,q)=>p.cost-q.cost);
  if(long){
   const aim=spread(land,4,spots,k=>land.room[k]>=b.w+b.gap?rate(land,k):Infinity);yield;
   const score=p=>{
    const gap=hypot(p.x-job.x,p.z-job.z),walk=gap>R||!job.many&&gap<job.r+b.w+.3?Infinity:feet.at(p);if(walk*WALK>within)return null;
    const s=judge(land,b,feet,job,p,people,loads,0);return s&&allow(s)?s:null;
   };
   const found=yield* creep(land,b,aim,gates,score);if(!found)continue;
   const {spot:s,gate}=found,even=found.runs.map(r=>r.gear>0?{...r,line:iron(land,b,r.line)}:r),runs=clean(land,b,even)?even:found.runs,away=yield* route(land,b,wheels,gates,s,false,Infinity,most);
   const out=away&&clean(land,b,away.runs)?away:{runs:undo(runs),gate,seconds:found.seconds*1.5};
   return {spot:{x:s.x,z:s.z,yaw:s.yaw},into:runs,away:out.runs,from:gate,to:out.gate,cost:s.cost+found.seconds+out.seconds*1.2,tail:s.tail,door:s.door,tried:1,choices:spots.length,
    roadless,start:false,walk:feet.at(s.tail)*WALK,ms:(globalThis.performance?.now()??0)-began};
  }
  let pick=null,tried=0;const spent={n:0};const near=[];
  for(const s of spots){
   if(pick&&s.cost>=pick.cost||tried>=many||spent.n>total)break;
   if(pick&&s.cost+s.least>=pick.cost)continue;
   // Its neighbours do much the same, so look further apart.
   if(near.some(q=>hypot(q.x-s.x,q.z-s.z)<(pick?2.2:1.2)&&abs(turnBy(q.yaw-s.yaw))<.3))continue;
   near.push(s);tried++;
   yield;
   const room=(pick?.cost??Infinity)-s.cost,home=back&&[{...s,cost:0}],way=back&&spread(land,4,home,k=>land.room[k]>=b.w+b.gap?rate(land,k):Infinity);
   const away=back?yield* route(land,b,way,home,back,true,room/1.2,most,spent):yield* route(land,b,wheels,gates,s,false,(room-s.least/2)/1.2,most,spent);if(!away)continue;
   yield;
   const into=yield* route(land,b,near0,doorsIn,s,true,room-away.seconds*1.2,most,spent);if(!into)continue;
   if(gap<GAP&&!(clean(land,b,into.runs)&&clean(land,b,away.runs)))continue;
   pick=best([pick,{...s,into,away,cost:s.cost+into.seconds+away.seconds*1.2}]);
  }
  if(pick){
   const {x,z,yaw,into,away,cost,tail,door}=pick;
   return {spot:{x,z,yaw},into:into.runs,away:away.runs,from:into.gate,to:away.gate,cost,tail,door,tried,choices:spots.length,
    roadless,start:!!start,walk:feet.at(tail)*WALK,ms:(globalThis.performance?.now()??0)-began};
  }
 }
 return {error:why(land,job),choices:spots.length,ms:(globalThis.performance?.now()??0)-began};
}
// A whole drive from one place to another, both given.
export function* seekDrive(land,from,to,{type='pickup',gaps=[.5,GAP,TIGHT],most=20000}={}){
 const b={...body(type),gap:GAP};
 for(const gap of gaps){
  b.gap=gap;if(!fits(land,b,from)||!fits(land,b,to))continue;
  const gates=[{...from,cost:0}],field=spread(land,4,gates,k=>land.room[k]>=b.w+b.gap?rate(land,k):Infinity);yield;
  const way=yield* route(land,b,field,gates,to,true,Infinity,most);
  if(way&&clean(land,b,way.runs))return way.runs;
 }
 return null;
}
// A drive to whichever of several poses is soonest, each with its own `cost` in
// seconds. Ends with {runs,pose}.
export function* seekAny(land,from,poses,{type='pickup',gap=.5,most=3000}={}){
 const b={...body(type),gap},gates=poses.filter(p=>fits(land,b,p)).map(p=>({...p,yaw:p.yaw+PI,cost:p.cost??0,pose:p}));if(!gates.length||!fits(land,b,from))return null;
 const field=spread(land,4,gates,k=>land.room[k]>=b.w+b.gap?rate(land,k):Infinity);yield;
 const way=yield* route(land,b,field,gates,from,false,Infinity,most);
 return way&&clean(land,b,way.runs)?{runs:way.runs,pose:way.gate.pose}:null;
}
// Only the way out from where a vehicle stands now.
export function* seekWayOut(land,pose,{type='pickup',home={x:0,z:0}}={}){
 const b={...body(type),gap:TIGHT};
 for(const roadless of [false,true]){
  const gates=gatesOf(land,b,home,roadless);if(!gates.length)continue;
  const field=spread(land,4,gates,k=>land.room[k]>=b.w+b.gap?rate(land,k):Infinity);yield;
  const way=yield* route(land,b,field,gates,pose,false,Infinity,12000);
  if(way&&clean(land,b,way.runs))return way.runs;
 }
 return null;
}
// The same, all at once. seekParking() can be spread over frames.
export function findParking(...args){const search=seekParking(...args);for(;;){const {done,value}=search.next();if(done)return value}}
// Ways to face that look right beside what is already there.
function along(land,p){
 const list=[],yaw=land.lie[land.at(p.x,p.z)],add=a=>{if(!list.some(q=>abs(sin(q-a))<.04))list.push(a,a+PI)};
 if(yaw<9)add(yaw);
 for(const c of land.cars)if(abs(c.x-p.x)<6&&abs(c.z-p.z)<6)add(c.yaw);
 return list;
}
function judge(land,b,feet,job,p,people,loads,reach){
 if(!fits(land,b,p))return null;
 const s=sin(p.yaw),c=cos(p.yaw),dx=job.x-p.x,dz=job.z-p.z,u=max(0,abs(dx*c-dz*s)-b.w),v=max(0,abs(dx*s+dz*c)-b.d);
 if(!job.many&&hypot(u,v)<job.r+.4)return null;
 const open=q=>{const k=land.at(q.x,q.z);return k>=0&&land.berth[k]>=PERSON&&feet.at(q)<Infinity};
 // Room to drop the tailgate and lift something out, and to open a door.
 const tail=ahead(p,-b.d-.65);if(!open(tail)||!open(ahead(p,-b.d-1.3)))return null;
 const door=[1,-1].filter(k=>open(ahead(p,.45,k*(b.w+.75)))&&open(ahead(p,-.4,k*(b.w+.75))));if(!door.length)return null;
 // What of it is under trees or a roof, and what of it stands in the road.
 let shade=0,lane=0,verge=0,slant=0;
 for(const f of [-b.d,-b.d/2,0,b.d/2,b.d])for(const q of [-b.w,0,b.w]){
  const at=ahead(p,f,q),k=land.at(at.x,at.z);if(k<0)return null;
  shade+=land.shade[k];if(land.pace[k]){verge++;const m=land.middle[k];lane+=max(0,1-m)*(land.pace[k]>6?1.6:1)}
 }
 // Close to level, so doors stay open and nothing rolls off the tailgate.
 const lie=(f,q)=>{const at=ahead(p,f,q);return land.up(at.x,at.z)};
 const nose=abs(lie(b.d,0)-lie(-b.d,0))/b.d/2,lean=abs(lie(0,b.w)-lie(0,-b.w))/b.w/2;if(nose>NOSE||lean>LEAN)return null;
 const yaw=land.lie[land.at(p.x,p.z)];if(yaw<9)slant=abs(sin(p.yaw-yaw));
 const beside=land.cars.filter(q=>hypot(q.x-p.x,q.z-p.z)<4.5),crooked=beside.length?min(...beside.map(q=>abs(sin(p.yaw-q.yaw)))):0;
 const walk=feet.at(tail),out=min(...door.map(k=>feet.at(ahead(p,.2,k*(b.w+.75)))));
 return {x:p.x,z:p.z,yaw:p.yaw,tail,door,least:reach*2,
  cost:2*out*min(people,2)+2*walk*max(0,people-2)+loads*walk*3.2+shade*1.1+lane*3.2+slant*(3+verge*2)+crooked*9+nose*60+lean*110+(door.length<2?2:0)};
}

// A drive as plain numbers for a save or a file, and back. Each run is its gear,
// then x, z, heading and the speed of the road for every step, 0 off the road.
export const pack=(land,runs)=>runs.map(({gear,line})=>[gear,...line.flatMap(p=>[p.x,p.z,p.yaw].map(n=>+n.toFixed(3)).concat(+(p.pace??land.pace[land.at(p.x,p.z)]??0).toFixed(1)))]);
export const unpack=list=>list.map(([gear,...n])=>({gear,line:Array.from({length:n.length/4},(_,i)=>({x:n[i*4],z:n[i*4+1],yaw:n[i*4+2],pace:n[i*4+3]}))}));
export const packed=list=>Array.isArray(list)&&list.length>0&&list.every(r=>Array.isArray(r)&&r.length>8&&r.length%4===1&&r.every(Number.isFinite));
// The road a drive comes in by, further back than the map it was planned on.
export function lead(land,gate,metres){
 const s=sin(gate.yaw),c=cos(gate.yaw),on=land.roads.filter(l=>{const a=atan2(l.u-l.x,l.v-l.z);return abs(sin(a-gate.yaw))<.02&&abs((gate.x-l.x)*cos(a)-(gate.z-l.z)*sin(a))<l.r});
 const list=[];
 for(let d=.4;d<=metres;d+=.4){
  const p={x:gate.x-s*d,z:gate.z-c*d,yaw:gate.yaw,pace:gate.speed};
  if(!on.some(l=>{const u=l.u-l.x,v=l.v-l.z,t=((p.x-l.x)*u+(p.z-l.z)*v)/(u*u+v*v);return t>=0&&t<=1}))break;
  list.unshift(p);
 }
 return list;
}

// A drive as positions over time, at the pace of the original driving. Each
// stretch in one gear is a journey of its own, with a moment to change gear.
const TICK=.05;
export function timed(land,runs,topKph=130){
 const first=runs[0].line[0],pose={x:first.x,z:first.z,yaw:first.yaw},frames=[{...pose,gear:runs[0].gear}];let metres=0;
 for(const [i,{gear,line}] of runs.entries()){
  if(i)for(let t=0;t<.35;t+=TICK)frames.push({...pose,gear});
  const far=[0];for(let j=1;j<line.length;j++)far.push(far[j-1]+hypot(line[j].x-line[j-1].x,line[j].z-line[j-1].z));
  metres+=far.at(-1);
  const pace=p=>p.pace??land.pace[land.at(p.x,p.z)],points=line.map(p=>({x:p.x,z:p.z,speed:gear<0?BACK:pace(p)||ROUGH,offroad:!pace(p),avoiding:false}));
  const trip=journey({points,metres:1e9},{...pose},false,{topKph,reverse:gear<0}),long=trip.remaining;let j=1;
  for(let done=false;!done&&frames.length<40000;){
   done=trip.advance(TICK);
   // The speed is the original driving's. The track is exactly the one that
   // was checked against everything around it.
   const d=(long-trip.remaining)/long*far.at(-1);while(j<line.length-1&&far[j]<d)j++;
   const a=line[j-1],b=line[j],u=min(1,max(0,(d-far[j-1])/(far[j]-far[j-1]||1)));
   Object.assign(pose,{x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,yaw:a.yaw+turnBy(b.yaw-a.yaw)*u});
   frames.push({...pose,gear,speed:trip.speed});
  }
  Object.assign(pose,line.at(-1));
 }
 return {seconds:(frames.length-1)*TICK,metres,frames,at(t){
  const n=max(0,min(frames.length-1,t/TICK)),a=frames[floor(n)],q=frames[min(frames.length-1,floor(n)+1)],u=n%1;
  return {x:a.x+(q.x-a.x)*u,z:a.z+(q.z-a.z)*u,yaw:a.yaw+turnBy(q.yaw-a.yaw)*u,gear:q.gear,speed:q.speed??0};
 }};
}
export const bodyOf=body,clearOf=fits,bend=arc;
