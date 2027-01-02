// People who cut trees and bring the logs home, as plain data. Nothing here
// knows about the screen: positions come from each person's current step and
// the time left in it, so the same work happens whether or not anyone is
// looking. Only logs that reach Camp count. docs/world-save.md describes what
// is stored.
import {regionChunk} from './wilds.js';
import {TILE,river,width} from './valley.js';
import {NODE,TILE_NODES} from './world-save.js';
import {ground,roomy,campBounds,stacks,stops,ends,spotOf,TRIP,sites,bulk,PERSON,girth,clearSpot,ahead,door,drive,walk,snag,struck,shouldered,toBlock,TIPS,LOG} from './camp-ways.js';
import {CARRY,WALK} from './pace.js';
import {quickest,best,onFoot,riders} from './crew-choice.js';
import {seats,freeSeats,hemmed} from './seats.js';
import {fellable} from './crew-trees.js';
import {errands} from './errands.js';

// Placeholders. Work rate, load and the length of a day are undecided. workers
// is only who turns up before anybody has been assigned; see staff() below. Times are real seconds. alone is how long
// one person takes to get a log off the bed with nobody handing it down. log is what
// the log of a middling tree weighs in kilograms, and bed is how many of them
// the pickup takes: about 900 pounds, a fair load for a half-ton truck.
export const PACE={workers:3,log:60,chop:8,fall:1.5,trim:6.5,stack:1.1,lift:1.2,alone:3.2,climb:1.2,bed:7};
export const SITE={id:'camp-logs',...stacks.woods,reach:26};
export const YARD=stacks.camp;
export {LOG};
export const ROW=12,STACK_MAX=ROW*(ROW+1)/2;
export const methods={foot:{name:'Axes, carried by hand',needs:['axes']},truck:{name:'Axes and the pickup',needs:['axes','pickup']}};
const WOOD=new Set(['tree','pine','fir']);
const HAND=new Set(['fall','trim','carry','stack','load','unload']);
const DRIVER=new Set(['meet','load','board','mount','sit','drive','ride','help','down','unload']);
// Steps spent in or on the truck.
const ABOARD=new Set(['sit','drive','ride','help']);
const STEPS=new Set(['go','chop','fall','trim','carry','stack','fetch','meet','load','board','mount','sit','drive','ride','help','down','unload','next','home','leave','walk','work','wait','aside','idle']);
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
// How high somebody in the bed is: on the floor, or on the logs.
export const perch=(seat,logs)=>seats.pickup.floor+(logs&&seat.logs<logs?2*LOG.radius+.01+(logs>4?.345:0):0);
const finite=(...n)=>n.every(Number.isFinite);
const whole=n=>Number.isInteger(n)&&n>=0;

const span=NODE*TILE_NODES,tileOf=p=>floor(p.x/span)+','+floor(p.z/span);
export const treeKey=p=>'trees/'+tileOf(p),stockKey=p=>'stock/'+tileOf(p);
export const workKey=site=>'work/'+site.id;
// The planting point names a tree. Its model may move, the point never does.
const name=p=>p.type+Math.round(p.x*100)+','+Math.round(p.z*100);

