// A crew and a pickup sent to work anywhere on the map. The pickup finds its own
// place (park.js), everyone gets out where there is room, works, and gets
// back in when they are sent on. Plain data: nothing here knows the screen.
import {survey} from './map-solids.js';
import {seekParking,seekWayOut,timed,ahead,bodyOf} from './park.js';
import {seats,hemmed} from './seats.js';
import {WALK} from './pace.js';
import {vehicleSizes} from './fleet.js';
import {waterline} from './region.js';
import {biome} from './relief.js';
const {hypot,sin,cos,abs,min,max,ceil,floor,round,atan2,PI,SQRT2}=Math;
const [W,D]=vehicleSizes.pickup,NEAR=.85;
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const gapTo=(p,t)=>{const dx=p.x-t.x,dz=p.z-t.z,c=cos(t.yaw),s=sin(t.yaw);return hypot(max(0,abs(dx*c-dz*s)-W/2),max(0,abs(dx*s+dz*c)-D/2))};

// On foot from one place to another, round everything solid and the pickup.
export function footpath(land,from,to,truck){
 const open=(p,pad=.45)=>{const k=land.at(p.x,p.z);return k>=0&&land.berth[k]>=pad&&(!truck||gapTo(p,truck)>=.42)};
 const clear=(a,b)=>{const n=ceil(dist(a,b)/.15);for(let i=1;i<n;i++)if(!open({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n}))return false;return true};
 if(!open(from,.4)||!open(to,.4))return null;
 if(clear(from,to))return [from,to];
 const S=.5,key=(i,j)=>i*1000+j,at=(i,j)=>({x:from.x+i*S,z:from.z+j*S}),cost=new Map([[0,0]]),back=new Map(),done=new Set(),queue=[[[0,0]]];
 const gi=(to.x-from.x)/S,gj=(to.z-from.z)/S;let end=null;
 for(let b=0;b<queue.length&&!end;b++)for(const [i,j] of queue[b]??[]){
  const k=key(i,j);if(done.has(k))continue;done.add(k);if(done.size>12000)return null;
  if(hypot(i-gi,j-gj)<1.6&&clear(at(i,j),to)){end=[i,j];break}
  for(let u=-1;u<2;u++)for(let v=-1;v<2;v++){
   if(!u&&!v||!open(at(i+u,j+v)))continue;
   const g=cost.get(k)+(u&&v?SQRT2:1),m=key(i+u,j+v);if(g>=(cost.get(m)??Infinity)-1e-9)continue;
   cost.set(m,g);back.set(m,[i,j]);(queue[max(b,round(3*(g+hypot(i+u-gi,j+v-gj))))]??=[]).push([i+u,j+v]);
  }
 }
 if(!end)return null;
 const cells=[to];for(let p=end;p;p=back.get(key(...p)))cells.unshift(at(...p));cells[0]=from;
 const path=[from];for(let i=0;i<cells.length-1;){let j=cells.length-1;while(j>i+1&&!clear(cells[i],cells[j]))j--;path.push(cells[j]);i=j}
 return path;
}
const along=(path,d)=>{
 let i=1;for(;i<path.length-1&&d>dist(path[i-1],path[i]);i++)d-=dist(path[i-1],path[i]);
 const a=path[i-1],b=path[i],n=dist(a,b)||1,u=min(1,d/n);return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,yaw:atan2(b.x-a.x,b.z-a.z)};
};
const long=path=>path.reduce((s,p,i)=>i?s+dist(p,path[i-1]):0,0);

// Where each person gets in and out. Somebody boxed in on their own side slides
// across and uses the other door.
function entries(land,spot,who){
 const b=bodyOf('pickup'),{places,tailgate}=seats.pickup,open=q=>{const k=land.at(q.x,q.z);return k>=0&&land.berth[k]>=.48};
 return who.map(i=>{
  const {cab,door}=places[i];if(!cab)return {...ahead(spot,tailgate-.1),yaw:spot.yaw};
  const side=[door,-door].find(k=>open(ahead(spot,.45,k*(b.w+.75)))&&open(ahead(spot,-.4,k*(b.w+.75))));
  return {...ahead(spot,.2,side*(b.w+.75)),yaw:spot.yaw+side*PI/2};
 });
}
// Places to stand at the work, each with room to swing a tool.
function stands(land,job,spot,doors){
 const list=[];
 for(let r=max(.9,job.r-.7);r<job.r+2.5&&list.length<40;r+=.5)for(let i=0;i<14;i++){
  const a=i*2*PI/14+r,p={x:job.x+r*sin(a),z:job.z+r*cos(a)},k=land.at(p.x,p.z);
  if(k>=0&&land.berth[k]>=.6&&gapTo(p,spot)>=.9)list.push(p);
 }
 const taken=[];
 return doors.map(d=>{
  for(const p of list.filter(p=>!taken.some(q=>dist(p,q)<1.9)).sort((a,b)=>dist(a,d)+dist(a,job)*.5-dist(b,d)-dist(b,job)*.5).slice(0,6)){
   const path=footpath(land,d,p,spot);if(path){taken.push(p);return {at:p,path,face:atan2(job.x-p.x,job.z-p.z)}}
  }
  return null;
 });
}
// Nobody sets off until their whole walk is clear of everyone else's.
// The order that gets everybody there soonest wins.
const orders=n=>n<2?[[0].slice(0,n)]:orders(n-1).flatMap(o=>Array.from({length:n},(_,i)=>[...o.slice(0,i),n-1,...o.slice(i)]));
function takeTurns(walks){
 const at=(w,t)=>t<w.wait?w.first:t>=w.wait+w.step+w.walk?w.last:t<w.wait+w.step?w.out:along(w.path,(t-w.wait-w.step)*WALK);
 const reach=w=>w.wait+w.step+w.walk;let pick=null;
 for(const order of orders(min(4,walks.length))){
  const set=[];let late=0;
  for(const i of order){
   const w={...walks[i]};
   for(w.wait=0;w.wait<30;w.wait+=.4)if(set.every(o=>{for(let t=0;t<=max(reach(w),reach(o))+.1;t+=.1){const a=at(w,t),b=at(o,t);if(a&&b&&dist(a,b)<NEAR)return false}return true}))break;
   set.push(w);late=max(late,reach(w))+w.wait*.1;
  }
  if(!pick||late<pick.late)pick={late,waits:order.map((i,k)=>[i,set[k].wait])};
 }
 for(const [i,wait] of pick.waits)walks[i].wait=wait;
 return walks;
}

