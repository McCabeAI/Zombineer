// People who cut trees and bring the logs home, as plain data. Nothing here
// knows about the screen: positions come from each person's current step and
// the time left in it, so the same work happens whether or not anyone is
// looking. Only logs that reach Camp count. docs/world-save.md describes what
// is stored.
import {regionChunk} from './wilds.js';
import {TILE,river,width} from './valley.js';
import {NODE,TILE_NODES} from './world-save.js';
import {campBounds,stacks,stops,bulk,PERSON,girth,clearSpot,ahead,door,drive,walk,snag,struck,shouldered,toBlock,TIPS,LOG} from './camp-ways.js';
import {CARRY} from './pace.js';
import {quickest} from './crew-choice.js';
import {fellable} from './crew-trees.js';
import {errands} from './errands.js';

// Placeholders. Work rate, load and the length of a day are undecided. workers
// is only who turns up before anybody has been assigned; see staff() below. Times are real seconds. log is what
// the log of a middling tree weighs in kilograms, and bed is how many of them
// the pickup takes: about 900 pounds, a fair load for a half-ton truck.
export const PACE={workers:3,log:60,chop:8,fall:1.5,trim:6.5,stack:1.1,lift:1.2,bed:7};
export const SITE={id:'camp-logs',...stacks.woods,reach:26};
export const YARD=stacks.camp;
export {LOG};
export const ROW=12,STACK_MAX=ROW*(ROW+1)/2;
export const methods={foot:{name:'Axes, carried by hand',needs:['axes']},truck:{name:'Axes and the pickup',needs:['axes','pickup']}};
const WOOD=new Set(['tree','pine','fir']);
const HAND=new Set(['fall','trim','carry','stack','load','unload']);
const DRIVER=new Set(['meet','load','board','drive','unload']);
const STEPS=new Set(['go','chop','fall','trim','carry','stack','fetch','meet','load','board','drive','unload','home','leave','walk','work','wait','aside','idle']);
// Each person has a task: wood, an errand, 'out' for somebody leaving Camp, or
// null with nothing to do. A crew nobody has given tasks to all cuts wood.
const onWood=w=>w.task===undefined||w.task==='wood',away=w=>w.off||!onWood(w);
const known=t=>t===undefined||t===null||t==='wood'||t==='out'||t in errands;
const {hypot,atan2,floor,min,max}=Math;
// A thicker tree gives a heavier log, and a heavier log a slower walk. Logs
// off a pile count as middling. pull is the pace against walking unladen.
const heft=(tree,pace)=>pace.log*tree.scale**2;
export const pull=(w,pace=PACE)=>CARRY(w.kg??pace.log);
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const finite=(...n)=>n.every(Number.isFinite);
const whole=n=>Number.isInteger(n)&&n>=0;

const span=NODE*TILE_NODES,tileOf=p=>floor(p.x/span)+','+floor(p.z/span);
export const treeKey=p=>'trees/'+tileOf(p),stockKey=p=>'stock/'+tileOf(p);
export const workKey=site=>'work/'+site.id;
// The planting point names a tree. Its model may move, the point never does.
const name=p=>p.type+Math.round(p.x*100)+','+Math.round(p.z*100);

