// The pickup at Iron Ridge. It comes in along the mine road with whoever
// rides in it, pulls over below the dig, and lets them out. When the last of
// them is called away it takes everyone home again. It also looks after
// people on foot who have no work in their hands yet, or are on their way
// out. Worksite metres, seconds.
import {journey} from './drive-motion.js';
import {createHand} from './crew-walk.js';
import {bench} from './diggers.js';
import {seats,freeSeats,hemmed} from './seats.js';
import {clash,depth,person,scenery,vehicle} from './solids.js';

const {sin,cos,atan2,hypot,min,max,floor,ceil,PI}=Math,TICK=.05;
// The mine road, straight past the dig. Distances run along it towards Camp,
// and across it to the far side.
const along={x:.87311,z:.48752},far={x:-along.z,z:along.x};
const at=(s,o)=>({x:s*along.x+o*far.x,z:15.52+s*along.z+o*far.z});
const where=p=>{const z=p.z-15.52;return {s:p.x*along.x+z*along.z,o:p.x*far.x+z*far.z}};
const OUT=atan2(along.x,along.z),IN=OUT+PI,ROAD=30/3.6,EDGE=95,LANE=1.45,SWING=5,RING=9.3;
// Where it pulls over, best first. The first one is kept free for it.
const kerbs=[[-5,1.8],[10,1.8],[22,1.8],[34,1.8],[46,1.8]];
export const kerb={...at(...kerbs[0]),yaw:IN};
const ahead=(p,f,s=0)=>({x:p.x+f*sin(p.yaw)+s*cos(p.yaw),z:p.z+f*cos(p.yaw)-s*sin(p.yaw)});
const places=seats.pickup.places;
const entry=(p,i)=>places[i].cab?ahead(p,.2,1.8*places[i].side/Math.abs(places[i].side)):ahead(p,seats.pickup.tailgate);
const gate=i=>places[i].cab?i:'bed',climb=i=>places[i].cab?.6:1.2;
const body=p=>vehicle('pickup',p,'pickup');

// Record a whole drive once, as one or more runs with a stop between them.
// Where it is depends only on the time.
function record(runs,yaw){
 const pose={...runs[0][0],yaw},frames=[{...pose}];
 for(const marks of runs){
  const points=[{...marks[0],speed:ROAD}];let metres=0;
  for(let i=1;i<marks.length;i++){
   const a=marks[i-1],b=marks[i],d=hypot(b.x-a.x,b.z-a.z),n=ceil(d/.5);metres+=d;
   for(let j=1;j<=n;j++)points.push({x:a.x+(b.x-a.x)*j/n,z:a.z+(b.z-a.z)*j/n,speed:ROAD,offroad:false,avoiding:false});
  }
  const trip=journey({points,metres},pose,false,{topKph:130});
  for(let done=false;!done&&frames.length<4000;){done=trip.advance(TICK);frames.push({x:pose.x,z:pose.z,yaw:pose.yaw})}
 }
 return {frames,seconds:(frames.length-1)*TICK,at(t){
  const n=max(0,min(frames.length-1,t/TICK)),a=frames[floor(n)],b=frames[min(frames.length-1,floor(n)+1)],u=n%1;
  return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,yaw:a.yaw+atan2(sin(b.yaw-a.yaw),cos(b.yaw-a.yaw))*u};
 }};
}
// Ease across the road from one line to another.
const ease=(s0,o0,s1,o1)=>Array.from({length:13},(_,i)=>{const u=i/12;return at(s0+(s1-s0)*u,o0+(o1-o0)*u*u*(3-2*u))});
const inLeg=({s,o})=>record([[at(EDGE,-LANE),...ease(s+22,-LANE,s+8,o),at(s,o)]],IN);
// Turn round in the road: nose out to one side, back up, and head home.
function outLeg(pose,{run=0,side=-1}={}){
 const {s,o}=where(pose),here={x:pose.x,z:pose.z},home=s=>[...ease(s+3,o,s+17,LANE),at(EDGE,LANE)];
 if(cos(pose.yaw-OUT)>.5)return record([[here,...home(s)]],pose.yaw);
 const u=s-run,quarter=f=>Array.from({length:10},(_,i)=>at(...f(i/9*PI/2)));
 const nose=quarter(a=>[u-SWING*sin(a),o+side*SWING*(1-cos(a))]),back=quarter(a=>[u-SWING*(2-cos(a)),o+side*SWING*(1-sin(a))]);
 return record([[here,...nose],back,[back.at(-1),...home(u-2*SWING)]],pose.yaw);
}

