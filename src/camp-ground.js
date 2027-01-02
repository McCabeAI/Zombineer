// Digging inside Camp. Tells the people who live and work there where the
// ground has been dug, piled or is being worked on, so they plan their ways
// round it, and tells the diggers where those people are and are about to be,
// so they give way. Camp's own ways are in camp-ways.js.
import {actors} from './driver.js';
import {live,changeAt} from './lay.js';
import {nodeAt,NODE,TILE_NODES,tileKey} from './world-save.js';
import {ground,campBounds,spotOf,stacks,bulk,toBlock} from './camp-ways.js';

const {abs,min,max,floor,hypot,round}=Math;
// Half a metre to a cell. Changed by more than a good step up is in the way.
const CELL=.5,STEP=.32,{west,east,north,south}=campBounds,SPAN=NODE*TILE_NODES;
const at=(i,j)=>(i+512)*1024+j+512,cell=v=>floor(v/CELL);
const within=(x,z,r=12)=>x>west-r&&x<east+r&&z>north-r&&z<south+r;
// Cells as few long rows, in the shape the route planner takes.
export function rows(cells){
 const out=[],list=[...cells].sort((a,b)=>a%1024-b%1024||a-b);
 for(let n=0;n<list.length;){
  let m=n;while(m+1<list.length&&list[m+1]===list[m]+1024)m++;
  const i=floor(list[n]/1024)-512,k=floor(list[m]/1024)-512,j=list[n]%1024-512,w=(k-i+1)*CELL/2,d=CELL/2;
  out.push({x:i*CELL+w,z:j*CELL+d,w,d,c:1,s:0,rad:hypot(w,d)});n=m+1;
 }
 // Rows of the same width, one under the other, are one block.
 out.sort((a,b)=>a.x-b.x||a.w-b.w||a.z-b.z);
 return out.reduce((all,b)=>{const a=all.at(-1);if(a&&a.x===b.x&&a.w===b.w&&abs(a.z+a.d-(b.z-b.d))<.01){a.z=a.z-a.d+(a.d+b.d);a.d+=b.d;a.rad=hypot(a.w,a.d)}else all.push(b);return all},[]);
}
// Everything between the hole and its pile, where the digging goes on.
function between(points,add){
 const p=[...points].sort((a,b)=>a.x-b.x||a.z-b.z),turn=(o,a,b)=>(a.x-o.x)*(b.z-o.z)-(a.z-o.z)*(b.x-o.x);
 const half=list=>{const h=[];for(const q of list){while(h.length>1&&turn(h.at(-2),h.at(-1),q)<=0)h.pop();h.push(q)}h.pop();return h};
 const hull=[...half(p),...half([...p].reverse())];if(hull.length<3)return;
 const xs=p.map(q=>q.x),zs=p.map(q=>q.z);
 for(let i=cell(min(...xs));i<=cell(max(...xs));i++)for(let j=cell(min(...zs));j<=cell(max(...zs));j++){
  const q={x:(i+.5)*CELL,z:(j+.5)*CELL};if(hull.every((a,n)=>turn(a,hull[(n+1)%hull.length],q)>=0))add(q.x,q.z);
 }
}