export function siteKeys(site=SITE){
 const keys=new Set([workKey(site),stockKey(site),stockKey(YARD)]),r=site.reach;
 for(const {x,z} of [site,YARD])for(let i=floor((x-r)/span);i<=floor((x+r)/span);i++)
  for(let j=floor((z-r)/span);j<=floor((z+r)/span);j++)keys.add('trees/'+i+','+j);
 return [...keys];
}
// How a tree comes down: where to stand, which way it falls, and where its
// log is picked up. heading is where the top lands.
function cutting(tree){
 const {scale,heading:yaw,side=1}=tree,u=Math.sin(yaw),v=Math.cos(yaw),back=girth(tree)+PERSON+.25;
 const on=(along,out)=>({x:tree.x+u*along-v*out*side,z:tree.z+v*along+u*out*side});
 return {yaw,stand:on(-back,0),round:[on(-back,0),on(-.3,girth(tree)+PERSON+.2),on(2.1,.8)],log:on(2.1,0),lift:on(2.1,.8),
  zone:{a:on(1,0),b:on(4.6*scale,0),r:1.9*scale}};
}
const toLine=(p,a,b)=>{
 const u=b.x-a.x,v=b.z-a.z,t=max(0,min(1,((p.x-a.x)*u+(p.z-a.z)*v)/(u*u+v*v||1)));
 return hypot(a.x+t*u-p.x,a.z+t*v-p.z);
};
// A way on foot with a log, giving it more room around whatever it would
// touch. Null when a log does not fit through.
const hauls=new Map();
function haul(from,to,inWay=[]){
 const id=[from.x,from.z,to.x,to.z,...inWay.flatMap(o=>[o.x,o.z,o.w])].map(n=>n.toFixed(2)).join();
 if(hauls.size>4000)hauls.clear();
 if(!hauls.has(id))hauls.set(id,carryWay(from,to,inWay));
 return hauls.get(id);
}
function carryWay(from,to,inWay){
 const extra=[...inWay];
 for(let tries=0;tries<6;tries++){
  const way=walk(from,to,extra);if(!way)return null;
  const n=Math.ceil(measure(way.path).at(-1)/.12);let hit=null;
  for(let i=0;i<=n&&!hit;i++)hit=snag(along(way.path,i/n));
  if(!hit)return way;
  extra.push(block(hit.x,hit.z,hit.yaw,hit.w+.15+tries*.15,hit.d+.15+tries*.15));
 }
 return null;
}
let choice;
// The trees the crew may cut, each with the seconds it takes to walk its log
// to the rack at Camp and to the truck's place in the woods. choose() takes seconds, so its
// answer is kept in crew-trees.js and a test checks it still holds.
export function woods(){
 if(choice)return choice;
 const grown=new Map();
 for(const [x,z] of fellable)for(const p of regionChunk(floor(x/TILE),floor(z/TILE)))grown.set(p.x+','+p.z,p);
 return choice=fellable.flatMap(([x,z,heading,side,camp,woods])=>{
  const p=grown.get(x+','+z);if(!p)return [];
  const {type,scale,yaw,variant}=p;return [{type,x,z,scale,yaw,variant,side,heading,far:{camp,woods}}];
 });
}
// Trees the crew can walk to and drop without hitting another trunk, a rock,
// the stacks or the truck's way.
export function choose(site=SITE){
 const r=site.reach,{west,east,north,south}=campBounds,found=[],near=[];
 for(let i=floor((west-9)/TILE);i<=floor((east+9)/TILE);i++)
  for(let j=floor((north-9)/TILE);j<=floor((south+9)/TILE);j++)
   for(const p of regionChunk(i,j))if(WOOD.has(p.type)||p.type==='rock')near.push(p);
 // Fell across the view where there is room, so the axe work can be seen.
 const sideways=Array.from({length:16},(_,i)=>+(i*Math.PI/8).toFixed(3)).sort((a,b)=>Math.abs(Math.cos(a)+.2)-Math.abs(Math.cos(b)+.2));
 const lane=['woods','camp'].flatMap(to=>drive(to).path.filter((_,i)=>i%10===0));
 const inside=q=>q.x>west+1&&q.x<east-1&&q.z>north+1&&q.z<south-1;
 for(const p of near){
  if(!WOOD.has(p.type)||min(dist(p,site),dist(p,YARD))>=r||p.x-river(p.z)<width(p.z)+6||lane.some(q=>dist(q,p)<3))continue;
  const {type,x,z,scale,yaw,variant}=p;
  for(let k=0;k<32;k++){
   const tree={type,x,z,scale,yaw,variant,side:k%2?-1:1,heading:sideways[k>>1]},{zone,stand,lift,round}=cutting(tree),{a,b,r}=zone;
   if(![stand,lift,b].every(inside)||near.some(q=>q!==p&&toLine(q,p,b)<(q.type==='rock'?.8:.3)*q.scale+.3))continue;
   if(lane.some(q=>toLine(q,a,b)<r+1.3)||struck(a,b,r)||struck(p,a,.35*scale))continue;
   if(snag({...lift,yaw:tree.heading})||!round.every(clearSpot)||!walk(slots.woods[1],stand))continue;
   const ways=[haul(lift,slots.camp[1]),haul(lift,slots.woods[1])];
   if(!ways.every(Boolean)||!haul(lift,slots.bed.woods[0]))continue;
   const [camp,woods]=ways.map(way=>+way.seconds.toFixed(1));
   found.push({...tree,far:{camp,woods}});break;
  }
 }
 return found.sort((a,b)=>a.far.camp-b.far.camp);
}
const lengths=new WeakMap();
function measure(path){
 let list=lengths.get(path);
 if(!list){list=[0];for(let i=1;i<path.length;i++)list.push(list[i-1]+dist(path[i-1],path[i]));lengths.set(path,list)}
 return list;
}
export function along(path,u){
 const list=measure(path),far=list.at(-1)*max(0,min(1,u));
 let i=1;while(i<path.length-1&&list[i]<far)i++;
 const a=path[i-1],b=path[i],d=list[i]-list[i-1],t=d?min(1,(far-list[i-1])/d):0;
 return {x:a.x+t*(b.x-a.x),z:a.z+t*(b.z-a.z),yaw:atan2(b.x-a.x,b.z-a.z)};
}
// Places to stand, each far enough from the next for two people with logs,
// and far enough back for a log to clear the stack or the bed.
const REACH=1.35;
const line=(p,out,offsets)=>offsets.map(s=>ahead(p,out,s));
export const slots={
 camp:line(YARD,bulk.camp[1]+REACH,[-2.6,-1.3,0,1.3,2.6]),
 woods:line(SITE,bulk.woods[1]+REACH,[-1.3,0,1.3]),
 rest:[-15.4,-14].flatMap(z=>[-3.85,-2.6,-5.1,-6.35,-7.6,-8.85].map(x=>({x,z}))),
 // At Camp one person fits between the bed and the rack, and barely has to walk.
 bed:{camp:[ahead(stops.camp,-1.05,bulk.pickup[0]+REACH),...line(stops.camp,-bulk.pickup[1]-REACH,[.75,-.75])],woods:[...line(stops.woods,-bulk.pickup[1]-REACH,[-.75,.75]),...line(stops.woods,-1.05,[-bulk.pickup[0]-REACH,bulk.pickup[0]+REACH])]},
};
// The step of the nearest cottage, where people come and go.
// Where the trail leaves Camp for places too far to draw.
export const EDGE={x:12,z:17,yaw:2.8};
export const GATE={x:5.9,z:-.7,yaw:-2.6};
export const CREW_MAX=slots.rest.length;
const doors=at=>[door(stops[at],1),door(stops[at],-1)];