export function siteKeys(site=SITE){
 const keys=new Set([workKey(site),...Object.values(stacks).map(stockKey)]),r=site.reach;
 for(const {x,z} of Object.values(stacks))for(let i=floor((x-r)/span);i<=floor((x+r)/span);i++)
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
 const id=[from.x,from.z,to.x,to.z,...inWay.flatMap(o=>[o.x,o.z,o.w])].map(n=>n.toFixed(2)).join()+ground.version;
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
const named=far=>Object.fromEntries(['camp',...sites].map((k,i)=>[k,far[i]??Infinity]));
let choice;
// The trees the crew may cut, each with the seconds it takes to walk its log
// to the rack at Camp and to each place the pickup parks. choose() takes seconds, so its
// answer is kept in crew-trees.js and a test checks it still holds.
export function woods(){
 if(choice)return choice;
 const grown=new Map();
 for(const [x,z] of fellable)for(const p of regionChunk(floor(x/TILE),floor(z/TILE)))grown.set(p.x+','+p.z,p);
 return choice=fellable.flatMap(([x,z,heading,side,far])=>{
  const p=grown.get(x+','+z);if(!p)return [];
  const {type,scale,yaw,variant}=p;return [{type,x,z,scale,yaw,variant,side,heading,far:named(far)}];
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
 const lane=sites.flatMap(k=>[drive(k,'camp'),drive('camp',k)]).flatMap(d=>d.path.filter((_,i)=>i%10===0));
 for(const k of ['camp',...sites])lane.push(ahead(stops[k],-2.5),ahead(stops[k],2.5));
 const inside=q=>q.x>west+1&&q.x<east-1&&q.z>north+1&&q.z<south-1;
 for(const p of near){
  if(!WOOD.has(p.type)||min(...Object.values(stacks).map(s=>dist(p,s)))>=r||p.x-river(p.z)<width(p.z)+6||lane.some(q=>dist(q,p)<3))continue;
  const {type,x,z,scale,yaw,variant}=p;
  for(let k=0;k<32;k++){
   const tree={type,x,z,scale,yaw,variant,side:k%2?-1:1,heading:sideways[k>>1]},{zone,stand,lift,round}=cutting(tree),{a,b,r}=zone;
   if(![stand,lift,b].every(inside)||near.some(q=>q!==p&&toLine(q,p,b)<(q.type==='rock'?.8:.3)*q.scale+.3))continue;
   if(lane.some(q=>toLine(q,a,b)<r+1.3)||struck(a,b,r)||struck(p,a,.35*scale))continue;
   if(snag({...lift,yaw:tree.heading})||!round.every(clearSpot)||!sites.some(k=>walk(slots.piles[k][0],stand)))continue;
   const camp=haul(lift,slots.camp[1]);if(!camp)continue;
   // By the truck's bed as well as by the pile, and not across the whole wood.
   const far=[+camp.seconds.toFixed(1),...sites.map(k=>{
    if(dist(p,stacks[k])>24)return null;
    const way=haul(lift,slots.piles[k][0]);return way&&haul(lift,slots.bed[k][0])?+way.seconds.toFixed(1):null;
   })];
   if(far.slice(1).every(n=>n===null))continue;
   found.push({...tree,far});break;
  }
 }
 return found.sort((a,b)=>a.far[0]-b.far[0]).map(p=>({...p,far:named(p.far)}));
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
 piles:Object.fromEntries(sites.map(k=>[k,[...line(stacks[k],bulk.woods[1]+REACH,[0,-1.75,1.75]),...line(stacks[k],0,[-bulk.woods[0]-REACH,bulk.woods[0]+REACH])].filter(p=>clearSpot(p)&&roomy(p,stacks[k])&&walk({x:-3.85,z:-14},p)&&walk(p,{x:-3.85,z:-14}))])),
 spare:[6.75,8,5.5].flatMap(z=>[.5,1.75,-.75].map(x=>({x,z}))),
 rest:[-15.4,-14].flatMap(z=>[-3.85,-2.6,-5.1,-6.35,-7.6,-8.85].map(x=>({x,z}))),
 // At Camp one person fits between the bed and the rack, and barely has to walk.
 bed:{camp:[ahead(stops.camp,-1.05,bulk.pickup[0]+REACH),...line(stops.camp,-bulk.pickup[1]-REACH,[.75,-.75])],...Object.fromEntries(sites.map(k=>[k,[...line(stops[k],-bulk.pickup[1]-REACH,[-.75,.75]),...line(stops[k],-1.05,[-bulk.pickup[0]-REACH,bulk.pickup[0]+REACH])].filter(p=>clearSpot(p)&&roomy(p,stops[k]))]))},
};
// The step of the nearest cottage, where people come and go.
// Where the trail leaves Camp for places too far to draw.
export const EDGE={x:12,z:17,yaw:2.8};
export const GATE={x:5.9,z:-.7,yaw:-2.6};
export const CREW_MAX=slots.rest.length;
// Where somebody stands to get into a place in the pickup, or out of it.
const entry=(at,seat)=>{const {cab,door:side}=seats.pickup.places[seat];return cab?door(stops[at],side):{...ahead(stops[at],seats.pickup.tailgate),yaw:stops[at].yaw}};
const DECK=2,CROWD=6;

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
  job.truck?.at in stops&&whole(job.truck.load)&&(job.site===undefined||job.site===null||job.site in stops)&&Array.isArray(job.workers)&&(job.v===4||job.workers.length>0)&&
  job.workers.every(w=>STEPS.has(w?.step)&&known(w.task)&&(!['walk','work'].includes(act(w))||w.stand in errands&&whole(w.leg)&&w.leg<errands[w.stand].length)&&finite(w.at?.x,w.at?.z,w.left,w.total,w.kg??0)&&w.left>=0&&
   (!['go','chop','fall','trim'].includes(act(w))||w.tree&&WOOD.has(w.tree.type)&&finite(w.tree.x,w.tree.z,w.tree.scale)&&(job.v===2||finite(w.tree.heading)))&&
   (!paused(w)||STEPS.has(w.want))&&(job.v===2||!['load','unload'].includes(w.step)||[w.out,w.back].every(way=>Array.isArray(way)&&way.length>1&&way.every(p=>finite(p?.x,p?.z)))&&finite(w.there))&&
   (!['carry','stack'].includes(act(w))||(w.to in stacks||w.to==='truck'))&&(!['drive','ride'].includes(w.step)||w.to in stops||w.to in ends)&&(w.seat===undefined||w.seat in seats.pickup.places)&&(!['sit','help','mount','down'].includes(w.step)||w.seat!==undefined||w.berth in seats.pickup.places)&&
   (!['go','carry','fetch','meet','board','home','leave','walk','aside'].includes(w.step)||Array.isArray(w.path)&&w.path.length>1&&w.path.every(p=>finite(p?.x,p?.z))));
}

// Where somebody is some seconds from now if nobody interrupts them. They
// stay at the end of it. A driver is inside the truck until it has parked.
// Plans are checked a moment at a time. Without some slack, the next in line
// can turn up a hair too early and nobody gets in.
const SLACK=.3;
const mounting=(seat,pace)=>seats.pickup.places[seat].cab?.6:pace.climb;
function where(w,t,pace){
 const done=w.total-w.left+t,u=w.total?min(1,done/w.total):1;
 if(w.step==='dig')return w.at;
 if(w.step==='drive')return {truck:t>=w.left?spotOf(w.to):drive(w.to,w.from).at(done)};
 // In or on the truck, out of everyone's way.
 if(ABOARD.has(w.step)||w.step==='mount'&&t>=w.left||w.step==='board'&&t>w.left+mounting(w.berth,pace)+SLACK)return {inside:true};
 // Walking to a tree claims the room to fell it, from the moment they arrive.
 if(w.step==='go'&&w.tree&&t>w.left){const {chop}=pace;return where({step:'chop',tree:w.tree,left:chop,total:chop},t-w.left,pace)}
 if(w.path)return {...along(w.path,u),load:loaded(w)||w.step==='fetch'&&u===1,reach:w.step==='carry'&&u===1&&done<w.total+pace.stack};
 if(w.step==='load'||w.step==='unload'){
  const half=(w.lift??pace.lift)/2,out=w.there,back=w.total-half*2-out;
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
const until=(w,pace)=>w.step==='idle'?0:w.left+(w.step==='go'?pace.chop+pace.fall+pace.trim:w.step==='chop'?pace.fall+pace.trim:w.step==='fall'?pace.trim:w.step==='carry'?pace.stack:w.step==='board'?mounting(w.berth,pace)+SLACK:0);
function meets(a,b){
 if(a.load||b.load)for(const [p,q] of [[a,b],[b,a]])if(p.load){
  // Room to swing a log on or off a pile, one at a time.
  if(a.reach&&b.reach&&hypot(a.x-b.x,a.z-b.z)<5.6)return true;
  if(p.reach&&q.x!==undefined&&hypot(p.x-q.x,p.z-q.z)<(q.load?2.58:2.1))return true;
  const log=shouldered(p);
  if(q.x!==undefined&&hypot(p.x-q.x,p.z-q.z)<2.9){
   if(toBlock(q,log,[.2,1.1])<.42)return true;
   if(q.load){const other=shouldered(q);if(TIPS.some(t=>toBlock(ahead(other,t),log,[.2,1.1])<.38))return true}
  }
  if(q.truck&&TIPS.some(t=>toBlock(ahead(log,t),q.truck,bulk.pickup)<.2))return true;
  if(q.zone&&TIPS.some(t=>toLine(ahead(log,t),q.zone.a,q.zone.b)<q.zone.r+.1))return true;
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
function labor(state,supply,site,pace,wrote=()=>{},guests=()=>[]){
 const {cut}=state,LOOK=.5,said=[];
 const plot=(w,plan)=>({at:w.at,tree:w.tree,to:w.to,berth:w.berth,...plan,left:plan.total});
 // Does the log on their shoulder touch anything that stands still?
 function snagged(w,plan){
  const mine=plot(w,plan);
  for(let t=0;;t=min(plan.total,t+.07)){
   const p=where(mine,t,pace),hit=p.load&&p.yaw!==undefined&&snag(p);
   if(hit)return hit;
   if(t>=plan.total)return null;
  }
 }
 const clean=w=>{for(const k of ['path','out','back','there','want','tries','sat'])delete w[k]};
 const enter=(w,step,total,more={})=>{clean(w);Object.assign(w,{step,left:total,total},more)};
 const others=w=>state.job.workers.filter(o=>o!==w);
 // Who stops this plan? Nobody, when it is safe to start.
 function blocker(w,plan){
  const mine=plot(w,plan),end=until(mine,pace);
  // People digging here go their own way, so only the next moments count.
  for(const o of [...others(w),...guests()]){
   if(o.step!=='drive'&&ABOARD.has(o.step))continue;
   const last=o.step==='dig'?min(4,end):max(end,until(o,pace));
   for(let t=0;;){
    const a=where(mine,t,pace),b=where(o,t,pace);
    // Already touching a digger: whoever can walk off does.
    if(a.inside||b.inside||!t&&o.step==='dig'&&dist(w.at,o.at)<.9)break;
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
   if(way&&(!loaded(w)||haul(to,slots.camp[1]))&&attempt(w,{step:'aside',total:way.seconds/(loaded(w)?pull(w,pace):1),path:way.path,want:want==='load'||want==='unload'?'meet':want}))return;
  }
  enter(w,'wait',LOOK,{want,tries});
 }
 // Walk to the first of these places that can be reached without meeting
 // anyone, going around people who are standing still.
 function go(w,step,places,heavy=false,patient=true){
  const rate=heavy?pull(w,pace):1;
  // Looking for ways round takes the computer a while. Somebody kept waiting
  // tries the straight way each time, and the others every three seconds.
  const looks=w.step==='wait'&&w.tries%6!==3?1:heavy?2:3;
  // Twenty seconds with every way dug up, and they climb across.
  const stuck=patient&&w.shut>=40;let any=false;
  for(const to of places){
   const inWay=[];
   for(let tries=0;tries<looks;tries++){
    const way=(heavy?haul(w.at,to,inWay):walk(w.at,to,inWay,true))??(stuck?walk(w.at,to,inWay,true,true):null);if(!way)break;any=true;
    const plan={step,total:max(.01,way.seconds/rate),path:way.path};
    const hit=blocker(w,plan);
    if(!hit){delete w.shut;const {total,path}=plan;enter(w,step,total,{path});return true}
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
  // No way at all is a matter of the ground, and not of who stands where.
  if(any||!ground.version)delete w.shut;else if(patient)w.shut=(w.shut??0)+1;
  if(patient)w.shut?enter(w,'wait',LOOK,{want:step,tries:0}):wait(w,step);
  return false;
 }
 const held=()=>state.job.workers.filter(loaded).length;
 const lot=()=>sites.reduce((n,k)=>n+state[k],0);
 // The biggest pile waiting by the trees, and the one closest to somebody.
 const heap=()=>sites.filter(k=>state[k]).sort((a,b)=>state[b]-state[a])[0];
 const handy=w=>sites.filter(k=>state[k]>state.job.workers.filter(o=>o!==w&&act(o)==='fetch'&&o.path&&dist(o.path.at(-1),stacks[k])<4).length).sort((a,b)=>dist(w.at,stacks[a])-dist(w.at,stacks[b]))[0];
 const inbound=()=>state.job.workers.filter(w=>w.to==='truck'||w.step==='load').length;
 const team=()=>state.job.workers.filter(w=>!away(w));
 const nearest=(w,list)=>[...list].sort((a,b)=>dist(a,w.at)-dist(b,w.at));
 // Stand where the next log goes, so nobody has to throw it. Settle for
 // further off after waiting a while.
 const beside=(pile,w)=>{const at=ahead(stacks[pile],0,lie(state[pile],pile==='camp'?ROW:6).a);return [...pile==='camp'?slots.camp:slots.piles[pile]].sort((a,b)=>dist(a,at)-dist(b,at)).slice(0,w.tries>6?5:3)};
 // Somewhere else to stand about, while the usual spots are being dug.
 const rests=list=>{const open=[...list,...slots.spare].filter(p=>!ground.busy(p));return open.length?open.slice(0,list.length):list};
 const turn=(list,i)=>[...list.slice(i%list.length),...list.slice(0,i%list.length)];
 // Where a log cut by the pickup goes: into the bed while there is room and
 // the truck is staying, and otherwise on the pile behind where it parks.
 function unburden(w,site){
  const {job}=state,{truck}=job;
  if(truck.at===site&&usable()&&!job.workers.some(o=>o.step==='drive')&&truck.load+inbound()<pace.bed)return w.to='truck';
  // The last log or two can go straight home, when nobody is coming back.
  const more=job.goal-state.camp-lot()-truck.load-job.workers.filter(o=>loaded(o)||o===w).length;
  const last=more<=0&&!lot()&&!job.workers.some(o=>o!==w&&(o.tree&&o.tree.site!=='camp'||o.to in stacks&&o.to!=='camp'));
  w.to=last?'camp':site;
 }
 // Carry on with what somebody was about to do.
 function launch(w,i,step){
  const {truck}=state.job;
  if(step==='leave'){
   if(!w.off&&w.task==='out'&&hitch(w,i))return;
   return w.off||w.task==='out'?go(w,step,[w.off?GATE:EDGE]):next(w,i);
  }
  if(step==='walk')return w.task===w.stand?go(w,step,errands[w.task][w.leg].places):next(w,i);
  if(step==='home')return w.off||w.task==='out'?next(w,i):go(w,step,rests(state.job.workers.length>6?[...slots.rest].sort((a,b)=>a.x-b.x):turn(slots.rest,i)));
  if(step==='carry'){
   // The truck may have come or gone, or filled up, since they set out.
   if(w.step==='wait'&&w.to!=='camp'&&(w.to!=='truck'||truck.at!=='camp')){const site=w.to==='truck'?truck.at:w.to;delete w.to;unburden(w,site)}
   return go(w,step,w.to==='truck'?nearest(w,slots.bed[truck.at]):beside(w.to,w),true);
  }
  if(step==='mount'){
   // Whoever gets to the tailgate first goes to the front of the bed.
   const inner=w.berth!==undefined&&others(w).find(o=>o.step==='board'&&hemmed('pickup',o.berth,[w.berth]));
   if(inner)[w.berth,inner.berth]=[inner.berth,w.berth];
   if(w.berth===undefined||dist(w.at,entry(truck.at,w.berth))>.1||!attempt(w,{step,total:mounting(w.berth,pace)}))return next(w,i);
   return;
  }
  // Somebody called away starts nothing new, but brings in what they hold.
  if(away(w))return next(w,i);
  if(step==='chop'){if(!attempt(w,{step,total:pace.chop}))next(w,i);return}
  if(step==='fetch'){const k=handy(w);return k?go(w,step,nearest(w,slots.piles[k])):next(w,i)}
  if(step==='meet')return go(w,step,truck.at!=='camp'?nearest(w,slots.piles[truck.at]):slots.bed.camp);
  if(step==='load')return take(w,i);
  if(step==='unload')return drop(w,i);
  // Look again at everything, since something better may have come up.
  next(w,i);
 }
 // The trees nobody has cut or claimed, closest to where their logs will go.
 const sorted={};
 // Trees that would come down across a dig. Whether a log can be brought in
 // past one takes longer to find out, so that is asked tree by tree.
 const lost=new Map();let asked=0;
 function spoiled(p,place){
  if(!ground.version)return false;
  if(asked!==ground.version){lost.clear();asked=ground.version}
  const id=place+name(p);if(lost.has(id))return lost.get(id);
  const {stand,round,lift,zone:{a,b,r}}=cutting(p);
  const bad=[stand,lift,...round].some(q=>ground.busy(q))||[0,.25,.5,.75,1].some(t=>ground.busy({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},r+.3));
  lost.set(id,bad);return bad;
 }
 const reached=(p,place)=>{if(!ground.version||haul(cutting(p).lift,place==='camp'?slots.camp[1]:slots.piles[place][0]))return true;lost.set(place+name(p),true);return false};
 const standing=(place,rest)=>{
  const claimed=new Set(rest.filter(o=>o.tree).map(o=>name(o.tree)));
  return (sorted[place]??=supply.filter(p=>p.far[place]<Infinity).sort((a,b)=>a.far[place]-b.far[place])).filter(p=>!cut.has(name(p))&&!claimed.has(name(p))&&!spoiled(p,place));
 };
 // A log on the shoulder wears people out, so a second of that counts for more.
 const HEAVY=1.3;
 const WORK=pace.chop+pace.fall+pace.trim;
 // What one person spends on a tree: cutting it, bringing in the log and
 // walking back out.
 const effort=(p,place)=>WORK+p.far[place]*(1+HEAVY/CARRY(heft(p,pace)))+pace.stack;
 // Where the next trees should come from, as the seconds each log takes with
 // everybody at it. By the rack there is nothing to drive. By the pickup there
 // is the trip, shared by the load, unless it has to be made anyway.
 function aim(rest,left){
  const {job}=state,{truck}=job,crew=max(1,team().length);
  if(job.method==='foot'||!usable())return 'camp';
  const room=truck.at==='camp'?pace.bed:pace.bed-truck.load;
  const option=place=>{
   const want=min(left,place==='camp'?pace.bed:max(1,room)),trees=standing(place,rest).slice(0,want);
   if(!trees.length||place!=='camp'&&!rolls(place))return null;
   // Logs already waiting there share the trip.
   const waits=place==='camp'?0:state[place];
   let extra=0;
   if(place!=='camp'){
    const home=drive('camp',place).seconds;
    extra=truck.at==='camp'||place==='camp'?drive(place,'camp').seconds+home+30:truck.at===place?0:drive(place,truck.at).seconds+home-drive('camp',truck.at).seconds+6;
    if(truck.at!=='camp'&&!truck.load&&truck.at===place)extra=0;
   }
 // Two go with a load while the others keep cutting.
   const cost=(trees.reduce((n,p)=>n+effort(p,place),0)+extra*min(crew,2)*trees.length/(trees.length+waits))/crew/trees.length;
   // Stay with a place once it is picked, unless another is clearly better.
   return {place,cost:place===truck.at&&!truck.load&&place!=='camp'?cost*.5:place===job.site?cost*.8:cost};
  };
  const at=truck.at!=='camp'&&(truck.load||aboard().length);
  return best((at?sites:['camp',...sites]).map(option))?.place??null;
 }
 // Can the pickup go out from here and come home again? Not across a dig.
 const rolls=k=>ground.open(k,'camp')&&ground.open('camp',k);
 const usable=()=>state.job.truck.at==='camp'?sites.some(rolls):ground.open('camp',state.job.truck.at);
 const aboard=()=>state.job.workers.filter(o=>o.seat!==undefined||o.berth!==undefined);
 const near=(o,at,far=32)=>o.seat!==undefined||dist(o.at,stops[at])<far;
 // Once somebody has climbed in, the trip is on. It waits for hands that are
 // full, and for nobody who has only just picked a tree.
 function leaving(me){
  const {job}=state,{truck}=job;
  if(!aboard().length||job.trip?.to===truck.at)delete job.trip;
  if(!job.trip)return should(me);
  const bringing=job.workers.some(o=>o!==me&&o.seat===undefined&&(truck.at==='camp'?act(o)==='unload':o.to==='truck'||act(o)==='load')||truck.at!=='camp'&&job.trip.left<=0&&(state[truck.at]>0||job.workers.some(o=>o!==me&&o.tree?.site===truck.at)));
  return {...job.trip,ready:truck.load>=pace.bed||!bringing};
 }
 // Is the pickup about to go, and where? null while there is a reason to stay.
 // ready is false while somebody is still bringing it a log.
 function should(me){
  const {job}=state,{truck}=job,{at,load}=truck,crew=team(),rest=crew.filter(o=>o!==me);
  if(job.workers.some(o=>o.step==='drive'))return null;
  const left=job.goal-state.camp-lot()-load-rest.filter(o=>loaded(o)||['go','chop'].includes(act(o))).length;
  if(at==='camp'){
   // It goes out again once the bed is empty.
   const hold=load*(pace.lift+3.3)+(rest.some(o=>act(o)==='unload')?5:0);
   const busy=crew.find(o=>o.tree&&o.tree.site!=='camp'),full=heap(),site=full&&(state[full]>=pace.bed||left<=0)?full:busy?busy.tree.site:full??(left>0?job.site=aim(rest,left):null);
   if(!site||site==='camp')return null;
   // Whoever is about to have free hands is worth a moment's wait.
   return {to:site,hold,ready:!hold,jobs:max(0,left)+(state[site]?2:0),left};
  }
  const mine=o=>o.to==='truck'||o.step==='load'||o.tree&&o.tree.site===at||o.to===at;
  const coming=job.workers.filter(o=>o!==me&&o.seat===undefined&&mine(o)),hands=coming.filter(o=>o.to==='truck'||act(o)==='load'||['fall','trim'].includes(act(o)));
  if(load>=pace.bed)return {to:'camp',ready:true,left};
  // Somebody at Camp needs it. Home with whatever is aboard.
  if(called())return {to:'camp',ready:!hands.length,left};
  if(load+hands.length>=pace.bed)return {to:'camp',ready:false,left};
  const waiting=state[at];
  // With nothing left to cut, whoever isn't loading can take a seat.
  if(waiting&&left<=0)return {to:'camp',ready:false,left};
  if(waiting)return null;
  if(left>0){
   job.site=aim(rest,left);
   if(job.site===at||coming.length>hands.length)return null;
   // The trees here are used up. Fill up at the next place, or go home first
   // when there is too little room left to be worth the detour.
   const to=job.site&&job.site!=='camp'&&(!load||pace.bed-load>2)?job.site:'camp';
   return {to,ready:!coming.length,left};
  }
  const more=load<pace.bed-2&&heap();
  return {to:more||'camp',ready:!coming.length,left};
 }
 // Seconds until somebody's log is in the bed.
 const soon=(o,at)=>{
  const s=act(o),tree=o.tree&&supply.find(p=>name(p)===name(o.tree)),carry=tree?tree.far[at]/CARRY(heft(tree,pace)):0;
  return o.left+pace.stack+(s==='chop'?pace.fall+pace.trim+carry:s==='fall'?pace.trim+carry:s==='trim'?carry:0);
 };
 // The load it will have when it leaves. People can't sit where logs will lie.
 const aboardSoon=me=>{
  const {job}=state,{at,load}=job.truck;
  return at==='camp'?0:min(pace.bed,load+inbound()+state[at]+job.workers.filter(o=>o!==me&&o.tree?.site===at).length);
 };
 // How many should go along, trying every number.
 function going(out){
  const {truck}=state.job,here=team().filter(o=>near(o,truck.at)),resting=here.filter(o=>['home','idle'].includes(act(o))).length,busy=team().filter(o=>!['home','idle'].includes(act(o))).length,free=here.filter(o=>!o.tree&&(o.to!=='camp'||truck.at==='camp'||o.seat!==undefined)).length-resting+(out.to==='camp'?0:min(resting,max(0,CROWD-busy))),n=max(1,here.length);
  const logs=aboardSoon(null),room=freeSeats('pickup',{logs,kg:logs*pace.log}).length;
  if(out.to!=='camp')return max(1,min(free,out.jobs??out.left,room));
  const trees=standing(truck.at,team()).slice(0,pace.bed),each=trees.length?trees.reduce((s,p)=>s+effort(p,truck.at),0)/trees.length:60;
  return min(max(1,free),riders({crew:n,seats:room,left:max(0,out.left),there:drive('camp',truck.at).seconds,load:truck.load,room:pace.bed,each,alone:pace.alone+3.3,helped:pace.lift+3.3}));
 }
 // Everybody is out by the trees and the pickup is at Camp. One of them goes
 // back for it once there is a load for it, or nothing else to do.
 function fetching(w){
  const {job}=state;
  if(job.truck.at!=='camp'||job.workers.some(o=>o!==w&&(near(o,'camp')||o.berth!==undefined)))return false;
  return called()||lot()>=pace.bed||lot()>0&&job.goal-state.camp-lot()-job.workers.filter(o=>o!==w&&(loaded(o)||o.tree)).length<=0;
 }
 // A place in the pickup, when it is going and wants one more.
 function rideOffer(w){
  const {truck,pickup}=state.job;
  if(tripping()||claimed()||!pickup&&!truck.load&&truck.at==='camp'||truck.at==='camp'&&truck.load||!near(w,truck.at)&&!fetching(w))return null;
  const out=leaving(w);if(!out)return null;
  const taken=aboard().filter(o=>o!==w).map(o=>o.seat??o.berth),logs=aboardSoon(w),free=freeSeats('pickup',{taken,logs,kg:logs*pace.log})[0];
  return free&&taken.length<going(out)?{seat:free.i,...out,driver:!taken.includes(0)}:null;
 }
 function climbOn(w,seat,trip){
  w.berth=seat;
  if(go(w,'board',[entry(state.job.truck.at,seat)],false,false)){if(trip)state.job.trip??={to:trip.to,left:trip.left,...trip.jobs===undefined?{}:{jobs:trip.jobs}};return true}
  delete w.berth;return false;
 }
 // People off to Iron Ridge take the pickup when the wood doesn't need it and
 // it beats walking. The work decides, and then the seconds.
 // It starts from Camp. Whoever brings it home from the woods first isn't on it yet.
 const tripping=()=>state.job.truck.at==='camp'&&state.job.workers.some(o=>o.task==='out'&&(o.seat!==undefined||o.berth!==undefined));
 // Seconds until the wood crew has the pickup back at Camp and empty.
 function due(){
  const {truck,workers}=state.job,driver=workers.find(o=>o.step==='drive'),each=pace.alone+1;
  if(driver)return driver.to==='camp'?driver.left+truck.load*each:driver.left+drive('camp',driver.to).seconds+15;
  if(truck.at==='camp')return truck.load*each+3;
  return drive('camp',truck.at).seconds+truck.load*each+15;
 }
 // Somebody bound for Iron Ridge has first call on it.
 const called=()=>state.job.lend&&ground.open('out','camp')&&state.job.pickup&&state.job.workers.some(o=>o.task==='out'&&!o.off);
 const claimed=()=>called()&&state.job.truck.at==='camp'&&!state.job.truck.load;
 // The pickup can't get to where they are going.
 let barred=false;
 function hitch(w,i){
  const {job}=state,{truck}=job,crew=team();
  if(!job.pickup||job.lent||barred||!ground.open('out','camp'))return false;
  const busy=truck.at!=='camp'||truck.load||job.workers.some(o=>o.step==='drive')||aboard().some(o=>o!==w&&o.task!=='out');
  const walking=onFoot(dist(w.at,EDGE)/WALK+TRIP.walk),riding=at=>onFoot(at/WALK)+drive('out','camp').seconds+TRIP.ride+TRIP.enter;
  // The list puts their job first. So they wait for it unless it will be
  // a long while, and the wood crew leaves it to them.
  if(busy){
   const tries=w.step==='wait'?w.tries??0:0;if(!job.lend||tries>200||due()>75)return false;
   // They take the last load off it themselves.
   if(truck.at==='camp'&&truck.load&&!job.workers.some(o=>o.step==='drive')&&job.workers.filter(o=>o!==w&&['unload','meet'].includes(act(o))).length<1){
    if(slots.bed.camp.some(p=>dist(p,w.at)<1)){drop(w,i);return true}
    if(go(w,'meet',nearest(w,slots.bed.camp),false,false))return true;
   }
   // They stand by at Camp, where it parks.
   if(!tries&&w.step!=='aside'&&dist(w.at,stops.camp)>14&&go(w,'aside',[...slots.rest].sort((a,b)=>dist(a,stops.camp)-dist(b,stops.camp)),false,false)){w.want='leave';return true}
   // Out from under the feet of whoever is unloading.
   const beds=slots.bed.camp,close=p=>beds.some(q=>dist(p,q)<3);
   if(tries%8===3&&truck.at==='camp'&&truck.load&&close(w.at)&&go(w,'aside',[...slots.rest].filter(p=>!close(p)).sort((a,b)=>dist(a,w.at)-dist(b,w.at)),false,false)){w.want='leave';return true}
   enter(w,'wait',LOOK,{want:'leave',tries:tries+1});return true;
  }
  if(!job.lend&&crew.length&&(lot()||crew.some(o=>o.tree&&o.tree.site!=='camp'))) return false;
  const left=job.goal-state.camp-crew.filter(loaded).length;
  if(!job.lend&&crew.length&&left>0&&![null,'camp'].includes(aim(crew,left)))return false;
  const free=freeSeats('pickup',{taken:aboard().filter(o=>o!==w).map(o=>o.seat??o.berth)})[0];if(!free)return false;
  const pick=best([{kind:'ride',cost:riding(dist(w.at,entry('camp',free.i)))},{kind:'walk',cost:walking}]);
  return pick.kind==='ride'&&(climbOn(w,free.i)||(wait(w,'leave'),true));
 }
 // In a seat and bound for Iron Ridge. The driver waits a while for whoever is
 // still putting something down.
 function tripRide(w){
  const {job}=state,crew=aboard(),sat=(w.sat??0)+1;
  const late=job.workers.filter(o=>o.task==='out'&&(o.seat===undefined||o.step==='mount'));
  // Nobody drives off as the last one is putting a log down.
  const coming=late.length&&(sat<60||sat<240&&late.some(o=>['carry','stack','board','mount'].includes(act(o))&&o.left<20));
  if(w.seat!==0||crew.some(o=>o.seat===undefined||o.task!=='out'||o.step==='down')||coming)return enter(w,'sit',LOOK,{sat});
  const total=drive('out','camp').seconds;
  if(!attempt(w,{step:'drive',total,to:'out',from:'camp'}))return enter(w,'sit',LOOK,{sat});
  for(const o of crew)if(o!==w)enter(o,'ride',total,{to:'out'});
 }
 // Home again. False while something is in the way.
 function giveBack(ids){
  const {job}=state,was=job.workers,seated=ids.map((id,i)=>({id,task:null,step:'idle',left:0,total:0,at:{...EDGE},seat:i}));
  if(!job.lent||was.some(o=>o.step==='drive'))return false;
  job.workers=[...was,...seated];
  const total=drive('camp','out').seconds;
  if(!attempt(seated[0],{step:'drive',total,to:'camp',from:'out'})){job.workers=was;return false}
  for(const o of seated.slice(1))enter(o,'ride',total,{to:'camp'});
  delete job.lent;Object.assign(job,{pickup:true,method:'truck'});return true;
 }
 // Somebody in or on the pickup: drive off, hand down logs, sit, or get out.
 function riding(w,i){
  const {job}=state,{truck}=job,rest=others(w),crew=aboard(),stay=()=>{const sat=(w.sat??0)+1;enter(w,'sit',LOOK,{sat})};
  const arrived=w.fresh;delete w.fresh;
  const out=()=>{
   const was=w.at,to=entry(truck.at,w.seat);w.at={...to};
   if(hemmed('pickup',w.seat,aboard().filter(o=>o!==w).map(o=>o.seat??o.berth))||!attempt(w,{step:'down',total:mounting(w.seat,pace)})){w.at=was;stay()}
  };
  if(w.task==='out'&&truck.at==='camp'&&!truck.load){
   if(w.seat!==0&&!crew.some(o=>o!==w&&(o.seat===0||o.berth===0)))return out();
   return tripRide(w);
  }
  if(tripping()||claimed())return out();
  // The last one on the job takes the pickup home before going.
  const last=away(w)&&truck.at!=='camp'&&!team().length&&!crew.some(o=>o!==w&&o.seat===0);
  if(away(w)&&!last)return out();
  if(truck.at==='camp'&&truck.load){
   const ground=rest.some(o=>['unload'].includes(act(o))||act(o)==='down'||act(o)==='meet'),helper=rest.some(o=>o.step==='help'||o.berth===DECK);
   if(w.seat===DECK&&(ground||crew.length>1))return enter(w,'help',LOOK);
   return !last&&(w.seat===0||!helper||arrived||true)?out():stay();
  }
  // Logs are waiting here and hands are short.
  if(!last&&truck.at!=='camp'&&state[truck.at]>rest.filter(o=>act(o)==='meet').length&&truck.load+inbound()<pace.bed&&rest.filter(o=>['load','meet'].includes(act(o))).length<2)return out();
  // Dug up since they got in.
  if(truck.at==='camp'?!usable():!ground.open('camp',truck.at))return out();
  const trip=last?{to:'camp',ready:true,left:0}:leaving(w);
  if(!trip)return out();
  if(w.seat!==0){
   // Nobody to drive, so take the wheel.
   if(!crew.some(o=>o!==w&&(o.seat===0||o.berth===0))&&(!seats.pickup.places[w.seat].cab||crew.every(o=>o===w||o.seat>w.seat))&&!rest.some(o=>act(o)==='unload'))return out();
   return stay();
  }
  if(!trip.ready||crew.some(o=>o.seat===undefined||o.step==='down')||!last&&crew.length<going(trip)&&!(w.sat>10))return stay();
  // Look once more before setting off, in case the work has moved.
  const now=!last&&trip.to!=='camp'&&should(w);
  if(now&&now.to)trip.to=now.to;
  const total=drive(trip.to,truck.at).seconds;delete w.sat;
  if(!attempt(w,{step:'drive',total,to:trip.to,from:truck.at}))return stay();
  for(const o of crew)if(o!==w)enter(o,'ride',total,{to:trip.to});
 }
 // What somebody with free hands does next. They look at what there is to do
 // and take whatever gets the whole job done soonest.
 function next(w,i){
  const {job}=state,{truck,method}=job,rest=others(w);
  delete w.tree;delete w.to;delete w.kg;delete w.late;delete w.berth;
  if(w.seat!==undefined)return riding(w,i);
  if(away(w)&&truck.at!=='camp'&&!team().length&&!aboard().length&&near(w,truck.at,20)&&climbOn(w,0,{to:'camp',left:0}))return;
  if(w.off||w.task==='out'){launch(w,i,'leave');return wake()}
  if(!onWood(w)){
   if(w.task){if(w.stand!==w.task){w.stand=w.task;w.leg=0}return launch(w,i,'walk')}
   return standBy(w,i);
  }
  const left=job.goal-state.camp-lot()-truck.load-rest.filter(o=>loaded(o)||act(o)==='go'||act(o)==='chop').length;
  const wheels=(method==='truck'||truck.load>0||truck.at!=='camp')&&(usable()||truck.at==='camp'),home=near(w,'camp',30)&&truck.at==='camp';
  const doing=(...list)=>rest.filter(o=>list.includes(act(o))).length;
  if(wheels&&!doing('drive')){
   // Empty the bed: one stacks and one hands logs down.
   if(home&&truck.load){
    if(!doing('unload','meet'))return launch(w,i,'meet');
    if(truck.load>1&&!rest.some(o=>o.seat===DECK||o.berth===DECK)&&!hemmed('pickup',DECK,aboard().map(o=>o.seat??o.berth))){if(!climbOn(w,DECK))wait(w,'next');return}
   }
   // Fill it from the pile before starting another tree.
   if(truck.at!=='camp'&&state[truck.at]&&near(w,truck.at)&&truck.load+inbound()<pace.bed&&doing('meet')<state[truck.at]&&doing('load','meet')+rest.filter(o=>o.to==='truck').length<2)return launch(w,i,'meet');
   const ride=rideOffer(w);
   if(ride&&ground.open(ride.to,truck.at)){
    const at=entry(truck.at,ride.seat),there=drive(ride.to,truck.at).seconds;
    // With long to wait for the last logs, there is time to cut another tree.
   const idle=truck.at==='camp'||ride.ready||ride.left<=0?0:max(0,...rest.filter(o=>o.to==='truck'||o.tree?.site===truck.at&&act(o)!=='go').map(o=>soon(o,truck.at)));
   // Somebody has to drive, and a load needs its hands at the other end. For
    // the rest it is whichever gets them there with less trouble.
    const needed=ride.driver&&!ride.hold||ride.to==='camp'&&(ride.left>0||truck.load>0&&aboard().length<2);
    const pick=idle>18?null:best([{kind:'ride',cost:needed?0:onFoot(dist(w.at,at)/3)+there+4+(ride.hold??0)},{kind:'walk',cost:onFoot(dist(w.at,stops[ride.to])/2.5)}]);
    if(pick?.kind==='ride')return climbOn(w,ride.seat,ride)||wait(w,'next');
   }
  }
  const site=left>0?job.site=aim(rest,left):null,trees=site?standing(site,rest).slice(0,6):[];let first=null;
  // More hands than this get in each other's way round one pickup and rack.
  if(rest.filter(o=>onWood(o)&&!o.off&&!['idle','home'].includes(act(o))).length>=CROWD)return standBy(w,i);
  // The closest tree that can be walked to and cut without a wait. Failing
  // that, wait for the closest.
  for(const p of trees){if(!reached(p,site))continue;first??=p;w.tree={...p,site};delete w.tree.far;if(go(w,'go',[cutting(p).stand],false,false))return}
  if(first){w.tree={...first,site};delete w.tree.far;return wait(w,'go')}
  // Nothing left to cut. Nobody walks home from the trees with empty hands
  // while logs are waiting. When the rest fit on a few shoulders, people come
  // back for them if that beats another trip with the pickup.
  const pile=handy(w);
  if(pile&&(truck.at!==pile||!usable())){
   const over=lot()-doing('fetch'),spare=rest.filter(o=>!away(o)&&['idle','home'].includes(act(o))).length+1;
   const carry=walk(slots.piles[pile][0],slots.camp[1])?.seconds/CARRY(pace.log);
   const pick=best([{kind:'carry',cost:method==='foot'||!usable()||near(w,pile,12)?0:over<=spare?carry:Infinity},{kind:'wait',cost:drive(pile,'camp').seconds*2+over*8+20}]);
   if(pick.kind==='carry')return launch(w,i,'fetch');
  }
  standBy(w,i);
 }
 function standBy(w,i){
  if(![...slots.rest,...slots.spare].some(p=>dist(w.at,p)<.05&&!ground.busy(p)))return launch(w,i,'home');
  enter(w,'idle',0);
 }
 // One log at a time between the stack and the bed. The log is in hand, not
 // on either pile, until it is put down.
 function shuttle(w,step,places,lift=pace.lift){
  for(const to of places){
   const out=haul(w.at,to),back=walk(to,w.at);
   if(out&&back&&attempt(w,{step,total:out.seconds/pull({},pace)+back.seconds+lift,lift,there:out.seconds/pull({},pace),out:out.path,back:back.path}))return true;
  }
  wait(w,step);
 }
 function take(w,i){
  const {truck}=state.job,pile=truck.at;
  if(away(w)||pile==='camp'||!state[pile]||truck.load+inbound()>=pace.bed||!slots.piles[pile].some(p=>dist(p,w.at)<1))return next(w,i);
  if(shuttle(w,'load',slots.bed[pile])){state[pile]--;wrote(pile)}
 }
 function drop(w,i){
  const {truck,workers}=state.job;
  if(away(w)&&(w.off||!called())||truck.at!=='camp'||!truck.load||!slots.bed.camp.some(p=>dist(p,w.at)<1))return next(w,i);
  const helped=workers.some(o=>o.step==='help');
  if(shuttle(w,'unload',beside('camp',w),helped?pace.lift:pace.alone))truck.load--;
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
   const {lift,yaw}=cutting(w.tree),{site}=w.tree;w.at={...lift,yaw};w.kg=heft(w.tree,pace);delete w.tree;
   w.to='camp';if(site!=='camp')unburden(w,site);
   launch(w,i,'carry');
  }else if(step==='carry')enter(w,'stack',pace.stack);
  else if(step==='stack'){
   if(w.to==='truck')truck.load++;else{state[w.to]++;wrote(w.to)}
   next(w,i);
  }else if(step==='fetch'){
   const pile=sites.find(k=>state[k]&&slots.piles[k].some(p=>dist(p,w.at)<1));
   if(!pile||away(w))return next(w,i);
   state[pile]--;wrote(pile);w.to='camp';launch(w,i,'carry');
  }else if(step==='meet'){if(truck.at==='camp')drop(w,i);else take(w,i)}
  else if(step==='load'){truck.load++;take(w,i)}
  else if(step==='board')launch(w,i,'mount');
  else if(step==='mount'){w.seat=w.berth;delete w.berth;next(w,i)}
  else if(step==='down'){delete w.seat;next(w,i)}
  // Off the map. The wood is done by hand until it comes back.
  else if((step==='drive'||step==='ride')&&w.to==='out'){w.gone=w.rode=true;Object.assign(job,{lent:true,pickup:false,method:'foot'});if(step==='drive')wake()}
  else if(step==='drive'||step==='ride'){truck.at=w.to;delete w.to;delete w.from;w.fresh=true;enter(w,'sit',0);if(step==='drive'&&truck.at==='camp')wake()}
  else if(step==='sit'||step==='help')next(w,i);
  else if(step==='unload'){state.camp++;wrote('camp');drop(w,i)}
  else next(w,i);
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
  // A step or two along when the usual spot is taken or dug up.
  const free=p=>!guests().some(g=>dist(g.at,p)<1)&&!ground.rough(p),at=[[0,0],[1.3,0],[-1.3,0],[0,-1.3],[2.6,0],[1.3,-1.3],[-1.3,-1.3],[-2.6,0],[2.6,-2],[4,0]].map(([x,z])=>({...EDGE,x:EDGE.x+x,z:EDGE.z+z})).find(p=>free(p)&&clearSpot(p));
  const w={id,task:null,step:'idle',left:0,total:0,at:at??{...EDGE}};
  if(!at&&guests().some(g=>dist(g.at,EDGE)<1)||blocker(w,{step:'idle',total:0}))return false;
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
   // Somebody called back just as they reached the gate turns round and comes in.
   const back=job.workers.filter(w=>w.gone&&!w.off&&w.task===undefined).map(w=>w.id);
   for(const w of job.workers)if(w.gone&&!back.includes(w.id))news.push({kind:w.off?'free':'gone',id:w.id,...w.rode?{rode:true}:{}});
   job.workers=job.workers.filter(w=>!w.gone);
   if(back.length){job.coming.push(...back);job.look=LOOK}
   if(job.coming.length&&job.look<1e-9)admit();
   stepped=true;
   news.push(...said.splice(0));
   if(state.camp!==had)news.unshift({kind:'stock'});
   if(resting())news.push({kind:'done'});
   if(tell)news.forEach(tell);
  }
 }
 function wake(){[...state.job.workers].forEach((w,i)=>{if(w.step==='idle')next(w,i)})}
 // The ground has changed under somebody standing about.
 function shift(){[...state.job.workers].forEach((w,i)=>{if(w.step==='idle'&&ground.busy(w.at))next(w,i)})}
 const at=(w,t)=>where(w,t,pace);
 // A digger has stopped where somebody is about to walk. They look for another
 // way from here, or wait where they are if nobody needs the room.
 function dodge(){
  const gang=guests();if(!gang.length)return;
  [...state.job.workers].forEach((w,i)=>{
   if(!['go','walk','home','leave','fetch','meet','board','carry','aside'].includes(w.step)||!w.path||w.left<.05)return;
   const now=where(w,0,pace);if(!gang.some(g=>dist(now,g.at)>.9&&[.25,.5,.75].some(t=>{const p=where(w,t,pace);return p.x!==undefined&&dist(p,g.at)<.84})))return;
   const was={...w},step=act(w),{x,z,yaw}=now,back=()=>{for(const k in w)delete w[k];Object.assign(w,was)};
   w.at={x,z,yaw};clean(w);
   if(step==='carry'){w.step='carry';launch(w,i,'carry')}else{w.step='idle';w.left=0;if(step==='walk'||step==='leave'||step==='home')launch(w,i,step);else next(w,i)}
   if(!['wait','idle','aside'].includes(w.step))return;
   back();const hold={step:'wait',total:LOOK};
   w.at={x,z,yaw};if(blocker(w,hold))return back();
   enter(w,'wait',LOOK,{want:step,tries:0});
  });
 }
 return {advance,wake,held,staff,retask,arrive,giveBack,shift,dodge,at,bar(yes){barred=yes}};
}
const block=(x,z,yaw,w,d)=>({x,z,w,d,c:Math.cos(yaw),s:Math.sin(yaw),rad:hypot(w,d)});

// Call once siteKeys() have loaded from the save.
export function treeCrew(world,site=SITE,pace=PACE){
 const supply=woods(site),tiles=siteKeys(site).filter(k=>k.startsWith('trees/')),key=workKey(site);
 const cut=new Map(),state={job:null,cut,...Object.fromEntries(Object.keys(stacks).map(k=>[k,0]))};
 const spots=stacks,lot=()=>sites.reduce((n,k)=>n+state[k],0),empty=()=>{for(const k in spots)state[k]=0};
 let changes=0,unsaved=0;
 const work=labor(state,supply,site,pace,(what,tree)=>{
  changes++;
  if(what==='tree'){const k=treeKey(tree);world.set(k,[...world.get(k)??[],tree])}
  else store(what);
 },()=>crew.guests);
 const crew={site,cut,guests:[],shift:()=>{if(state.job.on)work.shift()},dodge:()=>{if(state.job.on)work.dodge()},
  // Where everybody is some seconds from now, as they have it planned.
  bodies:t=>state.job.workers.map(w=>({id:w.id,...work.at(w,t)})).filter(p=>!p.inside),
  get job(){return state.job},get logs(){return state.camp},get waiting(){return lot()},
  // How many wait at each place the pickup parks.
  get piles(){return Object.fromEntries(sites.map(k=>[k,state[k]]))},
  get changes(){return changes},get held(){return work.held()},
  get most(){return max(0,min(supply.filter(p=>!cut.has(name(p))).length+lot()+state.job.truck.load+work.held(),STACK_MAX-state.camp))},
  capacity:STACK_MAX,
  // Everybody is standing by, or nobody is here. short is what is still owed.
  get finished(){return !state.job.coming.length&&state.job.workers.every(w=>w.step==='idle')},
  get short(){return max(0,state.job.goal-state.camp)},
  get people(){return [...state.job.workers.map(w=>({id:w.id,state:w.off?'leaving':w.step==='idle'?'idle':'working'})),...state.job.coming.map(id=>({id,state:'coming'}))]},
  // Seconds until something next changes, for running several jobs in step.
  next(){const {on,workers,coming,look}=state.job;return on?min(Infinity,...workers.filter(w=>w.step!=='idle').map(w=>w.left),...coming.length?[look]:[]):Infinity},
  has:p=>cut.has(name(p)),lend(yes,no=false){work.bar(no);if(!!state.job.lend!==yes){if(yes)state.job.lend=true;else delete state.job.lend}},giveBack(ids){const ok=work.giveBack(ids);if(ok){changes++;save()}return ok},
  // A pickup nobody has: older games could close as it drove off. It never left.
  reclaim(){const {job}=state;if(!job.lent)return;delete job.lent;Object.assign(job,{pickup:true,method:'truck'});changes++;save()},advance,pose,wheels,plan,left,order,staff,start,pause,reset,equip,muster,task,arrive,spend,keep,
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
  return {v:4,coming:[],look:0,on:false,pickup:false,method:'foot',goal:0,from:0,truck:{at:'camp',load:0},site:null,
   workers:ids.map((id,i)=>({id,step:'idle',left:0,total:0,at:{...slots.rest[i]}}))};
 }
 function open(){
  cut.clear();empty();state.job=fresh();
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
  state.job={site:null,...structuredClone(saved)};
  // Before the pickup had seats, whoever drove was simply driving.
  for(const w of state.job.workers)if(w.step==='drive'&&w.seat===undefined)Object.assign(w,{seat:0,from:w.to==='camp'?'woods':'camp'});else if(act(w)==='board'&&w.berth===undefined)w.berth=0;else if(w.tree&&!w.tree.site)w.tree.site=state.job.method==='foot'?'camp':'woods';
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
  const trial=labor(copy,supply,site,pace),done=()=>[copy.cut.size,copy.camp,copy.job.truck.load,...sites.map(k=>copy[k])].join();
  if(people!==undefined){
   const ids=wanted().slice(0,people);
   for(let n=0;ids.length<min(people,CREW_MAX);n++)ids.push('extra '+n);
   trial.staff(ids);
  }
  copy.job.on=true;trial.wake();
  // Ten minutes without a tree cut or a log moved would mean it never ends.
  for(let t=0,was;was!==(was=done());t+=600){const {spare}=trial.advance(600);if(spare)return (t+600-spare)/60}
  return Infinity;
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
  if(!pickup&&!job.truck.load&&!job.workers.some(w=>DRIVER.has(act(w))))job.truck.at='camp';
  changes++;save();
 }
 function start(){state.job.on=true;work.wake();save()}
 function pause(){state.job.on=false;save()}
 function reset(){const {pickup}=state.job,ids=wanted();wipe();cut.clear();empty();state.job=fresh(ids);state.job.pickup=pickup;changes++}
 // Where the pickup is at this moment.
 function wheels(){
  const {truck,workers}=state.job,d=workers.find(w=>w.step==='drive');
  return d&&d.left>0?where(d,0,pace).truck:spotOf(d?d.to:truck.at);
 }
 // Somebody in a seat, standing in the bed on top of the load, or climbing in
 // or out. In the cab nobody shows once the door is shut.
 function aboard(w){
  const climbing=w.step==='mount'||w.step==='down',n=state.job.truck.load;
  if(w.step==='drive'||!climbing&&!ABOARD.has(w.step))return null;
  const seat=seats.pickup.places[w.seat??w.berth],at=wheels(),{tailgate}=seats.pickup;
  if(seat.cab)return climbing?{...w.at,yaw:atan2(at.x-w.at.x,at.z-w.at.z)}:{...ahead(at,seat.along,seat.side),yaw:at.yaw,cab:true};
  const spot={...ahead(at,seat.along,seat.side),yaw:at.yaw,bed:true,lift:perch(seat,n)};
  if(!climbing)return spot;
  const t=w.total?1-w.left/w.total:1,u=w.step==='mount'?t:1-t,up=min(1,u*2),over=max(0,u*2-1);
  const lip=ahead(at,tailgate+.45*up,seat.side*up),yaw=at.yaw;
  return {x:lip.x+(spot.x-lip.x)*over,z:lip.z+(spot.z-lip.z)*over,yaw,bed:true,climbing:true,lift:spot.lift*up};
 }
 // Where one person is now, and how far through the step they are.
 function pose(w){
  const u=w.total?1-w.left/w.total:1,p=aboard(w)??where(w,0,pace);
  // People standing about face what they are working on.
  const face=w.to==='truck'?stops[state.job.truck.at]:stacks[w.to]??YARD;
  const turned=w.step==='idle'&&w.task===null?{yaw:.3+w.at.x%1}:p.load||w.path||!['idle','wait'].includes(w.step)?{}:{yaw:atan2(face.x-w.at.x,face.z-w.at.z)};
  return {...w.step==='drive'&&w.left>0?p.truck:p,...turned,u,done:w.total-w.left,act:act(w),loaded:loaded(w)};
 }
 open();
 return crew;
}
