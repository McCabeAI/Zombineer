// Taking trees down so that a dig can happen there. The bulldozer pushes them
// over, or the excavator does with its arm, or people fell them with axes. A
// tree is one thing to deal with: once it is down it is a log, and the log
// goes on a stack beside the work. It leaves no stump and no hole. Worksite
// metres. All the times here are stand-ins.
import {createHand} from './crew-walk.js';
import {bench} from './diggers.js';
import {CARRY,WALK} from './pace.js';
import {depth,person as body,scenery,vehicle} from './solids.js';
import {swing,stance,ready} from './crew-art.js';
import {CLOCK} from './dozer-trips.js';
import {ROW,STACK,PILE,girth,weigh} from './wood.js';
import {TUCK,HIT,OVER,between} from './rover.js';

const {abs,sin,cos,hypot,atan2,min,max,floor,ceil,round,PI}=Math;
const ease=u=>u*u*(3-2*u);
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z),turnTo=(a,b)=>atan2(sin(b-a),cos(b-a));
const at=(p,h,f,s=0)=>({x:p.x+f*sin(h)+s*cos(h),z:p.z+f*cos(h)-s*sin(h)});
// Seconds. Chopping and falling take as long as at Camp. `bare` is how long the
// branches take to go.
export const TIME={chop:8,fall:1.5,bare:.8,put:1.1,push:3.2,swing:1.3,shove:4.2};
// The bulldozer in metres a second and radians a second, from its middle to
// its blade, and how much room it likes round it.
const BERTH=2.5,CELL=.75,FAR=33;
// The excavator is slower on its tracks, and its arm meets the trunk further
// out. `turn` is the room it needs to turn round.
const MAKES={dozer:{ROLL:1.6,SPIN:.7,NOSE:2.75,turn:2.85},arm:{ROLL:1.3,SPIN:.6,NOSE:4.92,turn:3.7}};
const LAID=1.36;
// Seconds to go and get a machine that already stands out of sight nearby.
const NEARBY=2;

// How long `people` take over this many trees, in minutes.
export function clearingMinutes(n,by,people=2){
 // Checked against the work itself in random woods. See checks/clear.mjs.
 const each=by==='dozer'?46:by==='arm'?50:33;
 return max(1,n*each/max(1,people)**.85/CLOCK);
}
// The plan for a worksite. See worksite.js.
export function planClearing(st){
 const {trees,by,stacks}=st.clear;
 return {fell:trees.map(({type,x,z,scale,yaw,variant})=>({type,x:x-st.x,z:z-st.z,scale,yaw,variant})),by,stacks:stacks.map(p=>({...p,x:p.x-st.x,z:p.z-st.z})),
  ...st.clear.from&&{from:{x:st.clear.from.x-st.x,z:st.clear.from.z-st.z}},points:[],to:{x:0,z:0},kg:trees.reduce((n,p)=>n+weigh(p),0),depth:0,radius:0,graded:0,ft:0,
  crew:{name:by==='dozer'?'Bulldozer':by==='arm'?'Excavator':'Axes',workers:2,minutes:clearingMinutes(trees.length,by,2)}};
}
// What the town's list asks of a job like this.
export function staffClearing(plan){
 const {crew,by,fell}=plan;if(crew.minutesFor)return plan;
 const hide=value=>({value,enumerable:false,configurable:true}),n=fell.length,most=max(1,min(6,n+(by!=='axes'?1:0)));
 Object.defineProperties(crew,{fewest:hide(1),most:hide(most),minutesFor:hide(k=>k<1?Infinity:clearingMinutes(n,by,min(k,most))),
  pick:hide(k=>k<1?null:crew),skills:hide(by!=='axes'?['machines','labor']:['labor']),tools:hide(by!=='axes'?[by==='arm'?'excavator':'bulldozer','axes']:['axes'])});
 return plan;
}
export const sound=p=>Array.isArray(p.fell)&&p.fell.length>0&&p.fell.every(t=>[t.x,t.z,t.scale].every(Number.isFinite))&&Array.isArray(p.stacks)&&p.stacks.length>0&&['dozer','arm','axes'].includes(p.by);