// Where a stack's next log goes: fill the bottom row, then each shorter row
// above it. a is how far along the stack it lies.
export const PITCH=LOG.radius*2.05;
export function lie(n,wide){
 let row=0,i=n;
 while(i>=wide-row&&row<wide-1){i-=wide-row;row++}
 return {row,i,a:(i-(wide-row-1)/2)*PITCH};
}
// What somebody is doing, or is waiting for room to do.
const paused=w=>w.step==='wait'||w.step==='aside';
const act=w=>paused(w)?w.want:w.step;
const loaded=w=>paused(w)?w.want==='carry':HAND.has(w.step);
function sound(job){
 return [2,3,4].includes(job?.v)&&(job.v<4||Array.isArray(job.coming)&&finite(job.look)&&new Set([...job.coming,...job.workers.map(w=>w?.id)]).size===job.coming.length+job.workers.length)&&typeof job.on==='boolean'&&typeof job.pickup==='boolean'&&job.method in methods&&whole(job.goal)&&whole(job.from)&&
  job.truck?.at in stops&&whole(job.truck.load)&&Array.isArray(job.workers)&&(job.v===4||job.workers.length>0)&&
  job.workers.every(w=>STEPS.has(w?.step)&&known(w.task)&&(!['walk','work'].includes(act(w))||w.stand in errands&&whole(w.leg)&&w.leg<errands[w.stand].length)&&finite(w.at?.x,w.at?.z,w.left,w.total,w.kg??0)&&w.left>=0&&
   (!['go','chop','fall','trim'].includes(act(w))||w.tree&&WOOD.has(w.tree.type)&&finite(w.tree.x,w.tree.z,w.tree.scale)&&(job.v===2||finite(w.tree.heading)))&&
   (!paused(w)||STEPS.has(w.want))&&(job.v===2||!['load','unload'].includes(w.step)||[w.out,w.back].every(way=>Array.isArray(way)&&way.length>1&&way.every(p=>finite(p?.x,p?.z)))&&finite(w.there))&&
   (!['carry','stack'].includes(act(w))||(w.to in stacks||w.to==='truck'))&&(w.step!=='drive'||w.to in stops)&&
   (!['go','carry','fetch','meet','board','home','leave','walk','aside'].includes(w.step)||Array.isArray(w.path)&&w.path.length>1&&w.path.every(p=>finite(p?.x,p?.z))));
}

// Where somebody is some seconds from now if nobody interrupts them. They
// stay at the end of it. A driver is inside the truck until it has parked.
function where(w,t,pace){
 const done=w.total-w.left+t,u=w.total?min(1,done/w.total):1;
 if(w.step==='drive')return t>=w.left?{...door(stops[w.to],w.side),truck:stops[w.to]}:{truck:drive(w.to).at(done)};
 // Walking to a tree claims the room to fell it, from the moment they arrive.
 if(w.step==='go'&&w.tree&&t>w.left){const {chop}=pace;return where({step:'chop',tree:w.tree,left:chop,total:chop},t-w.left,pace)}
 if(w.path)return {...along(w.path,u),load:loaded(w)||w.step==='fetch'&&u===1,reach:w.step==='carry'&&u===1&&done<w.total+pace.stack};
 if(w.step==='load'||w.step==='unload'){
  const half=pace.lift/2,out=w.there,back=w.total-pace.lift-out;
  if(done<half+out)return {...along(w.out,(done-half)/out),load:true,...done<half?{still:true,reach:true,part:done/half}:{}};
  if(done<2*half+out)return {...along(w.out,1),load:true,still:true,reach:true,part:1+(done-half-out)/half};
  return {...along(w.back,(done-2*half-out)/back)};
 }
 if(['chop','fall','trim'].includes(w.step)){
  const {yaw,round,zone,log,lift}=cutting(w.tree);
  const rest=w.step==='chop'?pace.fall+pace.trim:w.step==='fall'?pace.trim:0,trim=1-(w.left+rest-t)/pace.trim;
  if(trim>=1)return {...lift,yaw,load:true};
  const on={zone,log,lift,yaw,fell:yaw};
  if(trim<.5)return {...round[0],...on};
  return trim<.92?{...on,...along(round,(trim-.5)/.42),walking:true}:{...round[2],...on,yaw:atan2(log.x-lift.x,log.z-lift.z)};
 }
 return {...w.at,load:w.step==='stack'||loaded(w),reach:w.step==='stack'};
}
const until=(w,pace)=>w.step==='idle'?0:w.left+(w.step==='go'?pace.chop+pace.fall+pace.trim:w.step==='chop'?pace.fall+pace.trim:w.step==='fall'?pace.trim:w.step==='carry'?pace.stack:0);
function meets(a,b){
 if(a.load||b.load)for(const [p,q] of [[a,b],[b,a]])if(p.load){
  // Room to swing a log on or off a pile, one at a time.
  if(a.reach&&b.reach&&hypot(a.x-b.x,a.z-b.z)<5.6)return true;
  if(p.reach&&q.x!==undefined&&hypot(p.x-q.x,p.z-q.z)<(q.load?2.5:1.7))return true;
  const log=shouldered(p);
  if(q.x!==undefined&&hypot(p.x-q.x,p.z-q.z)<2.9){
   if(toBlock(q,log,[.2,1.1])<.42)return true;
   if(q.load){const other=shouldered(q);if(TIPS.some(t=>toBlock(ahead(other,t),log,[.2,1.1])<.38))return true}
  }
  if(q.truck&&TIPS.some(t=>toBlock(ahead(log,t),q.truck,bulk.pickup)<.2))return true;
 }
 if(a.x!==undefined&&b.x!==undefined&&hypot(a.x-b.x,a.z-b.z)<.88)return true;
 for(const [p,q] of [[a,b],[b,a]]){
  if(p.x!==undefined&&(q.truck&&toBlock(p,q.truck,bulk.pickup)<PERSON||q.zone&&toLine(p,q.zone.a,q.zone.b)<q.zone.r+PERSON))return true;
  if(p.truck&&q.zone)for(const f of [-2.5,0,2.5])if(toLine(ahead(p.truck,f),q.zone.a,q.zone.b)<q.zone.r+1.1)return true;
 }
 // Trees felled side by side keep their crowns apart.
 return !!(a.zone&&b.zone)&&[0,.25,.5,.75,1].some(t=>toLine({x:a.zone.a.x+(a.zone.b.x-a.zone.a.x)*t,z:a.zone.a.z+(a.zone.b.z-a.zone.a.z)*t},b.zone.a,b.zone.b)<(a.zone.r+b.zone.r)*.85);
}