const reasons={
 blocked:p=>waterline(p.x,p.z)<1?'That’s in the water':'Something solid stands right there',
 'cut off':p=>['forest','mountain'].includes(biome(p.x,p.z))?'Too thick for a truck. Somebody has to clear a way first':'No way in for a truck'};
// busy says whether the truck would be too close to anybody at a pose, and
// others lists who and what that is, as solids to drive around.
const PATIENCE=5;
export function createOuting({people=3,site=()=>({}),busy=()=>false,others=()=>[]}={}){
 const who=Array.from({length:people},(_,i)=>i);
 let search=null,detour=null,waited=0;
 const trip={phase:'idle',spot:null,truck:null,job:null,plan:null,error:'',held:false,crew:[],send,tick,recall,parts,get thinking(){return !!search}};
 function* look(job){
  const from=trip.spot&&dist(trip.spot,job)<48?trip.spot:null,extra=site(job);if(extra.refuse)return {error:extra.refuse};yield;
  const land=yield* survey(job,64,extra);yield;
  const opts={people,home:trip.spot??{x:0,z:0},clear:extra.clear};
  let plan=null;
  // Close by, drive straight across. Otherwise leave by the road.
  if(from)plan=yield* seekParking(land,job,{...opts,start:from});
  if(!plan||plan.error)plan=yield* seekParking(land,job,opts);
  if(plan.error)return plan;
  yield;
  return finish(land,job,plan)??{error:'cut off'};
 }
 function finish(land,job,plan){
  plan.land=land;plan.job=job;plan.route={into:plan.into,away:plan.away};plan.into=timed(land,plan.into);plan.away=timed(land,plan.away);
  const doors=entries(land,plan.spot,who);plan.stands=stands(land,job,plan.spot,doors);plan.doors=doors;
  return plan.stands.some(Boolean)?plan:null;
 }
 // Somebody has been in the way for a while, so look for a way round them.
 function* around(){
  const from=trip.truck,extra=site(trip.job),land=yield* survey(trip.job,64,{...extra,extra:[...extra.extra??[],...others(from)]});yield;
  if(trip.phase==='leaving'){const runs=yield* seekWayOut(land,from);return runs&&{away:timed(land,runs),route:{...trip.plan.route,away:runs}}}
  const plan=yield* seekParking(land,trip.job,{people,start:from,clear:extra.clear});
  return plan.error?null:finish(land,trip.job,plan);
 }
 function send(p){trip.error='';trip.aim={r:2,...p};search=look(trip.aim)}
 // Everyone back to the pickup, and away.
 function recall(){if(trip.phase==='working')board()}
 function board(){
  // The bed fills from the cab end, and the driver gets in last.
  const walks=trip.crew.map(w=>({w,path:[...w.path].reverse(),first:w.at,out:w.at,last:null,step:0})).reverse();
  for(const m of walks)m.walk=long(m.path)/WALK;
  takeTurns(walks);
  for(const {w,path,walk,wait} of walks)Object.assign(w,{step:'back',path,wait,walk,time:0,total:wait+walk+(seats.pickup.places[w.seat].cab?.6:1.2)});
  trip.phase='boarding';
 }
 function start(plan){
  trip.plan=plan;trip.job=plan.job;trip.spot=plan.spot;trip.time=0;trip.phase='coming';trip.truck=plan.into.at(0);trip.crew=[];
 }
 function out(){
  const {doors,stands}=trip.plan,cab=i=>seats.pickup.places[i].cab;
  const walks=who.map(i=>{const s=stands[i]??{at:doors[i],path:[doors[i],doors[i]],face:doors[i].yaw};return {i,path:s.path,at:s.at,face:s.face,walk:long(s.path)/WALK,step:cab(i)?.6:1.2,first:null,out:doors[i],last:s.at}});
  takeTurns(walks);
  trip.crew=walks.map(w=>({seat:w.i,at:w.at,face:w.face,path:w.path,wait:w.wait,walk:w.walk,step:'out',time:0,total:w.wait+w.step+w.walk}));
  trip.phase='getting out';
 }
 function tick(dt){
  // A few milliseconds of thinking each frame, so the picture never stops.
  if(search){
   const until=performance.now()+10;
   do{
    const {done,value}=search.next();
    if(done){search=null;
     if(value.error){trip.error=reasons[value.error]?.(trip.aim)??value.error;trip.next=null}
     else{trip.next=value;if(trip.phase==='working')board()}
     break}
   }while(performance.now()<until);
  }
  if(detour){
   const until=performance.now()+10;
   do{
    const {done,value}=detour.next();
    if(done){detour=null;waited=value?0:-10;
     // Only if it still hasn't moved.
     if(value&&trip.held){
      if(value.spot){trip.plan=value;trip.spot=value.spot}else trip.plan={...trip.plan,...value};
      trip.time=0;trip.held=false;
     }
     break}
   }while(performance.now()<until);
  }
  if(trip.phase==='idle'&&trip.next){start(trip.next);trip.next=null}
  const go=trip.phase==='coming'?trip.plan.into:trip.phase==='leaving'?trip.plan.away:null;
  if(go){
   // Wait for anybody in the way, and never push through.
   const ahead=[.3,.8,1.4,2].map(s=>go.at(trip.time+s));trip.held=ahead.some(busy);
   if(!trip.held){trip.time+=dt;waited=0}else if((waited+=dt)>PATIENCE&&!detour&&!search)detour=around();
   trip.truck=go.at(trip.time);
   if(trip.time>=go.seconds){if(trip.phase==='coming'){trip.truck={...trip.spot};out()}else{trip.phase='idle';trip.truck=trip.spot=null}}
  }else for(const w of trip.crew)if(w.step!=='work')w.time=min(w.total,w.time+dt);else w.time+=dt;
  if(trip.phase==='getting out'&&trip.crew.every(w=>w.time>=w.total)){for(const w of trip.crew){w.step='work';w.time=0}trip.phase='working';if(trip.next)board()}
  if(trip.phase==='boarding'&&trip.crew.every(w=>w.time>=w.total)){
   trip.crew=[];
   if(trip.next?.start)start(trip.next),trip.next=null;
   else{trip.phase='leaving';trip.time=0}
  }
  return trip.phase!=='idle'||!!search;
 }
 // What to draw.
 function parts(){
  if(!trip.truck)return [];
  const riding=i=>{const w=trip.crew.find(w=>w.seat===i);if(!w)return !trip.crew.length;return w.step==='out'?w.time<=w.wait:w.step==='back'&&w.time>=w.total};
  const list=[{x:trip.truck.x,z:trip.truck.z,yaw:trip.truck.yaw,type:'crewPickup',variant:8*who.filter(i=>!seats.pickup.places[i].cab&&riding(i)).reduce((m,i)=>m|1<<i,0)}];
  for(const w of trip.crew){
   if(riding(w.seat))continue;
   const {cab}=seats.pickup.places[w.seat],climb=cab?.6:1.2,inside=ahead(trip.spot,cab?.2:-1.9,cab?0:.3);
   const t=w.time-w.wait,gait=s=>round(8*sin(s*WALK*3.4))/2;
   if(w.step==='work'){const u=(w.time/1.5+w.seat*.37)%1;list.push({x:w.at.x,z:w.at.z,yaw:w.face,type:'driver',variant:10+round(2-2*cos(u*2*PI))});continue}
   let u,p;
   if(w.step==='out'){u=t<climb?t/climb:1;p=u<1?w.path[0]:along(w.path,(t-climb)*WALK)}
   else{u=t<0?1:t<=w.walk?1:1-(t-w.walk)/climb;p=t<0?{...w.at,yaw:w.face}:t<=w.walk?along(w.path,t*WALK):w.path.at(-1)}
   if(u<1){
    const q=w.step==='out'?w.path[0]:w.path.at(-1),yaw=atan2(q.x-inside.x,q.z-inside.z)+(w.step==='out'?0:PI);
    // Cab doors are beside the seat: step out from the sill, not through the door.
    const from=cab?{x:q.x+(inside.x-q.x)*.35,z:q.z+(inside.z-q.z)*.35}:inside;
    list.push({x:from.x+(q.x-from.x)*u,z:from.z+(q.z-from.z)*u,yaw:cab?yaw:trip.spot.yaw+(w.step==='out'?PI:0),lift:(cab?.35:1.25)*(1-u)**1.6,type:'driver',variant:gait(w.time*.6),depth:cab?undefined:trip.truck.z+2});
   }else{const still=t<0||w.time>=w.total;list.push({x:p.x,z:p.z,yaw:still&&w.step==='out'?w.face:p.yaw,type:'driver',variant:still?0:gait(w.time)})}
  }
  return list;
 }
 return trip;
}