export function campGround(sites,crew){
 const tiles=new Map(),under=(p,s,w,d)=>toBlock(p,s,[w,d])<.35;
 // What stands on Camp's ground and can't have it dug away.
 actors.parked=(x,z)=>{
  if(!within(x,z,0))return false;
  const p={x,z},{job,piles}=crew,rides=!job.lent&&!job.workers.some(w=>w.step==='drive');
  return under(p,stacks.camp,...bulk.camp)||rides&&under(p,spotOf(job.truck.at),...bulk.pickup)||Object.entries(piles).some(([k,n])=>n&&under(p,stacks[k],...bulk.woods));
 };
let due=0,last='',was='';
 const world=()=>sites.home.world;
 // The cells of one map tile that have been dug or piled.
 function changed(i,j){
  const out=[],n=round(SPAN/CELL);
  for(let a=0;a<n;a++)for(let b=0;b<n;b++){const x=i*SPAN+(a+.5)*CELL,z=j*SPAN+(b+.5)*CELL;if(abs(changeAt(world(),x,z))>STEP)out.push(at(cell(x),cell(z)))}
  return out;
 }
 function look(){
  const rough=new Set(),busy=new Set(),hot=live.filter(s=>within(s.x,s.z,20));
  // Ground only changes under a dig, or when the save has been read.
  const key=sites.version+'|'+hot.map(s=>s.x+','+s.z).join();if(key!==was){was=key;tiles.clear()}
  for(let i=floor((west-4)/SPAN);i<=floor((east+4)/SPAN);i++)for(let j=floor((north-4)/SPAN);j<=floor((south+4)/SPAN);j++){
   const id=i+','+j,mid={x:(i+.5)*SPAN,z:(j+.5)*SPAN},now=hot.some(s=>abs(s.x-mid.x)<SPAN/2+11&&abs(s.z-mid.z)<SPAN/2+11);
   if(now||!tiles.has(id))tiles.set(id,now||world().get(tileKey(i,j))?changed(i,j):[]);
   for(const k of tiles.get(id))rough.add(k);
  }
  const p=sites.project,s=p&&sites.crew.worksite,mine=s&&p.stations.some(q=>q.x===s.x&&q.z===s.z);
  if(p&&p.stations.some(q=>within(q.x,q.z)))for(const st of p.stations.slice(p.index)){
   const marks=[],put=(x,z)=>{rough.add(at(cell(x),cell(z)));marks.push({x,z})};
   for(const m of st.marks)put(m.x,m.z);
   if(mine&&s.plan&&st.x===s.x&&st.z===s.z)for(const c of [s.plan.to&&!s.plan.even&&{...s.plan.to,r:s.plan.radius},...s.plan.source?.pits??[]])
    if(c&&c.r>0)for(let u=-c.r;u<=c.r;u+=CELL)for(let v=-c.r;v<=c.r;v+=CELL)if(hypot(u,v)<=c.r)put(s.x+c.x+u,s.z+c.z+v);
   between(marks,(x,z)=>busy.add(at(cell(x),cell(z))));
  }
  const now=[...rough].sort().join()+'|'+[...busy].sort().join();
  if(now===last)return;
  last=now;ground.set(rows(rough),rows(busy));crew.shift();
 }
 // Where everybody at Camp is, and will be over the next second and a half.
 // The pickup sweeps more ground, so it is looked for further ahead.
 function folk(){
  const now=[],soon=[],own=crew.job;
  const solid=p=>p.truck?{truck:true,x:p.truck.x,z:p.truck.z,yaw:p.truck.yaw}:{x:p.x,z:p.z,yaw:p.yaw??0,load:p.load};
  const bodies=crew.bodies(0);for(const p of bodies)now.push({...solid(p),id:p.id});
  for(const t of [.2,.45,.7,.95,1.2,1.5,2.2])for(const p of crew.bodies(t)){
   const o=bodies.find(q=>q.id===p.id),a=o?.truck??o,b=p.truck??p;if(t<2&&a&&hypot(a.x-b.x,a.z-b.z)<.05)continue;
   if(t<2||p.truck)soon.push({...solid(p),id:p.id});
  }
  if(!own.lent&&!now.some(p=>p.truck)&&own.truck.at){const q=spotOf(own.truck.at);now.push({truck:true,id:'pickup',x:q.x,z:q.z,yaw:q.yaw})}
  return {now,soon};
 }
 // Call once a moment, after the town has moved.
 function tick(dt){
  due-=dt;if(due<=0){due=1;look()}
  const near=sites.list.filter(s=>within(s.x,s.z,20));
  actors.folk=near.length?folk():null;
  crew.guests=near.flatMap(s=>s.site.parts.filter(p=>p.type==='driver').map(p=>({step:'dig',left:0,total:0,at:{x:p.x,z:p.z}}))).filter(g=>within(g.at.x,g.at.z,4));
  crew.dodge();
 }
 return {tick,look};
}