// The work itself. state holds the job, the trees cut and the logs waiting in
// the woods and delivered to Camp. wrote() hears about each change.
//
// Nobody sets off until the whole of what they are about to do is clear of
// what everyone else is doing and of where they will end up. Until then they
// stand still, which is always safe, and look again in a moment.
function labor(state,supply,site,pace,wrote=()=>{}){
 const {cut}=state,LOOK=.5,said=[];
 // What it costs to bring a tree's log home by hand, or through the pickup.
 // Once any log is waiting for the pickup it has to make the trip anyway, so
 // the next one rides for the handling alone. Before that it pays a share.
 const trip=()=>(drive('camp').seconds+drive('woods').seconds+10)/pace.bed;
 const going=()=>state.woods+inbound()+(state.job.truck.at==='woods'?state.job.truck.load:0)>0;
 const byHand=p=>p.far.camp/CARRY(heft(p,pace)),byTruck=(p,due)=>p.far.woods/CARRY(heft(p,pace))+6+(due?0:trip());
 const riding=(p,due=going())=>byTruck(p,due)<byHand(p),sorted={};
 const nearby=()=>{
  if(state.job.method!=='truck')return supply;
  const due=going();if(sorted[due])return sorted[due];
  const cost=new Map(supply.map(p=>[p,min(byTruck(p,due),byHand(p))]));
  return sorted[due]=[...supply].sort((a,b)=>cost.get(a)-cost.get(b));
 };
 const plot=(w,plan)=>({at:w.at,tree:w.tree,to:w.to,...plan,left:plan.total});
 // Does the log on their shoulder touch anything that stands still?
 function snagged(w,plan){
  const mine=plot(w,plan);
  for(let t=0;;t=min(plan.total,t+.07)){
   const p=where(mine,t,pace),hit=p.load&&p.yaw!==undefined&&snag(p);
   if(hit)return hit;
   if(t>=plan.total)return null;
  }
 }
 const clean=w=>{for(const k of ['path','out','back','there','want','tries'])delete w[k]};
 const enter=(w,step,total,more={})=>{clean(w);Object.assign(w,{step,left:total,total},more)};
 const others=w=>state.job.workers.filter(o=>o!==w);
 // Who stops this plan? Nobody, when it is safe to start.
 function blocker(w,plan){
  const mine=plot(w,plan),end=until(mine,pace);
  for(const o of others(w)){
   const last=max(end,until(o,pace));
   for(let t=0;;){
    const a=where(mine,t,pace),b=where(o,t,pace);
    if(meets(a,b))return {o,t};
    if(t>=last)break;
    // Far apart, so look again once they could have come close.
    const p=a.truck??a,q=b.truck??b,gap=hypot(p.x-q.x,p.z-q.z)-(a.zone||b.zone?16:5.5);
    t=min(last,t+max(.07,gap/(a.truck||b.truck?20:6)));
   }
  }
  return null;
 }
 function attempt(w,plan){
  if(snagged(w,plan)||blocker(w,plan))return false;
  const {step,total,...more}=plan;enter(w,step,total,more);return true;
 }
 // Two people can each stand where the other needs to go. After a while one
 // of them makes room.
 function wait(w,want){
  const tries=w.step==='wait'&&w.want===want?(w.tries??0)+1:0;
  if(tries>=10&&want!=='chop'&&want!=='drive')for(let k=0;k<12;k++){
   const to=ahead({...w.at,yaw:(k+tries)*2.4},1.4+k*.25),way=clearSpot(to)&&walk(w.at,to);
   // With a log, never step into a corner it can't be carried out of.
   if(way&&(!loaded(w)||haul(to,slots.camp[1])&&haul(to,slots.woods[1])&&haul(to,slots.bed.woods[0]))&&attempt(w,{step:'aside',total:way.seconds/(loaded(w)?pull(w,pace):1),path:way.path,want:want==='load'||want==='unload'?'meet':want}))return;
  }
  enter(w,'wait',LOOK,{want,tries});
 }
 // Walk to the first of these places that can be reached without meeting
 // anyone, going around people who are standing still.
 function go(w,step,places,heavy=false,patient=true){
  const rate=heavy?pull(w,pace):1;
  // Looking for ways round takes the computer a while. Somebody kept waiting
  // tries the straight way each time, and the others every two seconds.
  const looks=w.step==='wait'&&w.tries%4!==3?1:5;
  for(const to of places){
   const inWay=[];
   for(let tries=0;tries<looks;tries++){
    const way=heavy?haul(w.at,to,inWay):walk(w.at,to,inWay);if(!way)break;
    const plan={step,total:max(.01,way.seconds/rate),path:way.path};
    const hit=blocker(w,plan);
    if(!hit){const {total,path}=plan;enter(w,step,total,{path});return true}
    const {o,t}=hit,a=where(o,max(0,t-.7),pace),b=where(o,t+.7,pace);
    // There is no way round somebody who is where you want to stand.
    if([a,b].some(p=>p.x!==undefined&&dist(p,to)<.95))break;
    // Step around them where the two of you would have met.
    if(a.zone){const {a:p,b:q,r}=a.zone;inWay.push(block((p.x+q.x)/2,(p.z+q.z)/2,atan2(q.x-p.x,q.z-p.z),r+.05,dist(p,q)/2+r+.05))}
    // Somebody on the move will be out of the way in a moment.
    else if(a.x===undefined||b.x===undefined||dist(a,b)>.9)break;
    else inWay.push(block((a.x+b.x)/2,(a.z+b.z)/2,atan2(b.x-a.x,b.z-a.z),.5,dist(a,b)/2+.5));
   }
  }
  if(patient)wait(w,step);
  return false;
 }
 const held=()=>state.job.workers.filter(loaded).length;
 const inbound=()=>state.job.workers.filter(w=>w.to==='truck'||w.step==='load').length;
 const nearest=(w,list)=>[...list].sort((a,b)=>dist(a,w.at)-dist(b,w.at));
 // Stand where the next log goes, so nobody has to throw it. Settle for
 // further off after waiting a while.
 const beside=(pile,w)=>{const at=ahead(stacks[pile],0,lie(state[pile],pile==='camp'?ROW:6).a);return [...slots[pile]].sort((a,b)=>dist(a,at)-dist(b,at)).slice(0,w.tries>6?5:3)};
 const turn=(list,i)=>[...list.slice(i%list.length),...list.slice(0,i%list.length)];
 // Carry on with what somebody was about to do.
 function launch(w,i,step){
  const {truck}=state.job;
  if(step==='leave')return w.off||w.task==='out'?go(w,step,[w.off?GATE:EDGE]):next(w,i);
  if(step==='walk')return w.task===w.stand?go(w,step,errands[w.task][w.leg].places):next(w,i);
  if(step==='home')return w.off||w.task==='out'?next(w,i):go(w,step,turn(slots.rest,i));
  // Somebody called away starts nothing new, but brings in what they hold.
  if(away(w)&&step!=='carry')return next(w,i);
  // Look again at every tree, since a closer one may be free by now.
  if(step==='go')return next(w,i);
  if(step==='chop'){if(!attempt(w,{step,total:pace.chop}))wait(w,step);return}
  if(step==='carry')return go(w,step,w.to==='truck'?nearest(w,slots.bed.woods):beside(w.to,w),true);
  if(step==='fetch')return go(w,step,nearest(w,slots.woods));
  if(step==='meet')return go(w,step,truck.at==='woods'?nearest(w,slots.woods):slots.bed.camp);
  if(step==='board')return go(w,step,nearest(w,doors(truck.at)));
  if(step==='drive'){
   const to=truck.at==='camp'?'woods':'camp';
   for(const side of [1,-1])if(attempt(w,{step,total:drive(to).seconds,to,side}))return;
   return wait(w,step);
  }
  if(step==='load')return take(w,i);
  if(step==='unload')return drop(w,i);
  next(w,i);
 }
 function next(w,i){
  const {job}=state,{truck,method}=job,rest=others(w);
  delete w.tree;delete w.to;delete w.kg;
  delete w.late;
  if(w.off||w.task==='out'){launch(w,i,'leave');return wake()}
  if(!onWood(w)){
   if(w.task){if(w.stand!==w.task){w.stand=w.task;w.leg=0}return launch(w,i,'walk')}
   return standBy(w,i);
  }
  const planned=state.camp+state.woods+truck.load+rest.filter(o=>loaded(o)||act(o)==='go'||act(o)==='chop').length;
  const claimed=new Set(rest.filter(o=>o.tree).map(o=>name(o.tree)));
  // The closest one to where its log will be stacked.
  const trees=planned<job.goal?nearby().filter(p=>!cut.has(name(p))&&!claimed.has(name(p))).slice(0,6):[],tree=trees[0];
  const cutters=rest.some(o=>o.tree||act(o)==='carry'||o.step==='stack');
  const parked=!rest.some(o=>DRIVER.has(act(o))),wheels=method==='truck'||truck.load>0;
  if(wheels&&parked){
   const coming=inbound(),full=truck.load>=pace.bed,room=truck.load+coming<pace.bed;
   if(truck.at==='woods'){
    if(state.woods&&room&&(state.woods+truck.load+coming>=pace.bed||!tree&&!cutters))return launch(w,i,'meet');
    if(truck.load&&(full||!tree&&!cutters)||!tree&&!cutters&&!state.woods)return launch(w,i,'board');
   }else if(dist(w.at,YARD)<30){
    if(truck.load)return launch(w,i,'meet');
    if(state.woods||[tree,...rest.map(o=>o.tree)].some(p=>p&&riding(p)))return launch(w,i,'board');
   }
  }
  // The closest tree that can be walked to and cut without a wait. Failing
  // that, wait for the closest.
  for(const p of trees){w.tree={...p};if(go(w,'go',[cutting(p).stand],false,false))return}
  if(tree){w.tree={...tree};return wait(w,'go')}
  if(method==='foot'&&state.woods>rest.filter(o=>act(o)==='fetch').length)return launch(w,i,'fetch');
  standBy(w,i);
 }
 function standBy(w,i){
  if(!slots.rest.some(p=>dist(w.at,p)<.05))return launch(w,i,'home');
  enter(w,'idle',0);
 }
 // One log at a time between the stack and the bed. The log is in hand, not
 // on either pile, until it is put down.
 function shuttle(w,step,places){
  for(const to of places){
   const out=walk(w.at,to),back=walk(to,w.at);
   if(out&&back&&attempt(w,{step,total:out.seconds/pull({},pace)+back.seconds+pace.lift,there:out.seconds/pull({},pace),out:out.path,back:back.path}))return true;
  }
  wait(w,step);
 }
 function finish(w,i){
  const {job}=state,{truck}=job,{step}=w;
  if(w.path){const {x,z,yaw}=along(w.path,1);w.at={x,z,yaw}}
  if(step==='leave')w.gone=true;
  else if(step==='wait'||step==='aside')launch(w,i,w.want);
  else if(step==='walk'){
   if(w.task!==w.stand)return next(w,i);
   const {face,seconds}=errands[w.stand][w.leg];
   w.at.yaw=atan2(face.x-w.at.x,face.z-w.at.z);enter(w,'work',seconds);
  }else if(step==='work'){
   const {kind}=errands[w.stand][w.leg];said.push({kind:'errand',id:w.id,stop:kind});
   w.leg=(w.leg+1)%errands[w.stand].length;next(w,i);
  }else if(step==='go')launch(w,i,'chop');
  else if(step==='chop'){
   const {type,x,z,scale}=w.tree,record={type,x,z,scale};
   cut.set(name(record),record);wrote('tree',record);enter(w,'fall',pace.fall);
  }else if(step==='fall')enter(w,'trim',pace.trim);
  else if(step==='trim'){
   const {lift,yaw}=cutting(w.tree),near=!riding(w.tree);w.at={...lift,yaw};w.kg=heft(w.tree,pace);delete w.tree;
   // Straight into the bed while the truck is here and has room.
   const here=job.method==='truck'&&truck.at==='woods'&&!job.workers.some(o=>act(o)==='board'||act(o)==='drive');
   w.to=job.method==='foot'||near?'camp':here&&truck.load+inbound()<pace.bed?'truck':'woods';
   launch(w,i,'carry');
  }else if(step==='carry')enter(w,'stack',pace.stack);
  else if(step==='stack'){
   if(w.to==='truck')truck.load++;else{state[w.to]++;wrote(w.to)}
   next(w,i);
  }else if(step==='fetch'){
   if(!state.woods||away(w))return next(w,i);
   state.woods--;wrote('woods');w.to='camp';launch(w,i,'carry');
  }else if(step==='meet'){if(truck.at==='woods')take(w,i);else drop(w,i)}
  else if(step==='load'){truck.load++;take(w,i)}
  else if(step==='board')launch(w,i,'drive');
  else if(step==='drive'){
   truck.at=w.to;w.at=door(stops[w.to],w.side);delete w.side;
   delete w.to;
   if(truck.load&&truck.at==='camp'){launch(w,i,'meet');wake()}else next(w,i);
  }else if(step==='unload'){state.camp++;wrote('camp');drop(w,i)}
  else next(w,i);
 }
 function take(w,i){
  const {truck}=state.job;
  if(away(w)||!state.woods||truck.load+inbound()>=pace.bed)return next(w,i);
  if(shuttle(w,'load',slots.bed.woods)){state.woods--;wrote('woods')}
 }
 function drop(w,i){
  const {truck}=state.job;
  if(away(w)||!truck.load)return next(w,i);
  if(shuttle(w,'unload',beside('camp',w)))truck.load--;
 }
 // Who should be here. Newcomers wait their turn to step out of the door.
 // Whoever is no longer wanted finishes what is in their hands and goes. Before
 // a job starts there is nothing to walk into, so they are simply there.
 function staff(ids){
  const {job}=state,want=[...new Set(ids)].slice(0,CREW_MAX);
  for(const w of job.workers)if(want.includes(w.id))delete w.off;else w.off=true;
  job.coming=want.filter(id=>!job.workers.some(w=>w.id===id));
  if(!job.on&&job.workers.every(w=>w.step==='idle')){
   job.workers=job.workers.filter(w=>!w.off);
   for(const id of job.coming)job.workers.push({id,step:'idle',left:0,total:0,at:{...slots.rest.find(p=>job.workers.every(w=>dist(w.at,p)>.9))}});
   job.coming=[];
  }else if(job.on){wake();admit()}
 }
 function admit(){
  const {job}=state;
  job.look=LOOK;
  if(!job.coming.length)return;
  const w={id:job.coming[0],step:'idle',left:0,total:0,at:{...GATE}};
  if(blocker(w,{step:'idle',total:0}))return;
  job.coming.shift();job.workers.push(w);next(w,job.workers.length-1);
 }
 // Give somebody something else to do. What is in their hands comes first.
 // On foot with nothing in hand they can turn round at once, if the new way is
 // clear. If not they go on as they were, because others are counting on it.
 function retask(w,task){
  w.task=task;w.late=true;
  const {job}=state,i=job.workers.indexOf(w);
  if(['idle','work'].includes(w.step)||paused(w)&&!loaded(w)&&w.step==='wait')return next(w,i);
  if(!['go','walk','home','leave','fetch','meet','board'].includes(w.step)&&!(w.step==='aside'&&!loaded(w)))return;
  const was={...w},{x,z,yaw}=where(w,0,pace);
  w.at={x,z,yaw};clean(w);w.step='idle';next(w,i);
  if(['wait','idle','aside'].includes(w.step)){for(const k in w)delete w[k];Object.assign(w,was)}
 }
 // Back from a trip. False while somebody is standing in the way.
 function arrive(id){
  const w={id,task:null,step:'idle',left:0,total:0,at:{...EDGE}};
  if(blocker(w,{step:'idle',total:0}))return false;
  state.job.workers.push(w);next(w,state.job.workers.length-1);return true;
 }
 const resting=()=>!state.job.coming.length&&state.job.workers.every(w=>w.step==='idle');
 // Jump from one finished step to the next, in the order they happen. Any
 // split of the same stretch of time gives the same result. tell() hears what
 // happened at each moment, once everybody has settled, and may call staff().
 function advance(dt,tell){
  let stepped=false;
  for(;;){
   const {job}=state,busy=job.workers.filter(w=>w.step!=='idle');
   if(resting())return {stepped,spare:dt};
   const soonest=min(...busy.map(w=>w.left),job.coming.length?job.look:Infinity),t=min(dt,soonest),news=[],had=state.camp;
   for(const w of busy)w.left=max(0,w.left-t);
   if(job.coming.length)job.look=max(0,job.look-t);
   dt-=t;
   if(soonest>t)return {stepped,spare:0};
   busy.forEach(w=>{if(w.step!=='idle'&&w.left<1e-9)finish(w,job.workers.indexOf(w))});
   for(const w of job.workers)if(w.gone)news.push({kind:w.off?'free':'gone',id:w.id});
   if(news.length)job.workers=job.workers.filter(w=>!w.gone);
   if(job.coming.length&&job.look<1e-9)admit();
   stepped=true;
   news.push(...said.splice(0));
   if(state.camp!==had)news.unshift({kind:'stock'});
   if(resting())news.push({kind:'done'});
   if(tell)news.forEach(tell);
  }
 }
 function wake(){[...state.job.workers].forEach((w,i)=>{if(w.step==='idle')next(w,i)})}
 return {advance,wake,held,staff,retask,arrive};
}
const block=(x,z,yaw,w,d)=>({x,z,w,d,c:Math.cos(yaw),s:Math.sin(yaw),rad:hypot(w,d)});