// `place` is the worksite's spot on the map: {x,z,walls,wood,dozer,gate(),
// closed(),fetch}. fetch is the excavator's drive over, when that comes next.
export function startClearing(soil,plan,saved,space,about,place){
 const {wood}=place,byArm=plan.by==='arm',mach=byArm?place.rover:place.dozer,ox=place.x,oz=place.z,world=p=>({x:p.x+ox,z:p.z+oz}),here=p=>({x:p.x-ox,z:p.z-oz});
 const machined=plan.by!=='axes',{ROLL,SPIN,NOSE,turn:ROUND}=MAKES[byArm?'arm':'dozer'],shape=byArm?mach.shape:p=>vehicle('bulldozer',p,'bulldozer');
 const was=saved?.trees;
 const trees=plan.fell.map((p,i)=>({...p,s:'up',t:0,...was?.[i],by:null,wait:0,fails:0}));
 for(const t of trees)if(t.s==='up'&&!was&&wood.has(world(t)))t.s='gone';
 const stacks=plan.stacks,crew=[],site={x:ox,z:oz,hidden:new Set()};
 let want=0,clock=0,still=0,over=false,gone=0,turn=0,seen=-1,fixed=[],forced=0;
 // The bulldozer's own state. `goal` is where it is off to, and for what.
 let phase=saved?.phase??(machined?'away':'none'),wait=saved?.wait??null,goal=null,pushing=null,badPark=[],rest=0,sinceStuck=-1,parkTries=0,misses=0,tally=0;
 if(!['away','none','parked'].includes(phase))phase='idle';
 const rig=()=>{const p=mach.at;return p&&{...here(p),yaw:p.yaw,lift:0}};
 const near=()=>{const p=rig();return !!p&&hypot(p.x,p.z)<45};
 if(phase==='away'&&near())phase='idle';else if(phase==='idle'&&!near())phase=machined?'away':'none';
 const standing=()=>trees.filter(t=>t.s==='up'),busy=()=>crew.filter(c=>!c.away);

 // --- What is in the way ----------------------------------------------------
 // Rocks and every tree that stays. Asked again only when a tree has gone.
 function still_(){if(seen!==wood.version){seen=wood.version;fixed=scenery(site,62)}return fixed}
 const trunk=t=>({of:t,...at(t,t.heading,1.75*t.scale),yaw:t.heading,w:.3*t.scale,d:1.5*t.scale,lo:0,hi:.8});
 const lying=t=>({of:t,x:t.lx,z:t.lz,yaw:t.lyaw,w:.2,d:1.1,lo:0,hi:.45});
 const heaps=()=>wood.piles.filter(p=>gap(p,site)<60).map(p=>({of:p,...here(p),yaw:p.yaw,...PILE,lo:0,hi:1}));
 const loose=()=>trees.flatMap(t=>t.s==='log'?[lying(t)]:[]);
 const solids=()=>[...loose(),...heaps()];
 const walled=(p,r)=>{const {walls}=place,k=walls?.at(p.x+ox,p.z+oz);return walls?k<0||walls.berth[k]<r||!!place.wet?.(p.x+ox,p.z+oz,0):false};
 // The blade is carried clear of anything low. May the bulldozer stand like this? One tree can be let off: the one it
 // is pushing.
 const overlap=(p,but)=>{let d=0;const me=shape(p);for(const s of [...still_(),...solids()])if(s.of!==but&&!(but&&s.x===but.x&&s.z===but.z)&&hypot(s.x-p.x,s.z-p.z)<7)for(const b of !byArm&&trees.includes(s.of)&&s.hi<.9?me.slice(1):me)d=max(d,depth(b,s));return d};
 function shift(next,but=null){
  const now=rig(),a=shape(now),b=shape({...next,lift:0});
  const d=overlap(next,but);if(d>.03&&d>overlap(now,but)+1e-9||!space.free(a,b))return false;
  const q=mach.at;Object.assign(q,world(next),{yaw:next.yaw});mach.moved?.();still=0;return true;
 }
 // Every place it can roll to from here, and the way there.
 function flood(from){
  const list=[...still_(),...solids()].map(s=>({...s,r:s.r??0})),n=ceil(FAR/CELL),N=2*n+1,cost=new Float32Array(N*N).fill(Infinity),back=new Int32Array(N*N).fill(-1),known=new Int8Array(N*N);
  const X=i=>(i-n)*CELL,free=(x,z)=>!walled({x,z},2.1)&&abs(soil.height(x,z))<.5&&!list.some(s=>s.r?hypot(s.x-x,s.z-z)<s.r+BERTH-.15:depth({x,z,r:BERTH-.1,lo:0,hi:2},s)>0);
  // Where it can't turn round it goes only when it has to.
  const snug=(x,z)=>list.some(s=>s.r?hypot(s.x-x,s.z-z)<s.r+ROUND+.5:depth({x,z,r:ROUND,lo:0,hi:2},s)>0),close=new Int8Array(N*N),dear=k=>close[k]||(close[k]=snug(X(k%N),X(floor(k/N)))?3:1);
  const fit=k=>known[k]||(known[k]=free(X(k%N),X(floor(k/N)))||hypot(X(k%N)-from.x,X(floor(k/N))-from.z)<1.6?1:2);
  const cell=p=>{const i=round(p.x/CELL)+n,j=round(p.z/CELL)+n;return i<0||j<0||i>=N||j>=N?-1:j*N+i},start=cell(from);
  if(start<0)return {cost:()=>Infinity,way:()=>null};
  cost[start]=0;const open=[[start]];
  for(let b=0;b<open.length;b++)for(const k of open[b]??[]){
   if(round(cost[k]*4)<b)continue;const i=k%N,j=(k-i)/N;
   for(let u=-1;u<2;u++)for(let v=-1;v<2;v++){
    if(!u&&!v||i+u<0||j+v<0||i+u>=N||j+v>=N)continue;const m=(j+v)*N+i+u;
    if(fit(m)!==1||u&&v&&(fit(j*N+i+u)!==1||fit((j+v)*N+i)!==1))continue;
    const c=cost[k]+hypot(u,v)*(dear(m)>1?2:1);if(c<cost[m]-1e-6){cost[m]=c;back[m]=k;(open[round(c*4)]??=[]).push(m)}
   }
  }
  const sight=(p,q)=>{const m=ceil(gap(p,q)/.5);for(let e=1;e<m;e++){const x=p.x+(q.x-p.x)*e/m,z=p.z+(q.z-p.z)*e/m;if(!free(x,z))return false}return true};
  return {cost:p=>{const k=cell(p);return k<0?Infinity:cost[k]*CELL},
   way(p){
    let k=cell(p);if(k<0||cost[k]===Infinity)return null;const path=[p];for(k=back[k];k>=0&&k!==start;k=back[k])path.unshift({x:X(k%N),z:X(floor(k/N))});
    const runs=[];let a=from;for(let e=0;e<path.length;){let m=path.length-1;while(m>e&&!sight(a,path[m]))m--;runs.push(a=path[m]);e=m+1}return runs;
   }};
 }
 // Whether it would come down across something. It only looks better not to.
 function lane(t,h){
  const box={...trunk({...t,heading:h}),hi:3},k=walled(at(t,h,2.6*t.scale),.3)?1:0;
  return [...still_(),...solids()].reduce((n,s)=>s.of===t||s.x===t.x&&s.z===t.z?n:max(n,depth(box,s)),k);
 }

 // --- The bulldozer ----------------------------------------------------------
 // The next tree it can get at, the quickest to reach first.
 function aim(){
  const from=rig(),map=flood(from);let best=null;
  for(const t of standing())if(!t.by&&!t.axe)for(let i=0;i<24;i++){
   if(t.bad?.has(i))continue;
   const h=i*PI/12,p={...at(t,h,-(NOSE+.48*t.scale+.55)),yaw:h},c=map.cost(p);if(c===Infinity)continue;
   const score=c+3*abs(turnTo(from.yaw,h))/PI+(lane(t,h)>.02?20:0);
   if((!best||score<best.score)&&overlap(p)<=0)best={t,p,h,score,i};
  }
  return best&&best.score<400?{kind:'push',tree:best.t,from:best.i,runs:map.way(best.p),yaw:best.h}:null;
 }
 // Where it comes into sight, clear of every tree there.
 function landing(p){
  for(let r=0;r<9;r+=.75)for(let i=0;i<(r?12:1);i++){const q={...p,x:p.x+r*sin(i*PI/6),z:p.z+r*cos(i*PI/6)};if(!walled(q,2.1)&&overlap(q)<=0)return {...q,...world(q)}}
  return {...p,...world(p)};
 }
 // Somewhere to leave it, clear of everything the dig needs.
 function parking(open=false){
  const from=rig(),map=flood(from),shut=place.closed?.()??[];let best=null;
  for(let r=open?19:8;r<31;r+=1.5)for(let i=0;i<24;i++){
   const a=i*PI/12,x=r*sin(a),z=r*cos(a),c=map.cost({x,z});if(c===Infinity||badPark.some(q=>hypot(q.x-x,q.z-z)<2)||!open&&shut.some(q=>hypot(q.x-ox-x,q.z-oz-z)<q.r+3.3))continue;
   const score=open?c-3*r:c+r*.3;if(best&&score>=best.score||stacks.some(q=>hypot(q.x-x,q.z-z)<5))continue;
   for(const yaw of [from.yaw,a+PI,a])if(overlap({x,z,yaw})<=0){best={score,x,z,yaw};break}
  }
  return best&&{kind:'park',runs:map.way(best),yaw:best.yaw};
 }
 // Somewhere to stand, as near as can be, clear of the logs too.
 const open=q=>space.stands(q)&&!solids().some(b=>depth({...q,r:.42,lo:0,hi:1.7},b)>0);
 function footing(p){for(let r=0;r<5;r+=.4)for(let i=0;i<(r?12:1);i++){const q={...p,x:p.x+r*sin(i*PI/6),z:p.z+r*cos(i*PI/6)};if(open(q))return q}return space.spot(p)}
 const driver=()=>crew.find(c=>c.seat==='dozer');
 // Beside it, on whichever side has room.
 const doors=()=>{const p=rig();return [1,-1].flatMap(k=>[-.7,.6,-1.8].map(f=>({...at(p,p.yaw,f,2.35*k),yaw:p.yaw-k*PI/2})))};
 const door=c=>doors().filter(open).sort((a,b)=>gap(a,c.person)-gap(b,c.person))[0]??footing(doors()[0]);
 function alight(c){const q=door(c);Object.assign(c.person,q);c.seat=null;c.inside=false;idle(c);mark()}
 function roll(dt){
  const p=rig();let left=dt;
  while(left>1e-6){
   const to=goal.runs[0];if(!to)return true;
   const d=gap(to,p);if(d<1e-3){goal.runs.shift();continue}
   const yaw=atan2(to.x-p.x,to.z-p.z),t=turnTo(p.yaw,yaw),back=abs(t)>2.5&&d<6,face=back?turnTo(p.yaw,yaw+PI):t;
   if(abs(face)>.02)return spin(p.yaw+face,left)?false:null;
   goal.way=undefined;goal.turned=false;
   const go=min(d,ROLL*left),q={x:p.x+(to.x-p.x)/d*go,z:p.z+(to.z-p.z)/d*go,yaw:p.yaw};if(!shift(q))return null;Object.assign(p,q);left-=go/ROLL;
  }
  return false;
 }
 // Turns on the spot, the other way round if something is beside it, and
 // failing that a little forward or back first.
 function spin(yaw,dt){
  const p=rig(),t=turnTo(p.yaw,yaw),way=goal.way??=t<0?-1:1,step=way*min(SPIN*dt,(way*t+2*PI)%(2*PI));
  if(shift({...p,yaw:p.yaw+step}))return true;
  if(!goal.turned){goal.way=-way;goal.turned=true;return true}
  goal.way=undefined;
  for(const k of goal.nudge>0?[1,-1]:[-1,1])if(shift({...p,...at(p,p.yaw,k*ROLL*.5*dt)})){goal.nudge=k;goal.shuffled=(goal.shuffled??0)+dt;return goal.shuffled<6}
  return false;
 }
 function face(yaw,dt){const t=turnTo(rig().yaw,yaw);if(abs(t)<.01){goal.way=undefined;goal.turned=false;return true}return spin(yaw,dt)?false:null}
 function ram(dt){
  if(phase==='none'||phase==='parked')return;
  const c=driver();
  if(phase==='away'){
   if(!c)return;
   // Whoever came from Camp to drive it has made that trip already.
   if(!c.inside)return;
   wait=max(0,(wait??0)-dt);if(wait>0)return;
   const from=plan.from??{x:0,z:24};mach.set(landing({...from,yaw:atan2(-from.x,-from.z)}));phase='idle';mark();return;
  }
  if(phase==='idle'){
   // The excavator can stay where the last tree fell. It is off to dig next.
   if(over||stopped||byArm&&!standing().some(t=>!t.axe)){if(stopped||over||!byArm);else{phase='parked';mach.save();mark()}if(c?.inside)alight(c);if(stopped)phase='parked';return}
   if(!goal){
    if((rest-=dt)>0)return;
    if(standing().some(t=>!t.axe)){
     // Hemmed in. Once a few tries have failed, somebody has to make room.
     if(tally!==done()){tally=done();misses=0}
     goal=sinceStuck===done()||misses>4?null:aim();
     if(!goal){
      // Logs lie in its way, so those go first. With none left, somebody
      // takes an axe to the nearest tree.
      if(sinceStuck!==done()){sinceStuck=done();mark()}
      rest=1;if(c?.inside)alight(c);
      if(!trees.some(t=>['falling','down','log'].includes(t.s)||t.by)){const p=rig(),t=standing().filter(t=>!t.axe).sort((a,b)=>gap(a,p)-gap(b,p))[0];if(t)t.axe=true;sinceStuck=-1;misses=0}
      return;
     }
    }else{
     goal=parkTries>0&&trees.some(t=>t.s!=='gone')?null:parking()??(trees.some(t=>t.s!=='gone')?null:parking(true));
     if(!goal){
      // Logs may still lie in its way out. After that it goes home.
      parkTries++;if(trees.some(t=>t.s!=='gone')){rest=1;if(c?.inside)alight(c);return}
      if(c?.inside)alight(c);if(byArm)mach.save();else mach.set(null);phase='parked';mark();return;
     }
    }
   }
   if(c?.away&&c.inside)return alight(c);
   if(c?.inside){phase='roll';goal.held=0}
   return;
  }
  if(!c){phase='idle';goal=null;return}
  const stuck=r=>{if(r!==null){goal.held=0;return false}if((goal.held=(goal.held??0)+dt)>1.2){if(goal.kind==='park')badPark.push(goal.runs.at(-1)??rig());if(goal.tree)(goal.tree.bad??=new Set()).add(goal.from);misses++;goal=null;pushing=null;phase='idle';rest=.5}return true};
  if(phase==='roll'){const r=roll(dt);if(!stuck(r)&&r){phase='face'}return}
  if(phase==='face'){
   const r=face(goal.yaw,dt);if(stuck(r)||!r)return;
   if(goal.kind==='park'){goal=null;phase='parked';alight(c);mach.save();return}
   pushing=goal.tree;if(pushing.s!=='up'||pushing.by){goal=null;phase='idle';return}
   pushing.heading=goal.yaw;phase='push';goal.met=false;return;
  }
  if(phase==='push'){
   const t=pushing,p=rig(),reach=gap(p,t)-NOSE-.48*t.scale;
   if(!goal.met){if(reach<=.06){goal.met=true;goal.out=0;return}const go=min(reach,ROLL*.6*dt);stuck(shift({...p,...at(p,p.yaw,go)},t)||null);return}
   // The excavator stays where it is and reaches out.
   if(byArm&&goal.out<1){goal.out=min(1,goal.out+dt/TIME.swing);mach.reach(between(TUCK,HIT,ease(goal.out)));return}
   if(t.s==='up'){t.s='falling';t.t=0;t.tilt=0;wood.fell({...t,...world(t)});mark()}
   t.t+=dt/(byArm?TIME.shove:TIME.push);const u=min(1,t.t);t.tilt=LAID*u*u;
   // It follows through as the roots come out, until the trunk is down.
   if(byArm)mach.reach(between(HIT,OVER,min(1,u*1.15)));
   else if(u<.45)shift({...p,...at(p,p.yaw,.35*dt)},t);
   if(u>=1){t.s='down';t.tilt=LAID;pushing=null;misses=0;goal=byArm?{fold:1}:{back:1.7};phase='back';mark()}
   return;
  }
  if(phase==='back'&&goal.fold!==undefined){goal.fold=max(0,goal.fold-dt/TIME.swing);mach.reach(between(TUCK,OVER,ease(goal.fold)));if(!goal.fold){goal=null;phase='idle'}return}
  if(phase==='back'){const p=rig(),go=min(goal.back,ROLL*dt);if(shift({...p,...at(p,p.yaw,-go)}))goal.back-=go;else goal.back-=dt;if(goal.back<=0){goal=null;phase='idle'}}
 }

 // --- People -----------------------------------------------------------------
 const done=()=>trees.filter(t=>t.s==='gone').length;
 const mark=()=>{turn++};
 function enter(q,o={}){
  const person={type:'driver',scale:1,variant:0,x:q.x,z:q.z,yaw:q.yaw??0,lift:soil.height(q.x,q.z)};
  const c={person,phase:'idle',time:0,tries:0,away:false,tree:null,seat:null,inside:false,load:false,bench:bench(crew.length),...o};
  c.walk=createHand(()=>soil,q,space,person);crew.push(c);return c;
 }
 function idle(c){c.phase='idle';c.time=0;if(c.tree){c.tree.by=null;c.tree=null}}
 function go(c,p,next){c.phase='walk';c.next=next;c.time=0;c.aim=p;c.stuck=0;c.walk.go(p,p.yaw)}
 // A place to stand beside something, facing it.
 function beside(p,c,from,to){
  let best=null,least=Infinity;
  for(let r=from;r<=to+.01;r+=.3)for(let i=0;i<12;i++){
   const a=i*PI/6,q={x:p.x+r*sin(a),z:p.z+r*cos(a)};if(crew.some(o=>o!==c&&!o.inside&&gap(o.aim??o.person,q)<.9))continue;
   const s=gap(q,c.person)+r;if(s<least&&space.stands(q)&&!solids().some(b=>depth({...q,r:.42,lo:0,hi:1.7},b)>0)){least=s;best={...q,yaw:atan2(p.x-q.x,p.z-q.z)}}
  }
  return best;
 }
 const middle=t=>t.s==='log'?{x:t.lx,z:t.lz}:at(t,t.heading,1.75*t.scale);
 function claim(c,t,p,next){c.tree=t;t.by=c;go(c,p,next);return true}
 // What this one can best do now.
 function choose(c){
  const p=c.person,machine=rig(),clear=q=>!machine||phase==='parked'||phase==='idle'&&!driver()?.inside||gap(machine,q)>6.5,ready=t=>!t.by&&t.wait<=clock;
  // Somebody has to drive.
  if(!driver()&&!stopped&&(phase==='away'||phase==='idle'&&goal&&near())){
   c.seat='dozer';
   if(phase==='away'){if(c.fresh){c.inside=true;wait??=0;return true}wait??=mach.seconds(site);go(c,place.gate(),'ride');return true}
   go(c,door(c),'climb');return true;
  }
  // And with two, the excavator can already be on its way.
  const {fetch}=place;
  if(fetch?.left>0&&!fetch.here&&!stopped&&!crew.some(o=>o.seat==='digger')&&(machined||!standing().length)&&busy().length>1){c.seat='digger';if(c.fresh&&fetch.fresh){fetch.left=max(.1,fetch.left-fetch.fresh);c.inside=true;return true}go(c,place.gate(),'ride');return true}
  const jobs=[];
  for(const t of trees){
   if(!ready(t))continue;const q=t.s==='up'?t:t.s==='log'?middle(t):null;if(!q||!clear(q))continue;
   if(t.s==='log')jobs.push([gap(p,q)-2,t,'lift']);
   if(t.s==='up'&&!stopped&&(plan.by==='axes'||t.axe||phase==='none'))jobs.push([gap(p,q)+6,t,'chop']);
  }
  for(const [,t,what] of jobs.sort((a,b)=>a[0]-b[0]).slice(0,6)){
   if(what==='chop'){
    let best=null;
    for(let i=0;i<32;i++){const h=i*PI/16,q={...at(t,h,-(.48*t.scale+.72)),yaw:h},s=gap(q,p)+(lane(t,h)>.02?8:0);if((!best||s<best.s)&&space.stands(q)&&!crew.some(o=>o!==c&&!o.inside&&gap(o.aim??o.person,q)<.9))best={...q,s}}
    if(best){t.heading=best.yaw;return claim(c,t,best,'chop')}
   }else{const q=beside(middle(t),c,.75,1.7);if(q)return claim(c,t,q,what)}
   t.wait=clock+1.5;if(++t.fails>40)force(t);
  }
  return false;
 }
 // Nobody can get at it, however often they try. It may not hold up the rest.
 function force(t){forced++;t.fails=0;if(t.s==='log'){t.s='gone';drop()}mark()}
 // Nobody gets hurt by a falling tree, and it pushes nothing over. Only the log
 // is solid, and it comes to lie where there is room for it.
 function cut(t){
  const others=[...still_(),...space.movers()].filter(s=>s.of!==t&&!(s.x===t.x&&s.z===t.z));let best=null;
  for(const f of [1.5,1,2,.5,2.6])for(const k of [0,.7,-.7]){
   if(best&&!best.bad)break;const q=at(t,t.heading,f*t.scale,k),l={...lying({...t,lx:q.x,lz:q.z,lyaw:t.heading}),of:t},bad=others.reduce((n,s)=>max(n,depth(l,s)),walled(q,.3)?1:0);
   if(!best||bad<best.bad-.01)best={...q,bad};
  }
  Object.assign(t,{s:'log',lx:best.x,lz:best.z,lyaw:t.heading});
 }
 const stackFor=()=>{for(const p of stacks){const n=wood.piles.find(q=>q.x===p.x+ox&&q.z===p.z+oz)?.count??0;if(n<STACK)return p}return stacks.at(-1)};
 const drop=()=>wood.put({...stackFor(),...world(stackFor())});
 function carry(c){
  const s=stackFor(),p=c.person;let best=null;
  for(const k of [1,-1])for(const u of [-1.1,-.4,.4,1.1])for(const f of [.55,.85,1.2]){const q={...at(s,s.yaw,(PILE.d+f)*k,u)};q.yaw=atan2(s.x-q.x,s.z-q.z);const d=gap(q,p)+f;if((!best||d<best.d)&&space.stands(q)&&!solids().some(b=>depth({...q,r:.42,lo:0,hi:1.7},b)>0)&&!crew.some(o=>o!==c&&!o.inside&&gap(o.aim??o.person,q)<.9))best={...q,d}}
  if(best){go(c,best,'put');return true}
  c.phase='hold';c.time=0;return false;
 }
 function leaveWork(c){idle(c);go(c,space.spot(c.bench,c.person),'off')}
 function arrived(c){
  const {next,tree:t,person:p}=c;c.time=0;
  if(next==='climb'){if(phase!=='idle'){c.seat=null;return idle(c)}c.inside=true;c.phase='seat';return mark()}
  if(next==='ride'){c.inside=true;c.phase='seat';return mark()}
  if(next==='off'){c.phase='off';return}
  if(next==='put'){c.phase='put';return}
  p.yaw=t?atan2((next==='chop'?t:middle(t)).x-p.x,(next==='chop'?t:middle(t)).z-p.z):p.yaw;c.phase=next;
 }
 function step(c,dt){
  const {person:p}=c;c.time+=dt;
  if(c.seat==='digger'&&c.inside){const {fetch}=place;still=0;if(!fetch)return;fetch.left=max(0,fetch.left-dt);if(fetch.left>0)return;
   // It waits close by, and whoever drove it lends a hand until it is needed.
   fetch.left=NEARBY;fetch.here=true;c.seat=null;c.inside=false;c.fresh=false;Object.assign(c.person,footing(place.gate()));idle(c);return mark()}
  if(c.inside){still=0;return}
  if(c.phase==='off'){p.variant=0;if(!c.away&&!over)idle(c);return}
  if(c.phase==='idle'){
   p.variant=0;if(c.away||over)return leaveWork(c);
   if(c.time>min(2,c.tries*.3)){c.time=0;if(choose(c)){c.tries=0;if(c.inside)c.phase='seat'}else{c.tries++;c.fresh=false;
    // Out of everybody's way while there is nothing to do.
    if(c.tries===4&&gap(p,c.bench)>4)go(c,space.spot(c.bench,p),'rest')}}
   return;
  }
  if(c.phase==='rest'){c.phase='idle';return}
  if(c.phase==='hold'){p.variant=52;if(c.time>1){c.tries++;if(c.tries>14||!carry(c)&&c.tries>9){c.load=false;c.tries=0;forced++;drop();idle(c);mark()}}return}
  if(c.phase==='walk'){
   const {x,z}=p;c.walk.advance(dt*(c.load?CARRY(60):1));
   if(c.load)p.variant=52+round(p.variant)/2;
   if(hypot(p.x-x,p.z-z)>.001){still=0;c.stuck=0}else c.stuck+=dt;
   if(c.walk.walking){
    if(c.stuck>6||c.time>50){if(c.load){c.phase='hold';c.time=0;return}if(c.tree){c.tree.wait=clock+2;if(++c.tree.fails>8)force(c.tree)}c.seat=null;idle(c);c.tries=2}
    return;
   }
   if(c.load||c.next==='off'||c.next==='ride'||gap(p,c.aim)<1.2)return arrived(c);
   if(c.tree){c.tree.wait=clock+1;if(++c.tree.fails>8)force(c.tree)}c.seat=null;idle(c);c.tries=2;return;
  }
  still=0;p.lift=soil.height(p.x,p.z);const t=c.tree;
  if(c.phase==='put'){p.variant=52;if(c.time<TIME.put)return;c.load=false;c.tries=0;drop();idle(c);return mark()}
  if(c.phase==='chop'){
   if(t.s==='up'){p.variant=swing(min(.999,c.time/TIME.chop)*7);if(c.time<TIME.chop)return;p.variant=stance(ready);t.s='falling';t.t=0;t.tilt=0;wood.fell({...t,...world(t)});return mark()}
   p.variant=stance(ready);t.t+=dt/TIME.fall;const u=min(1,t.t);t.tilt=LAID*u*u;if(u<1)return;
   t.s='down';t.by=null;c.tree=null;idle(c);return mark();
  }
  if(c.phase==='lift'){p.variant=20;if(c.time<.8)return;t.s='gone';t.by=null;c.tree=null;c.load=true;c.tries=0;carry(c);return mark()}
 }
 function staff(n){
  want=max(0,floor(n));const first=!crew.length;
  for(const c of crew)if(c.away&&busy().length<want&&!over)c.away=false;
  while(busy().length<want&&!over)enter(space.entry?.()??space.spot(bench(crew.length)),{fresh:first&&phase==='away'});
  // Whoever has nothing in hand goes first, and the one at the wheel last.
  for(const c of [...busy()].sort((a,b)=>(a.load+2*!!a.seat)-(b.load+2*!!b.seat)).slice(0,max(0,busy().length-want))){c.away=true;if(c.seat==='digger'&&c.inside){c.seat=null;c.inside=false;c.phase='idle';Object.assign(c.person,space.spot(place.gate()))}}
 }
 for(const q of saved?.people??about??[]){const c=enter(saved&&!q.inside?{...q,...footing(q)}:q,{seat:q.seat??null,inside:!!q.inside,fresh:!!q.fresh});if(c.inside)c.phase='seat';else c.seat=null;if(q.off){c.away=true;c.phase='off'}}
 const shown=()=>crew.filter(c=>!c.inside).map(c=>c.person);
 // Everything drawn that isn't a person or the bulldozer.
 function parts(){
  const out=[];
  for(const t of trees){
   if(t.s==='falling'||t.s==='down'){
    const broad=t.type==='tree',s=t.scale*(1-(t.bare??0)),reach=sin(t.tilt??LAID)*(broad?2.8:3.4),wide=broad?2.45:2;
    if(s>.02)out.push({type:t.type,variant:t.variant??0,x:t.x,z:t.z,yaw:t.heading,pitch:t.tilt??LAID,pivot:.35,scale:s,twist:(t.yaw??0)-t.heading,footprint:[wide,max(wide,reach+.84),reach]});
    if(t.bare>0){const q=at(t,t.heading,1.5*t.scale);out.push({type:'log',variant:0,scale:1,...q,yaw:t.heading,footprint:[.34,1.2,0]})}
   }
   if(t.s==='log')out.push({type:'log',variant:0,scale:1,x:t.lx,z:t.lz,yaw:t.lyaw,footprint:[.34,1.2,0]});
  }
  return out;
 }
 let stopped=false;
 const arm={...space.arm??{yaw:0,radius:4.3,height:.9,curl:.4}};
 const packers={staff,get people(){return shown()},get count(){return busy().length},get holding(){return crew.filter(c=>!c.away||c.load||c.inside).length},load:0,
  get save(){return crew.map(({person:p,away,seat,inside,fresh})=>({x:p.x,z:p.z,yaw:p.yaw,load:0,...away&&{off:true},...inside&&{seat,inside},...fresh&&{fresh}}))},
  get held(){return still},get walking(){return crew.some(c=>c.phase==='walk')},get leaving(){return over},get gone(){return gone},
  leave(){over=true},only(n){crew.length=min(crew.length,n)},
  // Everybody, the one who will drive the excavator first.
  get hands(){return [...crew].sort((a,b)=>(b.seat==='digger')-(a.seat==='digger')).map(c=>c.seat==='digger'&&c.inside?{...c.person,...place.fetch?.at}:c.person)},
  release(any=false){const c=crew.find(c=>(c.away||over)&&!c.load&&!c.inside)??(over||any?crew.find(c=>!c.load&&!c.inside):null);if(!c)return null;if(c.tree)c.tree.by=null;crew.splice(crew.indexOf(c),1);return c.person},
  advance(dt){if(over){gone+=dt;for(const c of [...crew])step(c,dt)}}};
 const job={clearing:true,by:plan.by,packers,parts,solids,workers:[],passes:0,paused:false,done:false,note:'',
  machine:{arm,bucket:0,air:0,fall:[]},
  get stopped(){return stopped},set stopped(v){stopped=v},
  get turn(){return turn},get moved(){return trees.reduce((n,t)=>n+(t.s==='gone'?weigh(t):0),0)},
  get progress(){return trees.reduce((n,t)=>n+({up:0,falling:.3,down:.4,log:.7,held:.9}[t.s]??1),0)/trees.length},
  get cleared(){return trees.filter(t=>t.s==='gone').length},total:trees.length,get down(){return trees.filter(t=>t.s!=='up').length},get forced(){return forced},
  get held(){return still},get driving(){return machined&&phase==='away'},get wheel(){return phase},
  get save(){
   // A log on somebody's shoulder is on the ground beside them when the game
   // opens again, and a tree coming down has come down.
   const held=crew.filter(c=>c.load).map(c=>c.person),list=trees.map(({s,heading,lx,lz,lyaw,axe})=>({s:s==='falling'?'down':s,...heading!==undefined&&{heading},...s==='log'&&{lx,lz,lyaw},...axe&&{axe}}));
   for(const p of held){const t=list.find(t=>t.s==='gone'&&!t.again);if(t)Object.assign(t,{s:'log',lx:p.x+.9*sin(p.yaw),lz:p.z+.9*cos(p.yaw),lyaw:p.yaw,again:true})}
   if(['roll','face','push','back'].includes(phase))mach.save();
   return {trees:list,phase,...wait!==null&&{wait}};
  },
  advance(dt){
   clock+=dt;still+=dt;
   for(const c of [...crew])step(c,dt);
   ram(dt);
   // Its branches go, and there lies a log.
   for(const t of trees)if(t.s==='down'&&(t.bare=(t.bare??0)+dt/TIME.bare)>=1){cut(t);mark()}
   if(!busy().length||phase==='away'&&driver()?.inside)still=0;
   const empty=!crew.some(c=>c.load);
   if(empty&&(stopped?!trees.some(t=>['falling','down'].includes(t.s))&&!driver()?.inside:trees.every(t=>t.s==='gone')&&(phase==='parked'||phase==='none'))){job.done=true;packers.leave()}
  }};
 return job;
}
