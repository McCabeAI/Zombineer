// The dump truck, away from Iron Ridge. Where a dig has no room for its dirt,
// the truck backs up to the excavator, is filled, drives to a heap it starts on
// open ground close by, tips, and comes back. The drives are worked out by the
// same code that parks the crew's pickup, so they go round whatever is there.
// World metres, seconds.
import {survey,without} from './map-solids.js';
import {bend,clearOf,bodyOf,pack,seekAny,seekDrive,seekWayOut,timed,undo,unpack} from './park.js';
import {LOOSE_DENSITY} from './soil.js';
import {land as natural} from './land.js';
import {vehicle} from './solids.js';
import {TRUCK_KG} from './haul-truck.js';
import {nodeAt,NODE} from './world-save.js';

const {sin,cos,abs,min,max,hypot,ceil,floor,cbrt,PI}=Math,KEY='work/truck';
// From the middle of the excavator to the middle of the truck, and to where the
// bucket empties into its bed. The most one heap holds, in kg.
const STOP=8,BED=6.75,HEAP=190000,HALF=3.8,MACHINE=3,TIP=3.2,OPEN=9000;
export const heapRadius=kg=>kg>0?cbrt(3*kg/(LOOSE_DENSITY*PI*.7)):0;
const ahead=(p,f,s=0)=>({x:p.x+f*sin(p.yaw)+s*cos(p.yaw),z:p.z+f*cos(p.yaw)-s*sin(p.yaw)});
const body={...bodyOf('dumpTruck'),gap:.3};
const snap=v=>nodeAt(v)*NODE;
// It backs up to the foot of the heap, and moves out as that grows.
const mouth=(heap,kg=heap.kg)=>({...ahead({x:heap.x,z:heap.z,yaw:heap.yaw},heapRadius(kg)+.6+HALF),yaw:heap.yaw});
const near=(a,b)=>hypot(a.x-b.x,a.z-b.z)<1.5;
const same=(a,b)=>!!a&&!!b&&hypot(a.x-b.x,a.z-b.z)<.05&&abs(sin((a.yaw-b.yaw)/2))<.02;