// Call once siteKeys() have loaded from the save.
export function treeCrew(world,site=SITE,pace=PACE){
 const supply=woods(site),tiles=siteKeys(site).filter(k=>k.startsWith('trees/')),key=workKey(site);
 const cut=new Map(),state={job:null,cut,woods:0,camp:0};
 const spots={woods:site,camp:YARD};
 let changes=0,unsaved=0;
 const work=labor(state,supply,site,pace,(what,tree)=>{
  changes++;
  if(what==='tree'){const k=treeKey(tree);world.set(k,[...world.get(k)??[],tree])}
  else store(what);
 });
 const crew={site,cut,get job(){return state.job},get logs(){return state.camp},get waiting(){return state.woods},
  get changes(){return changes},get held(){return work.held()},
  get most(){return max(0,min(supply.filter(p=>!cut.has(name(p))).length+state.woods+state.job.truck.load+work.held(),STACK_MAX-state.camp))},
  capacity:STACK_MAX,
  // Everybody is standing by, or nobody is here. short is what is still owed.
  get finished(){return !state.job.coming.length&&state.job.workers.every(w=>w.step==='idle')},
  get short(){return max(0,state.job.goal-state.camp)},
  get people(){return [...state.job.workers.map(w=>({id:w.id,state:w.off?'leaving':w.step==='idle'?'idle':'working'})),...state.job.coming.map(id=>({id,state:'coming'}))]},
  // Seconds until something next changes, for running several jobs in step.
  next(){const {on,workers,coming,look}=state.job;return on?min(Infinity,...workers.filter(w=>w.step!=='idle').map(w=>w.left),...coming.length?[look]:[]):Infinity},
  has:p=>cut.has(name(p)),advance,pose,plan,left,order,staff,start,pause,reset,equip,muster,task,arrive,spend,keep,
  // Has somebody begun what they were last asked to do?
  begun:id=>!state.job.workers.find(w=>w.id===id)?.late};
 const at=p=>q=>q?.kind==='logs'&&q.x===p.x&&q.z===p.z;
 function store(where){
  const p=spots[where],k=stockKey(p),others=(world.get(k)??[]).filter(q=>!at(p)(q));
  const list=state[where]?[...others,{kind:'logs',x:p.x,z:p.z,count:state[where]}]:others;
  if(list.length)world.set(k,list);else if(world.get(k)!==undefined)world.remove(k);
 }
 const wanted=()=>[...state.job.workers.filter(w=>!w.off&&onWood(w)).map(w=>w.id),...state.job.coming];
 function fresh(ids=Array.from({length:pace.workers},(_,i)=>i+1)){
  return {v:4,coming:[],look:0,on:false,pickup:false,method:'foot',goal:0,from:0,truck:{at:'camp',load:0},
   workers:ids.map((id,i)=>({id,step:'idle',left:0,total:0,at:{...slots.rest[i]}}))};
 }
 function open(){
  cut.clear();state.woods=state.camp=0;state.job=fresh();
  const saved=world.get(key);
  if(saved===undefined)return;
  const good=sound(saved)&&tiles.every(k=>{
   const t=world.get(k);
   return t===undefined||Array.isArray(t)&&t.every(p=>p&&WOOD.has(p.type)&&finite(p.x,p.z,p.scale));
  })&&Object.values(spots).every(p=>{
   const list=world.get(stockKey(p));
   return list===undefined||Array.isArray(list)&&whole(list.find(at(p))?.count??0);
  });
  // Half a record is worse than none: trees, logs and crew must agree.
  if(!good)return wipe();
  state.job=structuredClone(saved);
  // Older crews were three people without names.
  if(saved.v<4){Object.assign(state.job,{v:4,coming:[],look:0});state.job.workers.forEach((w,i)=>{w.id=i+1})}
  for(const where in spots)state[where]=world.get(stockKey(spots[where]))?.find(at(spots[where]))?.count??0;
  for(const k of tiles)for(const p of world.get(k)??[])cut.set(name(p),p);
  if(saved.v===2||tangled())regroup();
 }
 const tangled=()=>state.job.workers.some((w,i,all)=>all.slice(i+1).some(o=>meets(where(w,0,pace),where(o,0,pace))));
 // A save with people inside each other. Keep every tree and log, put what
 // was in hand on the pile in the woods, and start everyone from Camp.
 function regroup(ids=null){
  const {job}=state,hands=job.workers.filter(loaded).length,tasks=new Map(job.workers.map(w=>[w.id,w.task]));
  Object.assign(job,{coming:[],workers:fresh(ids??[...tasks.keys(),...job.coming]).workers});
  for(const w of job.workers)if(ids)w.task=null;else if(tasks.get(w.id)!==undefined)w.task=tasks.get(w.id);
  if(hands){state.woods+=hands;store('woods')}
  if(job.on)work.wake();
  save();
 }
 function wipe(){
  for(const k of [key,...tiles])if(world.get(k)!==undefined)world.remove(k);
  for(const p of Object.values(spots)){
   const k=stockKey(p),old=world.get(k),rest=Array.isArray(old)?old.filter(q=>!at(p)(q)):[];
   if(rest.length)world.set(k,rest);else if(old!==undefined)world.remove(k);
  }
 }
 // The job goes in the same write as the trees and logs it changed.
 const save=()=>{unsaved=0;world.set(key,structuredClone(state.job))};
 function advance(dt,onChange){
  if(!state.job.on)return;
  unsaved+=dt;
  const {stepped}=work.advance(dt,onChange);
  // Between steps, closing the game costs at most a second of work.
  if(stepped||unsaved>=1&&!crew.finished)save();
 }
 // Time the whole job by doing it on a copy, at full length, travel included.
 function rehearse(change,people){
  const copy={...state,job:structuredClone(state.job),cut:new Map(cut)};
  Object.assign(copy.job,change);copy.job.workers=copy.job.workers.filter(onWood);
  const trial=labor(copy,supply,site,pace),limit=1e6;
  if(people!==undefined){
   const ids=wanted().slice(0,people);
   for(let n=0;ids.length<min(people,CREW_MAX);n++)ids.push('extra '+n);
   trial.staff(ids);
  }
  copy.job.on=true;trial.wake();
  return (limit-trial.advance(limit).spare)/60;
 }
 const owned=pickup=>new Set(pickup?['axes','pickup']:['axes']);
 // What an order would take, before anyone sets off.
 function plan(logs,pickup=state.job.pickup,people=wanted().length){
  people=max(1,min(CREW_MAX,people));
  const goal=state.camp+min(logs,crew.most),has=owned(pickup);
  const ways=Object.entries(methods).filter(([,m])=>m.needs.every(n=>has.has(n)))
   .map(([id,m])=>({id,...m,workers:people,minutes:rehearse({goal,method:id,pickup},people)}));
  return {logs:goal-state.camp,ways,best:quickest(ways,has)};
 }
 // Never, when there is work left and nobody on it.
 function left(){return crew.short&&!wanted().length?Infinity:crew.finished?0:rehearse({})}
 function order(logs){
  const {best,logs:n}=plan(logs);
  if(!n)return;
  Object.assign(state.job,{goal:state.camp+n,from:state.camp,method:best.id});
  start();
 }
 // Who is on the job, by name. Call it at any time, with one person or many.
 // Nobody at all leaves the goal, the logs and the truck where they are.
 function staff(ids){work.staff(ids);changes++;save()}
 // The town's list says who is at Camp, and what each of them is doing. A save
 // that disagrees about who is here starts everyone from the rest spots.
 function muster(ids){
  const {workers,coming}=state.job;
  if(coming.length||workers.length!==ids.length||workers.some(w=>!ids.includes(w.id)||w.task===undefined))regroup(ids);
  if(!state.job.on)start();
 }
 function task(id,what){
  const w=state.job.workers.find(w=>w.id===id);
  if(w&&w.task!==what){work.retask(w,what);changes++;save()}
 }
 function arrive(id){const here=work.arrive(id);if(here)save();return here}
 // Logs burned or built with, and how many to keep in the rack.
 function spend(n){if(!state.camp||n<=0)return;state.camp=max(0,state.camp-n);changes++;store('camp');work.wake();save()}
 function keep(goal){if(state.job.goal!==goal){state.job.goal=goal;work.wake();save()}}
 // Gaining or losing the truck changes how the rest of the job is done.
 function equip(pickup){
  const {job}=state;
  if(job.pickup===pickup)return;
  job.pickup=pickup;
  // By truck or by hand is settled tree by tree, once there is a truck.
  if(job.workers.some(w=>w.task!==undefined))job.method=pickup?'truck':'foot';
  else if(!crew.finished)job.method=plan(job.goal-state.camp,pickup).best.id;
  if(!pickup&&!job.truck.load&&!job.workers.some(w=>DRIVER.has(w.step)))job.truck.at='camp';
  changes++;save();
 }
 function start(){state.job.on=true;work.wake();save()}
 function pause(){state.job.on=false;save()}
 function reset(){const {pickup}=state.job,ids=wanted();wipe();cut.clear();state.woods=state.camp=0;state.job=fresh(ids);state.job.pickup=pickup;changes++}
 // Where one person is now, and how far through the step they are.
 function pose(w){
  const u=w.total?1-w.left/w.total:1,p=where(w,0,pace);
  // People standing about face what they are working on.
  const face=w.to==='truck'?stops.woods:stacks[w.to]??YARD;
  const turned=w.step==='idle'&&w.task===null?{yaw:.3+w.at.x%1}:p.load||w.path||!['idle','wait'].includes(w.step)?{}:{yaw:atan2(face.x-w.at.x,face.z-w.at.z)};
  return {...w.step==='drive'&&w.left>0?p.truck:p,...turned,u,done:w.total-w.left,act:act(w),loaded:loaded(w)};
 }
 open();
 return crew;
}