export function createRidgePickup({space,soil,site,haul=()=>null,gate:way=()=>at(27,3.7)}){
 let truck=null,people=[],spare=0,tick=0,moving=false;
 // What stands still round here, as far as a plan can know.
 const standing=()=>[...scenery(site()),...space.movers().filter(s=>!s.who&&s.of!=='pickup'&&!(haul()&&s.of==='truck'))];
 const roomy=(p,list)=>[...body(p)].every(b=>!clash([{...b,w:b.w+.2,d:b.d+.2}],list,.01))&&
  [-2.4,0,2.4].every(f=>[-1,1].every(s=>{const q=ahead(p,f,s);return hypot(q.x,q.z)>RING&&Math.abs(soil().height(q.x,q.z))<.12}));
 const open=(leg,list)=>leg.frames.every((p,i)=>i%6&&i<leg.frames.length-1||roomy(p,list));
 function planIn(){
  const list=standing(),path=haul()?.path??[];
  for(const [s,o] of kerbs){
   const leg=inLeg({s,o}),stop={...at(s,o),yaw:IN},me=body(stop).map(b=>({...b,w:b.w+.3,d:b.d+.3}));
   if(path.every((p,i)=>i%6||!clash(vehicle('dumpTruck',p,'truck'),me))&&open(leg,list))return {leg,plan:{kind:'in',s,o}};
  }
  return null;
 }
 function planOut(pose){
  const list=standing();
  if(cos(pose.yaw-OUT)>.5){const leg=outLeg(pose);return open(leg,list)?{leg,plan:{kind:'out',from:pose}}:null}
  for(let run=2;run<46;run+=2)for(const side of [-1,1]){
   const leg=outLeg(pose,{run,side});if(open(leg,list))return {leg,plan:{kind:'out',from:pose,run,side}};
  }
  return null;
 }
 const retrace=p=>p.kind==='in'?inLeg(p):outLeg(p.from,p);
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
  get pose(){return pose()},get here(){return !!truck&&truck.phase!=='due'},get phase(){return truck?.phase??null},get moving(){return moving},
  // Everything of ours that is solid. Somebody climbing in or out leans on it.
  get solids(){const p=pose();return [...p?body(p):[],...people.filter(q=>q.phase!=='in'&&!q.busy&&!(q.seat!==undefined&&q.phase!=='to'&&q.hand.person.lift>.3)).flatMap(q=>person(q.hand.person))]},
  get people(){return people.map(p=>p.hand.person)},
  // How many have got to the heap, and whether somebody has the dump truck.
  get loading(){return people.filter(p=>p.post>0&&p.there).length},get shovelling(){return people.filter(p=>p.busy).map(p=>p.post-1)},get driver(){return people.some(p=>p.phase==='in')},get idle(){return people.some(p=>p.phase==='here'||p.phase==='in')},
  get parts(){
   const p=pose(),list=people.filter(q=>q.phase!=='in'&&!q.busy).map(q=>q.hand.person);if(!p)return list;
   const bed=truck.riders.filter(r=>!places[r.seat].cab);
   return [{type:'crewPickup',scale:1,...p,variant:8*bed.reduce((m,r)=>m|1<<r.seat,0),riders:bed.map(r=>({...ahead(p,places[r.seat].along,places[r.seat].side),yaw:p.yaw,lift:seats.pickup.floor}))},...list];
  },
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
  enter(id){const gone=people.find(p=>p.id===id&&p.phase==='off'),p=gone??walker(id,space.spot(way()),'here');p.phase='here';p.time=0;const b=aside();p.goal=b;p.hand.go(b,b.yaw);moving=true},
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
   if(ride&&truck&&truck.phase==='parked'){
    const taken=[...truck.riders.map(r=>r.seat),...people.flatMap(p=>p.seat??[])],seat=freeSeats('pickup',{taken})[0];
    if(seat){const p=walker(id,from,'to');p.seat=seat.i;p.hand.go(entry(truck.spot,seat.i));return true}
   }
   off(walker(id,from,'off'));return false;
  },
  advance(dt,heard=()=>{}){
   if(!truck&&!people.length){moving=false;return false}
   spare+=dt;moving=false;
   while(spare>=TICK-1e-9){spare-=TICK;step(TICK,heard)}
   return moving;
  },
  get save(){
   if(!truck&&!people.length)return null;
   return {truck:truck&&{phase:truck.phase,time:truck.time,spot:truck.spot&&{...truck.spot},plan:truck.plan&&structuredClone(truck.plan),riders:truck.riders.map(r=>({...r}))},
    people:people.map(p=>({id:p.id,phase:p.phase,x:p.hand.person.x,z:p.hand.person.z,yaw:p.hand.person.yaw,...p.seat!==undefined&&{seat:p.seat}}))};
  },
  restore(r){
   const ok=Number.isFinite,spot=p=>p&&ok(p.x)&&ok(p.z)&&ok(p.yaw),seat=q=>places[q.seat]&&typeof q.id==='string',t=r.truck;
   if(t&&(!['due','in','parked','out'].includes(t.phase)||!ok(t.time)||!Array.isArray(t.riders)||!t.riders.every(seat)||t.phase==='parked'&&!spot(t.spot)||['in','out'].includes(t.phase)&&(t.phase!==t.plan?.kind||!(t.phase==='in'?ok(t.plan.s)&&ok(t.plan.o):spot(t.plan.from)))))throw Error('Damaged pickup');
   if(!Array.isArray(r.people)||!r.people.every(p=>spot(p)&&typeof p.id==='string'&&(!['to','up','down'].includes(p.phase)||seat(p))))throw Error('Damaged pickup');
   truck=t?{phase:t.phase,time:t.time,wait:0,held:0,spot:t.spot,plan:t.plan,leg:t.plan&&retrace(t.plan),riders:t.riders}:null;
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

 function stop(spot){Object.assign(truck,{phase:'parked',spot:{x:spot.x,z:spot.z,yaw:spot.yaw},leg:null,plan:null,time:0,held:0,wait:0})}
 function step(dt,heard){
  tick+=dt;
  for(const p of [...people])one(p,dt,heard);
  if(!truck)return;
  const {phase}=truck;truck.wait-=dt;
  if(phase==='due'){
   moving=true;if(truck.wait>0)return;
   const found=planIn();if(!found){truck.wait=2;truck.time+=2;if(truck.time>20)stop({...at(60,2.2),yaw:IN});return}
   return void Object.assign(truck,found,{phase:'in',time:0,held:0});
  }
  if(phase==='in'||phase==='out'){
   moving=true;const now=pose(),{leg,time}=truck;
   if(time>=leg.seconds){
    if(phase==='in')return stop(now);
    const ids=truck.riders.map(r=>r.id);truck=null;heard({kind:'set off',ids});return;
   }
   // It stops short of anything in its way.
   if([dt,.35,.8].every(t=>space.free(body(now),body(leg.at(time+t))))){truck.time+=dt;truck.held=0;return}
   truck.held+=dt;
   if(phase==='in'){if(truck.held>8)stop(now)}
   else if(truck.held>6&&!(truck.wait>0)){
    const found=planOut(now);if(found)Object.assign(truck,found,{time:0});truck.wait=6;
    if(truck.held>60){stop(now);truck.stuck=true}
   }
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
  if(truck.riders.length&&!boarding){
   moving=true;if(truck.wait>0)return;
   const found=planOut(truck.spot);
   if(found){truck.time=0;Object.assign(truck,found,{phase:'out',held:0})}
   else{truck.wait=3;truck.held+=3;if(truck.held>45)truck.stuck=true}
  }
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
  if(p.phase==='off'&&(!hand.walking||p.time>40)){people=people.filter(q=>q!==p);moving=true;return}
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
  if(gap<.55&&!queue){
   // In the bed, whoever is first goes to the front.
   if(!cab){
    const seat=freeSeats('pickup',{taken:[...truck.riders.map(r=>r.seat),0,1]})[0].i,other=people.find(q=>q!==p&&q.seat===seat);if(other)other.seat=p.seat;p.seat=seat;
   }
   p.phase='up';p.time=0;p.from={x:me.x,z:me.z};return;
  }
  if(p.time<1)return;
  p.time=0;const want=cab?back:ahead(truck.spot,seats.pickup.tailgate-1.15*line);
  if(!hand.walking&&!line)p.tries=(p.tries??0)+1;
  if(!p.goal||hypot(p.goal.x-want.x,p.goal.z-want.z)>.3||!hand.walking&&hypot(me.x-want.x,me.z-want.z)>.5){p.goal=want;hand.go(want,cab?undefined:truck.spot.yaw)}
  if(p.tries>10){delete p.seat;off(p);heard({kind:'on foot',id:p.id})}
 }
 return yard;
}