// `extra` is what stands about that the map doesn't know of, `change` how far
// the ground is from the way the map made it, `gone` what has been cleared,
// `wet` where there is water.
export function createHauler({world,extra,change,gone,wet,dump,home,draw=()=>{}}){
 // Null while it is at Iron Ridge.
 let at=null,phase='home',time=0,load=0,leg=null,heaps=[],turn=0,stop=null,digger=null,search=null,came=null,over=true,turns=0,held=0,wait=0,tries=0,lost=false,away=false,effort=0;
 const truck={type:'dumpTruck',variant:0,scale:1},dirt={type:'dirtLoad',variant:0,scale:0,footprint:[1,1,0]};
 const site={x:0,z:0,hidden:new Set(),open:true,parts:[]};
 const pose=()=>leg?leg.at(time):at;
 const go=(p,l=null)=>{const here=pose();if(here)at={x:here.x,z:here.z,yaw:here.yaw};phase=p;leg=l;time=held=wait=tries=0;turns++;save();show()};
 const h={site,get at(){return pose()},get out(){return !!at||!!leg||away},get phase(){return phase},get load(){return load},get turns(){return turns},get held(){return held},get heaps(){return heaps},
  // True when it stands by its heap with nothing left to do.
  get idle(){return !at&&!leg&&!search||phase==='home'&&load<1&&!search},
  // Does it need somebody at the wheel, and does it stand still till then?
  get wanted(){return !!at&&(phase!=='wait'||!!search||!!leg)&&!(phase==='home'&&over&&!search)},
  get still(){return !!at&&phase!=='come'&&(!leg||!h.manned)},
  // How many drives have been looked for, so a planner can call it a day.
  get effort(){return effort},
  get driving(){return !!leg},get lost(){return lost},
  get solids(){const p=h.at;return p?vehicle('dumpTruck',p,'truck'):[]},
  ground,access,lay,begin,serve,leave(){if(phase==='wait')head('back')},finish(){over=true;stop=digger=null;if(phase==='wait')head('back')},add(kg){load+=kg;save();show()},
  room:kg=>phase==='wait'&&load+kg<=TRUCK_KG+1,tick,restore,parked:()=>!leg&&!!at&&!search,manned:false,retire(){at=leg=search=null;away=false;h.manned=false;phase='home';load=0;heaps=[];over=true;save();show()}};

 // Its own heaps are left out here, and put in by size where they matter.
 function* ground(mid){
  return yield* survey(mid,64,{extra:extra(mid,64),height:(x,z)=>natural(x,z),gone,ground:(x,z)=>abs(change(x,z))>.12&&!heaps.some(p=>p.kg>0&&hypot(p.x-x,p.z-z)<heapRadius(p.kg)+1.3)});
 }
 // Is there room to back in there, one way or the other?
 const backs=(land,to)=>[1,-1].filter(turn=>[2,4,5.2,6.5,7.9].every(d=>clearOf(land,body,bend(to,turn,d)))).length;
 // The bends it can back in there by, each with the place where that starts.
 function bends(land,to,gap=.3){
  const list=[];
  for(const turn of [1,-1])for(const long of [7.9,5.2]){
   const line=[];for(let d=0;d<=long+.01;d+=long/20)line.push(bend(to,turn,d));
   if(line.every(p=>clearOf(land,{...body,gap},p)))list.push({end:line.at(-1),line:line.reverse()});
  }
  // Side on it can simply drive up.
  if(to.side)list.push({end:to,line:[]});
  return list;
 }
 // It pulls away forwards, goes past the place it has to be, and backs in round
 // a bend. Tried both ways round, and the long way only when it has to be.
 function* drive(land,from,to,most,gaps=[.3]){
  const ends=bends(land,to,gaps.at(-1));for(const e of ends){const {end}=e;e.far=hypot(end.x-from.x,end.z-from.z)+4*(1-cos(Math.atan2(end.x-from.x,end.z-from.z)-end.yaw))}
  ends.sort((a,b)=>a.far-b.far);
  effort++;
  // The search feels its way round one end and joins the other in one sweep, so
  // each end gets its turn.
  for(const gap of gaps){
   const way=yield* seekAny(land,from,ends.map(e=>({...e.end,line:e.line})),{type:'dumpTruck',gap,most});yield;
   if(way)return [...way.runs,...way.pose.line.length?[{gear:-1,line:way.pose.line}]:[]];
   for(const e of ends){const runs=yield* seekDrive(land,from,e.end,{type:'dumpTruck',gaps:[gap],most});yield;if(runs)return [...runs,...e.line.length?[{gear:-1,line:e.line}]:[]]}
  }
  return null;
 }
 // --- Before the work starts ----------------------------------------------
 // A place for every spot the excavator digs from, and for the heaps. Ends with
 // null when the truck can't get to one of them.
 function* lay(stations,masses,land=null){
  const marks=stations.flatMap(s=>s.marks);let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity;
  for(const p of marks){a=min(a,p.x);b=max(b,p.x);c=min(c,p.z);d=max(d,p.z)}
  const mid={x:(a+b)/2,z:(c+d)/2},size=hypot(b-a,d-c)/2,total=masses.reduce((n,m)=>n+m,0);
  land??=yield* ground(mid);yield;
  // What the truck finds at each spot, with everything dug up to then.
  const spots=[],dug=[];let kg=0;
  for(const [i,st] of stations.entries()){
   const own=st.marks.map(p=>({x:p.x,z:p.z,r:.55}));dug.push(...own);
   const here=without(land,[...thin(dug),{x:st.x,z:st.z,r:MACHINE-.05}]),stops=stopsAt(st,here,st).filter(wide(here));yield;
   if(!stops.length)return null;
   spots.push({st,here,stops,kg,mass:masses[i]});kg+=masses[i];
  }
  // One heap if all of them can use it. A spot that can't gets one of its own.
  const heaps=[],stops=[],lanes=[];let seconds=0,todo=[...spots],bad=[],fails=0;
  while(todo.length){
   if(heaps.length>3||fails>2)return null;
   // The one with the least choice picks the heap.
   const hard=todo.reduce((a,b)=>b.stops.length<a.stops.length?b:a),rest=todo.reduce((n,s)=>n+s.mass,0);let all=[];
   for(const part of [1,.5,.25]){const most=max(hard.mass,min(HEAP,rest*part))*1.06;all=yield* yards(land,mid,size,marks,stations,most,heaps);if(all.length||most<=hard.mass*1.06)break}
   const left=all.filter(p=>!bad.some(q=>hypot(q.x-p.x,q.z-p.z)<3&&cos(q.yaw-p.yaw)>.9)).slice(0,60);if(!left.length)return null;
   let pick=null;
   for(const s of hard.stops.slice(0,3)){effort++;
    const gates=left.flatMap(p=>[mouth(p,0),mouth(p,p.most)].flatMap(m=>bends(hard.here,m)).map(({end})=>({...end,cost:p.score/2,heap:p})));
    const g=yield* seekAny(hard.here,s,gates,{type:'dumpTruck',gap:.3,most:900});yield;if(g){pick=g.pose.heap;break}
   }
   if(!pick)return null;
   let kg=0;const mine=[];
   for(const s of [hard,...todo.filter(s=>s!==hard)]){
    if(kg&&kg+s.mass>pick.most)continue;
    const was=mine.reduce((n,o)=>spots.indexOf(o)<spots.indexOf(s)?n+o.mass:n,0),r=yield* visit(s,pick,was,heaps);
    if(!r){if(s===hard)break;continue}
    mine.push(s);kg+=s.mass;stops[spots.indexOf(s)]={...r.stop,heap:heaps.length};seconds+=r.seconds;lanes.push(...r.lanes);
   }
   if(!mine.length){bad.push(pick);fails++;continue}
   heaps.push(pick);todo=todo.filter(s=>!mine.includes(s));
  }
  // From one heap to the next, where that changes.
  for(let i=1;i<stops.length;i++){
   const p=heaps[stops[i-1].heap],q=heaps[stops[i].heap];if(p===q)continue;
   const here=without(spots[i].here,heaps.map(h=>({x:h.x,z:h.z,r:heapRadius(h.most)-.65})).filter(h=>h.r>0&&hypot(h.x-q.x,h.z-q.z)>1)),go=to=>drive(here,mouth(p,p.most),to,1500,[.3,.16]),way=(yield* go(stops[i]))??(yield* go(mouth(q,0)))??(yield* round(here,mouth(p,p.most),mouth(q,0)));yield;
   if(!way)return null;lanes.push(thread(way));
  }
  // And a way in from wherever it comes from.
  const come=yield* arrival(land,mouth(heaps[stops[0].heap],0));if(!come)return null;lanes.push(thread(come));
  const trips=masses.reduce((n,m)=>n+ceil(m/TRUCK_KG),0);
  return {stops,lanes,heaps:heaps.map(({x,z,yaw,most})=>({x,z,yaw,most,kg:0})),trips,minutes:seconds/60+trips*.3};
 }
 // A drive as a few points, for what has to stay clear of it.
 const thread=runs=>runs.flatMap(r=>r.line.filter((_,i)=>i%3===0||i===r.line.length-1).map(({x,z})=>({x,z})));
 // There and back between a heap and one of the spots.
 function* visit({st,here:land,mass},heap,was,before){
  const from=mouth(heap,min(heap.most,was)),to=mouth(heap,min(heap.most,was+mass));
  const here=without(land,[...before.map(p=>({x:p.x,z:p.z,r:heapRadius(p.most)-.65})),{x:heap.x,z:heap.z,r:heapRadius(was)-.65}].filter(p=>p.r>0));yield;
  for(const s of stopsAt(st,here,to).slice(0,3)){
   const into=yield* drive(here,from,s,700,[.3,.16]);yield;if(!into)continue;
   const away=yield* drive(here,s,to,700,[.3,.16]);yield;if(!away)continue;
   return {stop:{x:s.x,z:s.z,yaw:s.yaw,bed:s.bed,side:s.side},lanes:[into,away].map(thread),seconds:(timed(here,into).seconds+timed(here,away).seconds)*max(1,ceil(mass/TRUCK_KG))};
  }
  return null;
 }
 const tight=(land,p)=>{const k=land.at(p.x,p.z);return max(0,2.6-(k<0?0:land.room[k]))};
 // Nobody needs every mark to know where the truck can't go.
 const thin=l=>{const seen=new Set();return l.filter(p=>{const k=Math.round(p.x*2)+','+Math.round(p.z*2);return !seen.has(k)&&seen.add(k)})};
 // Which spots for the excavator leave the truck a place beside it, once a strip
 // and the ones before it are dug.
 function access(land){return (own,dug)=>{const here=without(land,thin([...dug,...own].map(p=>({x:p.x,z:p.z,r:.55}))));const open=wide(here);return st=>stopsAt(st,here,st).filter(open).length}}
 // Does a place lead out to open ground, by way of gaps the truck fits through?
 function wide(land){
  const {n,room}=land,part=new Int32Array(n*n),size=[0],need=body.r+.2;
  return p=>{
   const from=land.at(p.x,p.z);if(from<0||room[from]<=need)return false;
   if(!part[from]){
    const list=[from],id=size.length;part[from]=id;const add=k=>{if(!part[k]&&room[k]>need){part[k]=id;list.push(k)}};
    for(let i=0;i<list.length;i++){const k=list[i],x=k%n;if(x)add(k-1);if(x<n-1)add(k+1);if(k>=n)add(k-n);if(k<n*(n-1))add(k+n)}
    size.push(list.length);
   }
   return size[part[from]]>OPEN;
  };
 }
 const touches=(s,p)=>{const u=p.x-s.x,v=p.z-s.z;return abs(u*cos(s.yaw)-v*sin(s.yaw))<1.7&&abs(u*sin(s.yaw)+v*cos(s.yaw))<HALF+.5};
 // Round the excavator, best first: near the work, but not over it.
 // with a way straight on from there, towards the heap.
 function stopsAt(st,land,heap,any=false){
  const list=[],{arc}=st,work=arc?.mid??0;
  // Tail first, or side on where there is less room, with the cab away from the
  // work so that nothing swings over it.
  for(const side of [0,1])for(let i=0;i<32;i++){
   const bed=i*PI/16;
   if(arc&&arc.to<4){const a=bed-arc.mid,b=Math.atan2(sin(a),cos(a));if(b<arc.from+.1||b>arc.to-.1)continue}
   const on={x:st.x+BED*sin(bed),z:st.z+BED*cos(bed)},turn=sin(bed-work)>=0?1:-1,s={...ahead({...on,yaw:bed+side*turn*PI/2},STOP-BED),yaw:bed+side*turn*PI/2,bed,side};let near=Infinity;
   for(const p of st.marks)near=min(near,hypot(p.x-on.x,p.z-on.z));
   if(near<1.9||!clearOf(land,body,s)||!side&&!backs(land,s)||side&&st.marks.some(p=>touches(s,p)))continue;if(any)return [s];
   const far=ahead(s,11);
   list.push({...s,score:4*side+.5*near+.25*hypot(far.x-heap.x,far.z-heap.z)+2*tight(land,ahead(s,7))+tight(land,far)});
  }
  return list.sort((p,q)=>p.score-q.score);
 }
 // Flat open ground for a heap, as near as it will do: every place and way to
 // face it, best first.
 function* yards(land,mid,size,marks,stations,most,found){
  const r=heapRadius(most),list=[];
  for(let d=size+r+5;d<48;d+=2.5,yield)for(let i=0;i<24;i++){
   const a=i*PI/12,x=snap(mid.x+d*sin(a)),z=snap(mid.z+d*cos(a)),k=land.at(x,z);
   if(k<0||land.room[k]<r+.8||land.berth[k]<r+.8||land.pace[k]||wet(x,z,0)||abs(change(x,z))>.1)continue;
   if([0,1,2,3,4,5].some(j=>land.pace[land.at(x+r*sin(j*PI/3),z+r*cos(j*PI/3))]>0))continue;
   if(marks.some(p=>hypot(p.x-x,p.z-z)<r+2.5)||stations.some(s=>hypot(s.x-x,s.z-z)<r+9)||found.some(p=>hypot(p.x-x,p.z-z)<r+heapRadius(p.most)+1))continue;
   const tip=hypot(natural(x+3,z)-natural(x-3,z),natural(x,z+3)-natural(x,z-3))/6;if(tip>.2)continue;
   for(let j=0;j<16;j++){
    const yaw=j*PI/8,p={x,z,yaw,most},m=mouth(p,most),first=mouth(p,0);
    if(!clearOf(land,body,m)||!clearOf(land,body,first)||marks.some(q=>hypot(q.x-m.x,q.z-m.z)<4.6)||stations.some(s=>hypot(s.x-m.x,s.z-m.z)<7.5)||found.some(q=>hypot(q.x-m.x,q.z-m.z)<heapRadius(q.most)+4.2))continue;
    const ways=backs(land,m),start=backs(land,first);if(!ways)continue;
    list.push({...p,score:d+tip*40+2*tight(land,ahead(m,7))+tight(land,ahead(m,11))-3*ways-3*start+.15*hypot(ahead(m,6).x-mid.x,ahead(m,6).z-mid.z)});
   }
  }
  return list.sort((p,q)=>p.score-q.score);
 }
 // Straight from where it stands when that is close by. Otherwise it comes into
 // sight from the edge, by road where there is one.
 function* arrival(land,to,far=false){
  const from=far?null:pose()??home.parked?.(),near=from&&hypot(from.x-land.x,from.z-land.z)<50;
  if(near){const runs=yield* drive(land,from,to,6000);if(runs)return runs}
  const o=home.place,out=yield* seekWayOut(land,to,{type:'dumpTruck',home:o});
  return out&&out.map(({gear,line})=>({gear:-gear,line:[...line].reverse()})).reverse();
 }

 // Out of sight, and back in from another side.
 function* round(land,from,to){
  const out=yield* seekWayOut(land,from,{type:'dumpTruck',home:home.place});if(!out)return null;yield;
  const back=yield* arrival(land,to,true);return back&&[...out,...back];
 }

 // --- At work ---------------------------------------------------------------
 // A new job. It sets off as soon as it is wanted.
 function begin(plan){heaps=plan.heaps.map(p=>({...p}));turn=0;over=false;stop=digger=null;save()}
 // The excavator stands here now, and wants the truck there.
 function serve(st,pos){
  if(over&&!heaps.length)return;
  over=false;if(!st)digger=null;else if(digger?.x!==st.x||digger.z!==st.z)digger={x:st.x,z:st.z,marks:thin(st.marks.map(p=>({x:p.x,z:p.z,r:.55})))};if(stop&&pos&&!same(stop,pos)&&phase==='wait')head('back');stop=pos;
 }
 const room=()=>heaps[turn];
 // Where it stands now it got in, so it gets out: it may be on the foot of one.
 const busy=from=>[...heaps.filter(p=>p.kg>0).map(p=>({x:p.x,z:p.z,r:min(heapRadius(p.kg)-.65,from?hypot(from.x-p.x,from.z-p.z)-HALF-1.25:99)})).filter(p=>p.r>0),...digger?[{x:digger.x,z:digger.z,r:MACHINE-.05},...digger.marks]:[]];
 // Work out a drive, a little in every step.
 function head(next){
  if(search)return;
  const from=pose()&&{...pose()},heap=room(),to=next==='there'?stop:mouth(heap,heap.kg+load);
  search={next,work:(function*(){
   const land=yield* ground({x:(to.x+(from?.x??to.x))/2,z:(to.z+(from?.z??to.z))/2});yield;
   const here=without(land,busy(from));yield;
   if(next==='come')return yield* arrival(here,to,away);
   if(next==='out')return yield* seekWayOut(here,from,{type:'dumpTruck',home:home.place});
   return yield* drive(here,from,to,8000,[.3,.16,.08]);
  })()};
 }
 function think(){
  for(let i=0;i<5&&search;i++){
   const mine=search,{done,value:found}=mine.work.next();if(!done)continue;
   // There is always the way it came.
   const value=found??(mine.next==='back'&&came&&tries>0?undo(came):null);if(mine.next==='there')came=value;
   search=null;if(value){lost=false;go(mine.next,timed(null,unpack(pack({pace:[],at:()=>0},value))))}
   else{wait=4;if(++tries>3)lost=true}
  }
 }
 // `manned` is true while somebody sits at the wheel. `free` says whether it may
 // move from one place to the next.
 function tick(dt,{manned=true,free=()=>true}={}){
  if(!at&&phase!=='come'&&(over||!stop))return false;
  think();
  if(wait>0){wait-=dt;return true}
  if(leg){
   if(phase!=='come'&&!manned)return false;
   const now=pose();
   for(const t of [dt,dt+.5])if(!free(now,leg.at(min(leg.seconds,time+t)))){
    held+=dt;
    // It isn't going to move, so look for a way round from here.
    if(held>6&&!search){const next=phase==='come'?'home':phase;held=0;at={x:now.x,z:now.z,yaw:now.yaw};if(phase!=='come'||digger)head(next)}
    return true;
   }
   held=0;time+=dt;if(time>=leg.seconds){const end=leg.at(leg.seconds);leg=null;at={x:end.x,z:end.z,yaw:end.yaw};
    if(phase==='out'){at=null;away=true;phase='come';tries=0;save();show();return true}
    away=false;go(phase==='there'?'wait':load>1?'drop':'home')}
   show();return true;
  }
  if(search)return true;
  if(!at){head('come');return true}
  if(phase==='home'){
   if(!over&&stop&&manned&&digger){
    const to=stop.heap??0;
    // Another heap from now on. By way of that, if there is no other.
    if(to!==turn){turn=to;tries=0}
    head(!tries||near(at,mouth(heaps[turn]))?'there':tries%2?'home':'out');return true;
   }
   // Another heap, or this one has grown.
   return false;
  }
  if(phase==='wait'){if(over||!stop)head('back');return false}
  if(phase==='drop'){
   const heap=room(),kg=min(load,dt/TIP*TRUCK_KG);
   if(dump(heap,kg,load-kg<1e-6)){load-=kg;heap.kg+=kg;if(load<1e-6){load=0;go('home')}else show()}
   return true;
  }
  return false;
 }
 function show(){
  site.parts.length=0;const p=h.at;
  if(p){
   const on=natural(p.x,p.z)+change(p.x,p.z);site.x=p.x;site.z=p.z;
   site.parts.push(Object.assign(truck,{x:p.x,z:p.z,yaw:p.yaw,on,lift:0}));
   if(load>2500)site.parts.push(Object.assign(dirt,{x:p.x,z:p.z,yaw:p.yaw,on,scale:1,lift:load>7000?0:-.3}));
  }
  draw();
 }
 // A drive is not kept. After a break it starts again from where it stood.
 function save(){
  const w=world();if(w.failed)return;
  const stands=at??(away&&heaps.length?mouth(room()):null);
  if(stands)w.set(KEY,{x:stands.x,z:stands.z,yaw:stands.yaw,phase:phase==='wait'||phase==='drop'||phase==='home'?phase:phase==='back'?'wait':'home',load,turn,heaps:heaps.map(p=>({...p}))});else if(w.get(KEY))w.remove(KEY);
 }
 async function restore(){
  await world().load([KEY]);const r=world().get(KEY),ok=Number.isFinite;if(!r||![r.x,r.z,r.yaw,r.load].every(ok)||!Array.isArray(r.heaps)||!r.heaps.every(p=>[p.x,p.z,p.yaw,p.kg].every(ok)))return null;
  at={x:r.x,z:r.z,yaw:r.yaw};phase=['wait','drop','home'].includes(r.phase)?r.phase:'home';load=r.load;turn=r.turn|0;heaps=r.heaps;over=true;show();return at;
 }
 return h;
}
