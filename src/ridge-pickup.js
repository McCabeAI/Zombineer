// The pickup at Iron Ridge. It comes in along the mine road with whoever
// rides in it, finds its own place to park by the dig, and lets them out. When the last of
// them is called away it takes everyone home again. It also looks after
// people on foot who have no work in their hands yet, or are on their way
// out. Worksite metres, seconds.
import {survey} from './map-solids.js';
import {seekParking,seekWayOut,lead,pack,packed,timed,unpack} from './park.js';
import {createHand,standby} from './crew-walk.js';
import {bench} from './diggers.js';
import {seats,freeSeats,hemmed} from './seats.js';
import {clash,depth,leftAt,person,scenery,vehicle} from './solids.js';

const {sin,cos,atan2,hypot,min,max,PI}=Math,TICK=.05;
// The mine road, straight past the dig. Distances run along it towards Camp,
// and across it to the far side.
const along={x:.87311,z:.48752},far={x:-along.z,z:along.x};
const at=(s,o)=>({x:s*along.x+o*far.x,z:15.52+s*along.z+o*far.z});
const IN=atan2(along.x,along.z)+PI,RING=9.3,LEAD=36,ROOM=13;
// Where it stands when nobody saw it arrive.
export const kerb={...at(-5,1.8),yaw:IN};
const ahead=(p,f,s=0)=>({x:p.x+f*sin(p.yaw)+s*cos(p.yaw),z:p.z+f*cos(p.yaw)-s*sin(p.yaw)});
const places=seats.pickup.places;
// The ground somebody crosses between standing at the truck and being aboard.
const steps=(p,i,from)=>{const to=places[i].cab?entry(p,i):ahead(p,seats.pickup.tailgate+.45,places[i].side);return [0,.5,1].map(u=>({x:from.x+(to.x-from.x)*u,z:from.z+(to.z-from.z)*u}))};
const entry=(p,i)=>places[i].cab?ahead(p,.2,1.8*places[i].side/Math.abs(places[i].side)):ahead(p,seats.pickup.tailgate);
const gate=i=>places[i].cab?i:'bed',climb=i=>places[i].cab?.6:1.2;
const body=p=>vehicle('pickup',p,'pickup');

// The same pickup works at any dig. `gate` is where people on foot come in, in
// worksite metres, `camp` which way the pickup goes home, in world metres, and
// `height` how high the land is. Without them it is Iron Ridge, on the mine road.
export function createRidgePickup({space,soil,site,haul=()=>null,gate:way=()=>at(27,3.7),camp=null,height,closed=()=>[],change=(x,z)=>{const s=site();return soil().height(x-s.x,z-s.z)}}){
 let truck=null,people=[],spare=0,tick=0,moving=false;
 // The drive being worked out, a little in every step so nothing stutters.
 let search=null,route;
 // Which state the ground is in. See advance().
 let now;
 // Machines turn and back up round the dig, so nobody parks within ROOM of its
 // middle.
 const SLICE=5;
 // What is in the way: the dig, the dump truck and its route, and every machine.
 // People move off, so they only count once they have been in the way a while.
 function* ground(people,round=null){
  const here=site(),out=p=>({...p,x:p.x+here.x,z:p.z+here.z}),extra=[{x:here.x,z:here.z,r:RING},...closed()];
  for(const s of space.movers()){
   if(s.of==='pickup'||s.who&&!people||s.lo>2.2)continue;
   extra.push(out(s.r?{x:s.x,z:s.z,r:s.r+(s.who?.45:.25)}:{x:s.x,z:s.z,yaw:s.yaw,w:s.w+.25,d:s.d+.25}));
  }
  for(const s of leftAt(here.x,here.z,110))extra.push(out({x:s.x,z:s.z,yaw:s.yaw,w:s.w,d:s.d}));
  // Room for everyone waiting their turn.
  for(const b of [standby,...Array.from({length:8},(_,i)=>bench(i))])extra.push(out({x:b.x,z:b.z,r:.55}));
  (haul()?.path??[]).forEach((p,i)=>{if(i%8===0)extra.push(out({x:p.x,z:p.z,yaw:p.yaw,w:1.6,d:3.9}))});
  return yield* survey(round??{x:here.x,z:here.z},64,{extra,height,gone:p=>!!here.hidden?.has(p),ground:(x,z)=>Math.abs(change(x,z))>.12});
 }
 const parkedOn=p=>{const {x,z}=site(),q=leftAt(x,z,110);return q.length>0&&!!clash(body(p),q,.02)};
 const world=p=>{const {x,z}=site();return {x:p.x+x,z:p.z+z,yaw:p.yaw}};
 // home is the way to Camp, along the mine road.
 const home=()=>camp??world({...at(400,0),yaw:0});
 // The road goes on past the ground that was looked at, as far as it is clear.
 const further=(land,add,gate)=>{
  const {x,z}=site(),solid=scenery({...site(),hidden:site().hidden},LEAD+75),all=lead(land,gate,LEAD),shut=all.findLastIndex(p=>clash(body({x:p.x-x,z:p.z-z,yaw:p.yaw}),solid,.02)),more=all.slice(shut+1);
  if(more.length)add(more);
 };
 function* planIn(from=null){
  const land=yield* ground(!!from),{x,z}=site(),n=truck?.riders.length??2;
  const found=yield* seekParking(land,{x,z,r:RING+.4},{people:max(1,n),loads:2,home:home(),clear:q=>[[-2.5,-1],[-2.5,1],[2.5,-1],[2.5,1]].every(([f,s])=>{const p=ahead(q,f,s);return hypot(p.x-x,p.z-z)>ROOM}),start:from&&world(from)});
  if(found.error)return null;
  if(!from)further(land,more=>{const r=found.into[0];if(r.gear>0)r.line=[...more,...r.line]},found.from);
  return {kind:'in',runs:pack(land,found.into),away:pack(land,found.away)};
 }
 function* planOut(from,people){
  const land=yield* ground(people,hypot(from.x,from.z)>30?world(from):null),runs=yield* seekWayOut(land,world(from),{home:home()});
  // The way out it was sure of when it chose the spot, if the ground is still
  // the way it was then.
  if(!runs)return truck?.away&&!people&&even(truck.away)?{kind:'out',runs:truck.away}:null;
  const last=runs.at(-1),end=last.line.at(-1);
  if(last.gear>0)further(land,more=>{last.line=[...last.line,...more.reverse().map(p=>({...p,yaw:end.yaw}))]},{...end,yaw:end.yaw+PI,speed:30/3.6});
  return {kind:'out',runs:pack(land,runs)};
 }
 // Has anybody dug or piled dirt where its wheels would go?
 const rough=p=>[-2.5,-1.25,0,1.25,2.5].some(f=>[-.9,0,.9].some(s=>{const q=ahead(p,f,s);return Math.abs(change(q.x,q.z))>.2}));
 const even=runs=>!unpack(runs).some(({line})=>line.some(rough));
 // The same drive from the saved numbers, in worksite metres.
 const retrace=p=>{const leg=timed(null,unpack(p.runs));return {seconds:leg.seconds,at(t){const q=leg.at(t),{x,z}=site();return {x:q.x-x,z:q.z-z,yaw:q.yaw}}}};
 const plan=(work,then)=>{search={work,then}};
 function think(){
  for(let i=0;i<SLICE&&search;i++){
   const now=search,{done,value}=now.work.next();
   if(done){search=null;now.then(value&&{plan:value,leg:retrace(value)})}
  }
 }
 const pose=()=>!truck||truck.phase==='due'?null:truck.leg?truck.leg.at(truck.time):truck.spot;
 // Nobody gets out onto somebody.
 const clear=p=>!space.movers().some(s=>s.of!=='pickup'&&s.lo<1.7&&depth({...person({...p,lift:0},'x')[0],r:.45},s)>0);
 const figure=p=>({type:'driver',scale:1,variant:0,x:p.x,z:p.z,yaw:p.yaw??0,lift:soil().height(p.x,p.z)});
 const stroll=(p,who=figure(p))=>createHand(soil,who,space,who);
 const walker=(id,from,phase,to,turn)=>{const hand=stroll(from);people.push({id,hand,phase,time:0});if(to)hand.go(to,turn);return people.at(-1)};
 const aside=()=>{for(let i=0;i<12;i++){const b=bench(i);if(people.every(p=>p.phase!=='here'||hypot((p.goal??p.hand.person).x-b.x,(p.goal??p.hand.person).z-b.z)>.5))return b}return bench(0)};
 const off=p=>{p.phase='off';p.time=0;p.hand.go(way())};

 let doorOf=null;
 const climbOut=p=>{const q=space.spot(doorOf?.at??kerb);Object.assign(p.hand.person,{x:q.x,z:q.z,variant:0,lift:soil().height(q.x,q.z)});p.phase='here'};
 const yard={
  get pose(){return pose()},get here(){return !!truck&&truck.phase!=='due'},get phase(){return truck?.phase??null},
  // No way out for it, the way the ground lies now.
  get trapped(){return !!truck?.trapped},
  // It stands here with nobody in it and nobody about.
  get alone(){return truck?.phase==='parked'&&!truck.riders.length&&!people.length},get moving(){return moving},
  // Everything of ours that is solid. Somebody climbing in or out leans on it.
  get solids(){const p=pose();return [...p?body(p):[],...people.filter(q=>q.phase!=='in'&&!q.busy&&!(q.seat!==undefined&&q.phase!=='to'&&q.hand.person.lift>.3)).flatMap(q=>person(q.hand.person)),
   // Where somebody getting in or out stands, kept free until they are done.
   ...p?people.filter(q=>q.phase==='up'||q.phase==='down').flatMap(q=>steps(p,q.seat,q.phase==='up'&&q.from||entry(p,q.seat)).flatMap(a=>person({...q.hand.person,...a,lift:0},q.hand.person))):[]]},
  get people(){return people.map(p=>p.hand.person)},
  // How many have got to the heap, and whether somebody has the dump truck.
  get loading(){return people.filter(p=>p.post>0&&p.there).length},get shovelling(){return people.filter(p=>p.busy).map(p=>p.post-1)},get driver(){return people.some(p=>p.phase==='in')},get idle(){return people.some(p=>p.phase==='here'||p.phase==='in')},
  get parts(){
   const p=pose(),list=people.filter(q=>q.phase!=='in'&&!q.busy).map(q=>q.hand.person);if(!p)return list;
   const bed=truck.riders.filter(r=>!places[r.seat].cab);
   return [{type:'crewPickup',scale:1,...p,variant:8*bed.reduce((m,r)=>m|1<<r.seat,0),riders:bed.map(r=>({...ahead(p,places[r.seat].along,places[r.seat].side),yaw:p.yaw,lift:seats.pickup.floor}))},...list];
  },
  // Look for a way in before anybody sets off. `reachable` says whether there is
  // one, and is undefined until it is known.
  scout(){if(search||truck)return;route=undefined;plan(planIn(),found=>{route=found||false})},
  get reachable(){return route===undefined?undefined:!!route},
  // The crew moves on to a dig close by. The pickup stays where it stands, and
  // that dig looks after it from now on. Null while somebody is at its doors.
  release(){
   if(truck?.phase!=='parked'||search||people.some(p=>['to','up','down'].includes(p.phase)))return null;
   const given={spot:world(truck.spot),riders:truck.riders,away:truck.away,trapped:truck.trapped};truck=null;return given;
  },
  accept({spot,riders,away,trapped}){const {x,z}=site();truck={phase:'parked',time:0,wait:0,held:0,spot:{x:spot.x-x,z:spot.z-z,yaw:spot.yaw},riders,away,trapped}},
  // They have reached the mine road.
  arrive(ids){
   const taken=[];truck={phase:'due',time:0,wait:0,held:0,riders:ids.map(id=>{const seat=freeSeats('pickup',{taken})[0].i;taken.push(seat);return {id,seat}})};moving=true;
  },
  // Work for one of the people standing by. The crew takes them from here.
  take(near){
   const some=people.filter(p=>p.phase==='here'),idle=some.length?some:people.filter(p=>p.phase==='in');if(!idle.length)return null;
   // Whoever has no spot of their own yet.
   const d=p=>(p.post===undefined?0:100)+(near?hypot(p.hand.person.x-near.x,p.hand.person.z-near.z):0),p=idle.reduce((a,b)=>d(b)<d(a)?b:a);
   if(p.phase==='in')climbOut(p);
   people=people.filter(q=>q!==p);const {x,z,yaw}=p.hand.person;return {x,z,yaw};
  },
  // Somebody has come on foot.
  // Called back before they were out of sight, they just turn round.
  enter(id,from){const gone=people.find(p=>p.id===id&&p.phase==='off'),p=gone??walker(id,space.spot(from?{x:from.x-site().x,z:from.z-site().z,yaw:from.yaw}:way()),'here');delete p.back;p.phase='here';p.time=0;const b=aside();p.goal=b;p.hand.go(b,b.yaw);moving=true},
  // Wanted again, for a dig close by, before they were out of sight. They come
  // back to where they were and wait there until that dig takes them.
  // They have been getting in or out for far too long. Whatever it was, they
  // get down and walk.
  drop(id){
   const p=people.find(p=>p.id===id&&p.phase!=='off'),r=truck?.riders.find(r=>r.id===id);if(!p&&!r)return;
   if(r)truck.riders=truck.riders.filter(o=>o!==r);
   const spot=p?.hand.person??(truck.spot?entry(truck.spot,r.seat):way());people=people.filter(q=>q!==p);
   const q=walker(id,space.spot({x:spot.x,z:spot.z,yaw:spot.yaw??0}),'off');off(q);moving=true;
  },
  recall(id,on){
   const p=people.find(p=>p.id===id&&p.phase==='off');if(!p||!!p.back===on)return;
   if(on){p.back=true;p.time=0;const b=aside();p.hand.go(b,b.yaw)}else{delete p.back;off(p)}
   moving=true;
  },
  // Where they stand, for the dig that takes them on. They are gone from here.
  claim(id){const p=people.find(p=>p.id===id&&p.phase==='off');if(!p)return null;people=people.filter(q=>q!==p);moving=true;return world(p.hand.person)},
  // Spots for a job that moves dirt by truck: the driver's door first, then
  // along the heap. Without any, everyone comes back to the side.
  crew(posts,door){
   doorOf=door;
   if(posts)posts.forEach((q,i)=>{
    const mine=people.find(p=>p.post===i);
    if(mine){if(mine.phase==='here'&&hypot(mine.goal.x-q.x,mine.goal.z-q.z)>.3){mine.goal=q;mine.there=mine.busy=false;mine.hand.go(q,q.yaw)}return}
    const p=people.find(p=>p.phase==='here'&&p.post===undefined);if(!p)return;
    p.post=i;p.there=false;p.goal=q;p.hand.go(q,q.yaw);
   });
   for(const p of people)if(p.post!==undefined&&!posts?.[p.post]){
    if(p.phase==='in'){if(!posts&&!door.home)continue;climbOut(p)}
    delete p.post;p.there=p.busy=false;const b=aside();p.goal=b;p.hand.go(b,b.yaw);
   }
  },
  // While they shovel, the heap's own figures stand in for them.
  shovel(spots){for(const p of people){p.busy=!!spots&&p.post>0&&!!p.there&&p.phase==='here';if(p.busy){const {x,z}=spots[p.post-1];Object.assign(p.hand.person,{x,z})}}},
  // Somebody is going home from where they stand.
  leave(id,from,ride){
   if(ride&&truck&&truck.phase==='parked'&&!truck.trapped){
    const taken=[...truck.riders.map(r=>r.seat),...people.flatMap(p=>p.seat??[])],seat=freeSeats('pickup',{taken})[0]?.i??places.findIndex((_,i)=>!taken.includes(i));
    // Any place nobody has claimed will do. In the bed they sort it out by who
    // gets there first.
    if(seat>=0){const p=walker(id,from,'to');p.seat=seat;p.hand.go(entry(truck.spot,seat));return true}
   }
   off(walker(id,from,'off'));return false;
  },
  // `lie` is different whenever the ground is, and null while that is still
  // being read from the save.
  advance(dt,heard=()=>{},lie){
   now=lie;
   if(!truck&&!people.length&&!search){moving=false;return false}
   spare+=dt;moving=false;
   while(spare>=TICK-1e-9){spare-=TICK;step(TICK,heard)}
   return moving;
  },
  get save(){
   if(!truck&&!people.length)return null;
   return {truck:truck&&{phase:truck.phase,time:truck.time,spot:truck.spot&&{...truck.spot},plan:truck.plan&&structuredClone(truck.plan),...truck.away&&{away:truck.away},...truck.trapped&&{trapped:true},riders:truck.riders.map(r=>({...r}))},
    people:people.map(p=>({id:p.id,phase:p.phase,x:p.hand.person.x,z:p.hand.person.z,yaw:p.hand.person.yaw,...p.seat!==undefined&&{seat:p.seat}}))};
  },
  restore(r){
   const ok=Number.isFinite,spot=p=>p&&ok(p.x)&&ok(p.z)&&ok(p.yaw),seat=q=>places[q.seat]&&typeof q.id==='string',t=r.truck;
   if(t&&(!['due','in','parked','out'].includes(t.phase)||!ok(t.time)||!Array.isArray(t.riders)||!t.riders.every(seat)||t.phase==='parked'&&!spot(t.spot)||['in','out'].includes(t.phase)&&(t.phase!==t.plan?.kind||!packed(t.plan.runs))||t.away&&!packed(t.away)))throw Error('Damaged pickup');
   if(!Array.isArray(r.people)||!r.people.every(p=>spot(p)&&typeof p.id==='string'&&(!['to','up','down'].includes(p.phase)||seat(p))))throw Error('Damaged pickup');
   truck=t?{phase:t.phase,time:t.time,wait:0,held:0,spot:t.spot,plan:t.plan,away:t.away,trapped:!!t.trapped,leg:t.plan&&retrace(t.plan),riders:t.riders}:null;
   people=[];
   // Somebody halfway in is in, and somebody halfway out is out.
   for(const p of r.people){
    if(p.phase==='up'){truck.riders.push({id:p.id,seat:p.seat,home:true});continue}
    const q=walker(p.id,p.phase==='down'?{...entry(truck.spot,p.seat),yaw:p.yaw}:p,p.phase);if(p.seat!==undefined)q.seat=p.seat;
    if(p.phase==='off')off(q);
    else if(p.phase==='to'){q.hand.go(entry(truck.spot,q.seat))}
    else if(p.phase==='in')q.phase='here';
    else if(p.phase==='down'){delete q.seat;q.phase='here';q.late=true}
   }
   moving=true;
  },
  // For a town that has the pickup here but no note of where.
  park(spot=kerb){truck={phase:'parked',time:0,wait:0,held:0,spot:{...spot},riders:[]};moving=true}};

 function stop(spot){truck.away=truck.leg&&truck.time>=truck.leg.seconds-.1?truck.plan?.away:undefined;Object.assign(truck,{phase:'parked',spot:{x:spot.x,z:spot.z,yaw:spot.yaw},leg:null,plan:null,time:0,held:0,wait:0})}
 function step(dt,heard){
  tick+=dt;think();
  for(const p of [...people])one(p,dt,heard);
  if(!truck)return;
  const {phase}=truck;truck.wait-=dt;
  if(phase==='due'){
   moving=true;if(truck.wait>0||search)return;
   const go=found=>Object.assign(truck,found,{phase:'in',time:0,held:0});
   // Worked out before they set off.
   if(route){go(route);route=undefined;return}
   plan(planIn(),found=>{
    if(found)return void go(found);
    truck.wait=2;truck.time+=6;if(truck.time<=20)return;
    // No way in after all. At a dig away from the mine road they turn round.
    if(camp){const ids=truck.riders.map(r=>r.id);truck=null;heard({kind:'turned back',ids});return}
    stop({...at(60,2.2),yaw:IN});
   });
   return;
  }
  if(phase==='in'||phase==='out'){
   moving=true;const here=pose(),{leg,time}=truck;
   if(time>=leg.seconds){
    if(phase==='in')return stop(here);
    const ids=truck.riders.map(r=>r.id);truck=null;heard({kind:'set off',ids});return;
   }
   // It stops short of anything in its way, and of ground that has been dug
   // since it set off. A car somebody has left won't move off, so it keeps room
   // to back away from that.
   if([dt,.35,.8].every(t=>space.free(body(here),body(leg.at(time+t))))&&!rough(world(leg.at(time+.8)))&&[1.3,1.8,2.4].every(t=>!parkedOn(leg.at(time+t)))){truck.time+=dt;truck.held=0;return}
   truck.held+=dt;
   // Somebody stays in the way, so look for a way round them.
   if(truck.held>5&&!(truck.wait>0)&&!search){
    truck.wait=6;
    plan(phase==='in'?planIn(here):planOut(here,true),found=>{if(found&&truck?.phase===phase&&truck.held>0)Object.assign(truck,found,{time:0,held:0})});
   }
   if(truck.held>(phase==='in'?25:60)){search=null;stop(here);truck.stuck=phase==='out'}
   return;
  }
  // Parked. Let people out one at a time at each door, and off the tailgate.
  const boarding=people.some(p=>p.phase==='to'||p.phase==='up');
  const out=truck.riders.filter(r=>truck.stuck||!r.home);
  if(out.length){
   moving=true;
   for(const r of out){
    const taken=truck.riders.filter(o=>o!==r).map(o=>o.seat),spot=entry(truck.spot,r.seat);
    if(people.some(p=>p.phase==='down'&&gate(p.seat)===gate(r.seat))||hemmed('pickup',r.seat,taken)||!clear(spot))continue;
    truck.riders=truck.riders.filter(o=>o!==r);
    const p=walker(r.id,{...spot,yaw:truck.spot.yaw},'down');p.seat=r.seat;p.walks=!!truck.stuck;one(p,0,heard);
   }
   if(!truck.riders.length)truck.stuck=false;
   return;
  }
  if(truck.trapped){
   // Nobody waits in it, or climbs in, while it can't go anywhere.
   if(truck.riders.length&&!people.some(p=>p.phase==='up')){truck.stuck=moving=true;return}
   for(const p of people)if(p.phase==='to')walk(p,heard);
  }
  look(dt);
  if(truck.riders.length&&!boarding){
   moving=true;if(truck.wait>0||search||now===null)return;
   plan(planOut(truck.spot),found=>{
    // Somebody may have turned up to ride, or the work begun again, meanwhile.
    if(truck?.phase!=='parked'||!truck.riders.length||people.some(p=>p.phase==='to'||p.phase==='up'))return;
    if(found){truck.time=0;Object.assign(truck,found,{phase:'out',held:0})}
    else{truck.wait=3;truck.held+=6;if(truck.held>45||truck.held>6&&truck.away&&!even(truck.away)){truck.trapped=truck.stuck=true;truck.seen=now}}
   });
  }
 }
 const walk=(p,heard)=>{delete p.seat;off(p);heard({kind:'on foot',id:p.id})};
 // While it stands here the ground may change round it. They look for another
 // way out when the last one is gone, and when there is none they look again
 // once the ground is different, or whatever else was in the way may have moved.
 const AGAIN=6,LATER=40;
 function look(dt){
  truck.since=(truck.since??AGAIN)+dt;
  if(now===undefined||now===null||search||truck.riders.length||truck.since<AGAIN)return;
  if(truck.seen===now&&!truck.fails&&!(truck.trapped&&!truck.missed&&truck.since>LATER))return;
  truck.since=0;truck.seen=now;
  if(!truck.trapped&&truck.away&&even(truck.away)){truck.fails=0;return}
  plan(planOut(truck.spot),found=>{
   if(truck?.phase!=='parked')return;
   if(found)Object.assign(truck,{away:found.plan.runs,trapped:false,missed:false,fails:0});
   // Twice, in case a machine was only passing.
   else if(truck.trapped||(truck.fails=(truck.fails??0)+1)>1)Object.assign(truck,{trapped:true,fails:0});
  });
 }
 function one(p,dt,heard){
  const {hand}=p,me=hand.person;p.time+=dt;
  if(p.phase==='up'||p.phase==='down'){
   moving=true;
   const t=min(1,p.time/climb(p.seat)),u=p.phase==='up'?t:1-t,seat=places[p.seat],from=p.phase==='up'?p.from:entry(truck.spot,p.seat),base=soil().height(from.x,from.z);
   if(seat.cab){if(p.phase==='up')me.yaw=atan2(truck.spot.x-me.x,truck.spot.z-me.z);else me.yaw=atan2(me.x-truck.spot.x,me.z-truck.spot.z)}
   else{
    const up=min(1,u*2),over=max(0,u*2-1),spot=ahead(truck.spot,seat.along,seat.side),edge=ahead(truck.spot,seats.pickup.tailgate+.45,seat.side);
    const a={x:from.x+(edge.x-from.x)*up,z:from.z+(edge.z-from.z)*up};
    Object.assign(me,{x:a.x+(spot.x-a.x)*over,z:a.z+(spot.z-a.z)*over,lift:base+(seats.pickup.floor-base)*up,yaw:truck.spot.yaw,variant:up<1||over>0&&over<1?Math.round(4*sin(t*12)):0});
   }
   if(t<1)return;
   if(p.phase==='up'){people=people.filter(q=>q!==p);truck.riders.push({id:p.id,seat:p.seat,home:true});truck.wait=.8;return}
   delete p.seat;me.lift=soil().height(me.x,me.z);p.phase='here';p.time=0;p.late=true;
  }
  if(p.late){
   // Out, and ready for whatever needs doing.
   p.late=false;if(p.walks){off(p);heard({kind:'on foot',id:p.id});return}
   const b=aside();p.goal=b;hand.go(b,b.yaw);heard({kind:'here',id:p.id});return;
  }
  const was=hand.walking;hand.advance(dt);if(was)moving=true;
  if(p.phase==='off'&&(p.back?p.time>240:!hand.walking||p.time>40)){people=people.filter(q=>q!==p);moving=true;return}
  if(p.phase==='here'&&p.post!==undefined&&!p.there&&!hand.walking){
   if(hypot(me.x-p.goal.x,me.z-p.goal.z)<1.6){p.there=true;if(p.post===0)p.phase='in'}
   else hand.go(p.goal,p.goal.yaw);
  }
  if(p.phase!=='to')return;
  moving=true;
  // One at a time at each door. At the tailgate they line up behind it.
  const cab=places[p.seat].cab,reach=q=>hypot(q.hand.person.x-back.x,q.hand.person.z-back.z),back=entry(truck.spot,p.seat);
  const queue=people.some(q=>q!==p&&q.phase==='up'&&gate(q.seat)===gate(p.seat)),line=cab?0:queue+people.filter(q=>q!==p&&q.phase==='to'&&!places[q.seat].cab&&(reach(q)<reach(p)||reach(q)===reach(p)&&people.indexOf(q)<people.indexOf(p))).length;
  const gap=reach(p);
  // In the bed, whoever is first goes to the front.
  const other=cab?p.seat:freeSeats('pickup',{taken:[...truck.riders.map(r=>r.seat),0,1]})[0].i;
  // Nobody climbs in through whoever is still stepping back.
  const jam=()=>steps(truck.spot,other,me).some(a=>people.some(q=>q!==p&&q.phase!=='in'&&!q.busy&&q.hand.person.lift<.3&&hypot(a.x-q.hand.person.x,a.z-q.hand.person.z)<min(.86,hypot(me.x-q.hand.person.x,me.z-q.hand.person.z)-.01)));
  if(gap<.55&&!queue&&!jam()){
   const was=people.find(q=>q!==p&&q.seat===other);if(was)was.seat=p.seat;p.seat=other;
   p.phase='up';p.time=0;p.from={x:me.x,z:me.z};return;
  }
  if(p.time<1)return;
  p.time=0;const want=cab?back:ahead(truck.spot,seats.pickup.tailgate-1.15*line);
  if(!hand.walking&&!line)p.tries=(p.tries??0)+1;
  // Held up for a whole second. Look for another way to the place in line.
  const held=hypot(me.x-want.x,me.z-want.z)>.3&&p.was&&hypot(p.was.x-me.x,p.was.z-me.z)<.05;p.was={x:me.x,z:me.z};
  if(held||!p.goal||hypot(p.goal.x-want.x,p.goal.z-want.z)>.3||!hand.walking&&hypot(me.x-want.x,me.z-want.z)>.5){p.goal=want;hand.go(want,cab?undefined:truck.spot.yaw)}
  if(p.tries>10){
   walk(p,heard);
   // The last of them couldn't get to it either, so it stays until that changes.
   if(now!==undefined&&!truck.riders.length&&!people.some(q=>q.phase==='to'||q.phase==='up'))Object.assign(truck,{trapped:true,missed:true,seen:now});
  }
 }
 return yard;
}
