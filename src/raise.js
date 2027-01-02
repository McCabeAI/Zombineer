import {lay,BUCKET_KG,LOOSE_DENSITY,NATIVE_DENSITY,REACH_MIN,REACH_MAX} from './soil.js';
import {assignment,beside,clearBearing,QUIET} from './earthwork.js';
import {createDiggers,SHOVEL,BARE} from './diggers.js';
import {excavation} from './excavation.js';
import {landingPoint,planBank} from './bank.js';
import {finishPlan} from './ramp.js';
import {RAMP,bowls,firm,missing,spare,widen} from './dozer-plan.js';
import {createOperator} from './operator.js';
import {TRACK_YAW} from './digger.js';
import {createGlide} from './glide.js';
import {createBlade} from './blade.js';
import {createFeeder,digSpots,pitBlock} from './teamwork.js';
import {armAt,clash,vehicle} from './solids.js';

// Raising ground. The player draws where and how high. The crew finds the
// dirt, or takes it from where the player says, and the soil is only moved,
// never made.
export const levels=[0,1,2,3,5];
const batter=3; // packed earth stands this steep, about 72 degrees
// Minutes. Whichever machine comes first needs the same walk round and warm-up,
// and the second one less. An excavator takes 13 to 24 seconds a load in the
// makers' tables, and no operator keeps going all hour, so a load comes to
// about half a minute with placing it. Pressing it firm is our estimate.
const START=16,SWITCH=8,PRESS=.35,PACE=.8;
// On screen two people came out up to a tenth slower than their trial, so they
// are only offered where the trial says they win by more than that.
const CLEAR=.88;
const perLoad=plan=>.46+.013*Math.max(3,gap(plan.to,plan.center))+(plan.steep?PRESS:0);
const area=.0625,lean=.7; // loose dirt stands no steeper than this
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Where there is no excavator in the middle, people reach all of it.
const least=plan=>plan.inner??REACH_MIN;
const inRing=(p,plan)=>{const r=Math.hypot(p.x,p.z);return r>=least(plan)&&r<=REACH_MAX};

// What the shape needs once its sides have slumped to a natural slope.
function volume(soil,points,level){
 const s=soil.step,skirt=Math.max(0,level)/lean;let kg=0;
 const marks=new Set(points.map(p=>p.x+','+p.z)),seen=new Set();
 const k=Math.ceil(skirt/s);
 for(const p of points)for(let i=-k;i<=k;i++)for(let j=-k;j<=k;j++){
  const q={x:p.x+i*s,z:p.z+j*s},id=q.x+','+q.z;
  if(seen.has(id)||Math.hypot(i,j)*s>skirt)continue;
  if(!marks.has(id)&&i|j){
   // Only the nearest mark decides how high the slope is here.
   let near=Infinity;
   for(const m of points)near=Math.min(near,gap(m,q));
   seen.add(id);kg+=Math.max(0,level-lean*near-soil.height(q.x,q.z))*area*LOOSE_DENSITY;
  }else{seen.add(id);kg+=Math.max(0,level-soil.height(q.x,q.z))*area*LOOSE_DENSITY}
 }
 return kg;
}
const keepOf=plan=>plan.steep?.9:Math.max(0,plan.level)/lean+.5;
// Rebuilds the parts of a plan that are worked out rather than stored.
// The way on and off a slope stays whole. Nobody digs a pit at its foot.
const inLane=({x,z,yaw},p)=>{const s=(p.x-x)*Math.sin(yaw)+(p.z-z)*Math.cos(yaw),l=(p.x-x)*Math.cos(yaw)-(p.z-z)*Math.sin(yaw);return s>-.3&&s<6.5&&Math.abs(l)<2.1};
// Every spot within r of any of these, with how far the height falls off
// from the nearest: `fall` per metre.
function around(points,r,fall=0,level=0){
 const out=new Map(),n=Math.floor(r/.25+1e-6),near=[];
 for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){const d=Math.hypot(i,j)*.25;if(d<=r)near.push([i*.25,j*.25,d*fall])}
 for(const p of points){const top=p.top??level;for(const [u,v,d] of near){const k=(p.x+u)+','+(p.z+v);if(!(out.get(k)>=top-d))out.set(k,top-d)}}
 return out;
}
// The ground that the shape itself takes up. Many pits are tried for one shape,
// so it is worked out once.
const known=new WeakMap();
function closed(plan,keep){
 const {points,cuts}=plan,had=known.get(points);
 if(had?.keep===keep&&had.n===points.length&&had.cuts===cuts&&had.m===cuts?.length)return had.shut;
 const shut=new Set(around(points,keep+1e-9).keys());for(const k of around(cuts??[],.6-1e-9).keys())shut.add(k);
 known.set(points,{keep,n:points.length,cuts,m:cuts?.length,shut});return shut;
}
export function prepare(plan,busy=()=>false){
 const keep=keepOf(plan),{source}=plan;
 let shut=null;const seen=new Map();
 const may=p=>{
  const r=Math.hypot(p.x,p.z);if(r<least(plan)-.2||r>8.1)return false;
  shut??=closed(plan,keep);
  // The blade leaves a hole the excavator is digging alone.
  if(plan.pit&&gap(p,plan.pit)<plan.pit.r+.8)return false;
  return !shut.has(p.x+','+p.z)&&!busy(p)&&!plan.clear?.some(q=>inLane(q,p));
 };
 source.ok=p=>{const k=p.x+p.z*1000;let v=seen.get(k);if(v===undefined)seen.set(k,v=may(p));return v};
 source.nodes=bowls(source);
 return plan;
}
const holds=(soil,source)=>source.nodes.reduce((kg,p)=>kg+spare(soil,p,p.low),0);

// The smallest pit here that holds enough. Deep ones are for the excavator.
function pitAt(soil,plan,at,kg,deep){
 const others=plan.source?.pits??[];
 const dig=(r,depth)=>{
  plan.source={pits:[...others,{x:at.x,z:at.z,r,depth,...deep&&{side:lean}}],grown:0};prepare(plan,plan.busy);
  return holds(soil,plan.source)>=kg;
 };
 for(const depth of deep?[1.4,1.95]:[.45,.7,.95]){
  // If the widest won't do, nor will the rest.
  if(!dig(2.95,depth))continue;
  for(let r=1.2;r<2.95;r+=.25)if(dig(r,depth))return true;
  return dig(2.95,depth);
 }
 return false;
}
// The bulldozer takes its dirt as an even, shallow cut over a wide strip, where
// the player says or else close to the shape. It goes deeper only where there
// is no more room.
export function strip(soil,plan){
 const want=Math.max(0,plan.total-(plan.cuts?.reduce((kg,p)=>kg+soil.quoteCut(p.x,p.z,-p.top),0)??0))*2;
 if(!plan.source.pits.length||plan.haul)return plan.source;
 const own=plan.source,spots=[];
 for(let i=0;i<36;i++)for(const r of [5.2,6.2]){
  const a=i*Math.PI/18,p={x:Math.sin(a)*r,z:Math.cos(a)*r},near=Math.min(...plan.points.map(q=>gap(p,q)));
  if(clearOf(p,plan.center)<2.4)continue;
  spots.push({p,score:(plan.from?gap(p,plan.from)*2+near*.2:near)+(r>6?.1:0)-Math.min(6,Math.max(0,soil.height(p.x,p.z))*9)});
 }
 spots.sort((a,b)=>a.score-b.score);
 for(const depth of [.3,.42,.55,.7,.85]){
  const pits=[];plan.source={pits,grown:0};let held=0;
  for(const {p} of spots){
   if(pits.some(q=>gap(p,q)<1.9))continue;
   pits.push({...p,r:2.5,depth});prepare(plan,plan.busy);const now=holds(soil,plan.source);
   if(now<held+250){pits.pop();continue}
   held=now;if(held>=want){const s=plan.source;plan.source=own;return s}
   if(pits.length>=8)break;
  }
 }
 const s=plan.source;plan.source=own;return holds(soil,prepare({...plan,source:s},plan.busy).source)>holds(soil,own)?s:own;
}
// A big shape may need dirt from two or three places.
function pits(soil,plan,spots,kg,deep=false){
 const used=[];if(deep)plan.source=undefined;
 for(const p of spots){
  if(used.some(q=>gap(p,q)<4.2))continue;
  const before=plan.source?holds(soil,plan.source):0,had=plan.source;
  if(pitAt(soil,plan,p,kg,deep))return true;
  if(holds(soil,plan.source)<before+900){plan.source=had;continue}
  used.push(p);if(used.length===6)return false;
 }
 return false;
}

// A steep wall: every drawn spot to full height, and a narrow foot round it.
function steepShape(soil,cells,level){
 const out=new Map([...cells.values()].map(({x,z,top=level})=>[x+','+z,{x,z,top}])),n=Math.ceil(level/batter/.25),drawn=new Set(out.keys());
 for(const {x,z,top:high=level} of cells.values())for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
  const p={x:x+i*.25,z:z+j*.25,top:high-batter*Math.hypot(i,j)*.25,foot:true},k=p.x+','+p.z,r=Math.hypot(p.x,p.z);
  // What the player drew next to it stays as drawn.
  if(drawn.has(k))continue;
  if(p.top>.05&&(r>2.9||!soil.inner)&&r<8&&!soil.shut?.(p.x,p.z)&&!(out.get(k)?.top>=p.top))out.set(k,p);
 }
 return [...out.values()].filter(p=>p.top-firm(soil,p)>.005);
}

export function planRaise(soil,cells,ft,from=null,tools='all',busy=()=>false,steep=false,truck=null,cuts=null,clear=null){
 const level=ft*.3048,points=steep&&ft?steepShape(soil,cells,level):[...cells.values()].filter(p=>level-soil.height(p.x,p.z)>.005).map(({x,z})=>({x,z}));
 const plan={raise:true,ft,level,depth:0,points,kg:0,radius:0,...soil.inner!==REACH_MIN&&{inner:soil.inner},...from&&inRing(from,{inner:soil.inner})&&{from:{x:from.x,z:from.z}},...steep&&ft&&{steep:true},...clear?.length&&{clear}};
 if(!cells.size)return {...plan,error:'Draw between the rings'};
 plan.kg=missing(soil,plan);
 // High ground the player wants gone goes into the low ground first.
 const trim=cuts?.reduce((kg,p)=>kg+soil.quoteCut(p.x,p.z,-p.top),0)??0;if(trim)plan.cuts=cuts;
 if(plan.kg<20&&trim<20)return {...plan,error:ft?'Already this high':'Already level'};
 const work=points.length?points:cuts;plan.center={x:0,z:0};for(const p of work){plan.center.x+=p.x/work.length;plan.center.z+=p.z/work.length}
 Object.defineProperty(plan,'busy',{value:busy});
 const total=plan.steep?plan.kg:volume(soil,points,level);plan.total=total;

 const over=trim-total,effort=Math.max(total,trim);
 if(trim)plan.kg=total+trim;
 if(over>-20){
  // The high ground is enough. What is left over goes on a pile.
  plan.source={pits:[],grown:4};prepare(plan,busy);
  if(over>60){
   const bank=planBank(soil,{points:[...points,...cuts],kg:over,center:plan.center},from);
   Object.assign(plan,{to:bank.to,radius:bank.radius,stackedKg:bank.stackedKg,spoil:true});
   if(bank.error)return {...plan,error:bank.error.replace('of the cut','of your marks').replace('the cut','your marks')};
  }else Object.assign(plan,{to:plan.center,radius:0,even:true});
  return staff(plan,effort,tools);
 }
 const want=(total-trim)*1.15;
 const far=from&&Math.hypot(from.x,from.z)>8.2&&tools==='all'&&truck;
 if(far)plan.error='No way in for the truck. Take dirt from closer by.';
 else if(from&&!inRing(from,plan))plan.error=soil.inner?'Keep the dirt source between the rings':'Take dirt from closer by.';
 else{
  // Spare dirt first, and close by. Otherwise a pit with a clear run.
  const options=[];
  for(let i=0;i<36;i++)for(const r of soil.inner?[5.2,6]:[3.4,4.3,5.2,6]){
   const a=i*Math.PI/18,p={x:Math.sin(a)*r,z:Math.cos(a)*r};
   if(soil.inner&&!soil.looseHeight(p.x,p.z)&&Math.abs(p.x)+Math.abs(p.z)>10||busy(p))continue;
   const d=gap(p,plan.center),pile=Math.max(0,soil.height(p.x,p.z)),t=soil.inner?clearOf(p,plan.center):9;
   options.push({p,score:(from?gap(p,from)*.5:0)+d*.5+Math.max(0,4.6-d)*3+(t<3.6?(3.6-t)*3:0)-Math.min(6,pile*9)});
  }
  options.sort((a,b)=>a.score-b.score);
  const spots=[...from?[from]:[],...options.map(o=>o.p)];
  plan.deep=!pits(soil,plan,spots,want);
  if(plan.deep&&!pits(soil,plan,spots,want,true))plan.error='Needs more dirt than is in reach. Mark a smaller area.';
 }
 // The truck brings it from the spoil heap instead.
 if(plan.error&&truck&&tools==='all'&&(far||!from||inRing(from,plan))){
  const kg=(total-trim)*1.1,haul=truck(Object.assign(plan,{keep:keepOf(plan)}),'in');
  if(haul&&haul.heap<kg)plan.error='The spoil heap is too small for this. Mark a smaller area.';
  else if(haul){
   const trips=haul.trips=Math.ceil(kg/11000);
   plan.source={pits:[{...haul.spot,r:3.1,depth:0}],grown:4};prepare(plan,busy);
   delete plan.error;plan.deep=false;
   Object.assign(plan,{haul,to:haul.spot,radius:2.5});
   const c=assignment(total,gap(haul.spot,plan.center),'all');
   // Four people with shovels load each truck, then work carries on at both ends.
   plan.options=[{name:'Excavator',workers:6,minutes:(c.name==='Excavator'?c.minutes:16+Math.ceil(total/BUCKET_KG)*.55)+trips*haul.minutes+kg*.0055}];
   if(plan.steep)plan.options[0].minutes+=Math.ceil(total/BUCKET_KG)*PRESS;
   plan.crew=plan.options[0];return plan;
  }
 }
 if(plan.source){const {x,z,r}=plan.source.pits[0];Object.assign(plan,{to:{x,z},radius:r})}
 if(plan.error)return plan;
 return staff(plan,effort,tools);
}
// Who does it, and how long it takes them.
function staff(plan,total,tools){
 const haul=Math.max(3,gap(plan.to,plan.center));
 plan.options=[assignment(total,haul,tools)];
 if(plan.steep){
  // The operator presses each load firm with the bucket. People with shovels
  // or bare hands stamp down what they have just put there.
  const o=plan.options[0],machine=o.name==='Excavator';
  plan.options[0]={...o,minutes:o.minutes+(machine?Math.ceil(total/BUCKET_KG)*PRESS:total*(o.name==='Hands'?BARE:SHOVEL).firm)};
 }
 plan.crew=plan.options[0];
 // The bulldozer is the first choice. Try it before settling on anything else.
 plan.checking=tools==='all';
 return plan;
}
// How near a straight run between two spots comes to the parked excavator.
function clearOf(a,b){
 const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,-(a.x*dx+a.z*dz)/(dx*dx+dz*dz||1)));
 return Math.hypot(a.x+dx*t,a.z+dz*t);
}

// Piles and holes that were there before the job, and may stay.
function piles(soil,plan){
 const own=new Set([...plan.points,...plan.cuts??[]].map(p=>p.x+','+p.z)),out=[];
 for(let x=-8.5;x<=8.5;x+=.25)for(let z=-8.5;z<=8.5;z+=.25){const top=soil.height(x,z);if(Math.abs(top)>.05&&!own.has(x+','+z))out.push({x,z,top:+top.toFixed(3)})}
 return out;
}
// What is left for the excavator once the bulldozer has done the bulk: fill
// the edges, pressing them firm where they have to stand, and clear whatever spilled onto the ground around them.
// Worked out from the ground as it is, so it can be picked up at any time.
export function trimming(soil,plan){
 if(plan.pit)plan={...plan,source:{grown:plan.source.grown,pits:[...plan.source.pits,plan.pit],nodes:[...plan.source.nodes,...bowls({pits:[plan.pit],ok:p=>Math.hypot(p.x,p.z)>=REACH_MIN-.2&&Math.hypot(p.x,p.z)<8.1})]}};
 const id=p=>p.x+','+p.z,was=new Map([...plan.was??[],...plan.cuts??[]].map(p=>[id(p),p.top]));
 const points=plan.points.map(({x,z,top=plan.level})=>({x,z,top})),shape=new Map(points.map(p=>[id(p),p.top])),pit=new Set(plan.source.nodes.map(id)),cuts=[];
 const sides=!plan.steep||plan.easy?around(plan.points,Math.max(0,plan.level)/RAMP,RAMP,plan.level):null;
 for(let x=-8.5;x<=8.5;x+=.25)for(let z=-8.5;z<=8.5;z+=.25){
  const r=Math.hypot(x,z),p={x,z},h=soil.height(x,z);if(r<2.6||r>8.5||pit.has(id(p))&&h<.05)continue;
  // Ruts in ground nobody meant to touch are filled in again.
  const old=was.get(id(p))??0;
  if(h<old-.15&&!shape.has(id(p))){if(r>REACH_MIN&&r<8.2)points.push({x,z,top:old});continue}
  let top=shape.get(id(p));
  if(top===undefined){
   top=Math.max(old,sides?.get(id(p))??-9);
  }
  if(h>top+.08)cuts.push({x,z,top});
 }
 const hole=plan.source.pits[0],trim={...plan,source:{...plan.source},points,cuts:cuts.length?cuts:[{x:0,z:REACH_MIN,top:9}],finish:undefined,light:true,
  to:plan.spoil||plan.even||!hole?plan.to:{x:hole.x,z:hole.z},even:false,backfill:!plan.spoil&&!plan.even&&!!hole};
 Object.defineProperty(trim,'busy',{value:plan.busy});prepare(trim,plan.busy);
 trim.kg=missing(soil,trim)+cuts.reduce((kg,p)=>kg+soil.quoteCut(p.x,p.z,-p.top),0);
 return trim;
}
// Dirt left standing where nobody asked for it, compared with the ground before.
export function spilled(before,after,plan){
 let kg=0;
 for(let x=-9.25;x<=9.25;x+=.25)for(let z=-9.25;z<=9.25;z+=.25){
  const h=after.height(x,z);if(h<.04)continue;
  let near=Infinity;for(const p of plan.points)near=Math.min(near,gap(p,{x,z}));
  kg+=Math.max(0,h-Math.max(0,before.height(x,z),plan.level-lean*near))*area*LOOSE_DENSITY;
 }
 return kg;
}
// Try the job with the bulldozer on a copy of the ground, so the time shown
// is how long the work really takes. Spread over frames with advance().
export function rehearse(soil,plan,start,yard){
 const solo=alone(soil,plan,start,yard),ground=soil.copy();let list=null,run=null,pair=null;
 return {advance(seconds){
  if(!list){
   if(!solo.advance(seconds))return false;
   const name=plan.crew?.name;
   list=(name==='Bulldozer'||name==='Excavator')&&plan.raise&&!plan.haul&&!plan.ramp&&!plan.finish&&!plan.even&&!plan.spoil&&plan.total>3000?digSpots(plan,at=>pitFor(ground,plan,at)).map(pit=>({pit})):[];
   // One person can start now. How two would do it takes a little longer.
   plan.checking=false;return !list.length;
  }
  // Two people: one digs with the excavator, the other shapes with the blade.
  run??=tryOut(ground,{...plan,...list[0],bite:plan.bite??2200},start,yard,Math.min(START+(plan.crew.minutes-START)*CLEAR,pair?.crew.minutes??Infinity));if(!run.advance(seconds))return false;
  const f=run.found?.crew.minutes<=START+(plan.crew.minutes-START)*CLEAR?run.found:null;(plan.pairs??=[]).push({...list[0],...run.tried,minutes:f?.crew.minutes});if(f&&!(pair?.crew.minutes<=f.crew.minutes))pair={...f,...list[0],crew:{...f.crew,workers:2}};
  run=null;list.shift();if(list.length)return false;
  if(pair)plan.pair=pair;
  return true;
 }};
}
// A hole for the excavator that holds as much of the job as one spot can.
function pitFor(soil,plan,at){
 const trial={...plan,source:{pits:[],grown:0}};Object.defineProperty(trial,'busy',{value:plan.busy});
 pitAt(soil,trial,at,plan.total*1.1,true);const p=trial.source.pits[0];
 return p&&holds(soil,trial.source)>Math.min(6000,plan.total*.6)?p:null;
}
function alone(soil,plan,start,yard){
 // First choice: push up a pile that lies ready. Otherwise the crew builds it
 // and the bulldozer only grades the slope and drives up it.
 if(plan.ramp)return tryOut(soil,plan,start,yard);
 const was=piles(soil,plan);if(was.length)plan.was=was;
 const ways=plan.steep&&!plan.easy?[{bite:2200},{bite:2800,one:.4}]:[{bite:2200},{bite:3000}];
 let push=plan.push,bulk=!plan.haul&&!plan.deep&&plan.points.length>0,run=null,last=null,alone=null,best=null,way=0,dug=0;
 const blade=()=>{plan.options.unshift(best.crew);Object.assign(plan,best);prepare(plan,plan.busy);delete plan.finish};
 return {advance(seconds){
  if(push){
   run??=tryOut(soil,push,start,yard);if(!run.advance(seconds))return false;
   run=null;
   if(!push.error&&push.crew.minutes<plan.crew.minutes){for(const k of ['steep','finish','deep'])delete plan[k];Object.assign(plan,push);return true}
   push=null;return false;
  }
  // The excavator alone, load by load, for an honest comparison.
  if(!alone){
   alone=startFill(soil.copy(),prepare({...plan,source:{grown:plan.source.grown,pits:plan.source.pits.map(p=>({...p}))}},plan.busy));
   if(plan.crew.name!=='Excavator'||plan.haul)alone.done=true;
  }
  if(!alone.done){for(let t=0;t<seconds*4&&!alone.done;t+=.1){alone.advance(.1);dug+=.1}if(!alone.done)return false;
   if(alone.passes)plan.crew={...plan.crew,minutes:START+dug/60/PACE};plan.options=[plan.crew]}
  if(bulk){
   // Two ways of going about it, and the quicker one wins.
   run??=tryOut(soil,{...plan,...ways[way]},start,yard);if(!run.advance(seconds))return false;
   if(run.found&&!(best?.crew.minutes<=run.found.crew.minutes))best=run.found;(plan.tries??=[]).push(run.tried);
   run=null;if(++way<ways.length)return false;
   bulk=false;plan.checking=false;
   if(best?.crew.minutes<=plan.crew.minutes+1){blade();return true}
   return !plan.finish;
  }
  last??=finishPlan(plan.finish);run??=tryOut(finished(soil,plan),last,start,yard);
  if(!run.advance(seconds))return false;
  plan.checking=false;
  if(last.error)delete plan.finish;
  // Counting the bulldozer's run at the end, was it the quicker way after all?
  else if(best?.crew.minutes<=plan.crew.minutes+last.crew.minutes+1)blade();
  else plan.crew={...plan.crew,workers:plan.crew.workers+1,minutes:plan.crew.minutes+last.crew.minutes};
  return true;
 }};
}
// The ground as it will be when the digging and packing are done.
export function finished(soil,plan){
 const cut=Float64Array.from(soil.layers.cut),fill=Float64Array.from(soil.layers.fill),n=p=>Math.round(p.x/soil.step)+(soil.size-1)/2+(Math.round(p.z/soil.step)+(soil.size-1)/2)*soil.size;
 for(const p of [...plan.points,...plan.cuts??[]])if(p.top!==undefined){cut[n(p)]=-p.top;fill[n(p)]=0}
 return soil.copy({cut,fill});
}
// `most` is the time to beat. Past it there is no point in going on.
function tryOut(soil,plan,start,yard,most=Infinity){
 const from=plan.ramp?{...plan.source,grown:0}:strip(soil,plan);
 // Its own copy of the pits: a trial may open them up, the real job's stay.
 const copy=soil.copy(),trial=prepare({...plan,source:{grown:from.grown,pits:from.pits.map(p=>({...p}))}},plan.busy);
 const source={grown:0,pits:trial.source.pits.map(p=>({...p}))};
 const still=[...armAt({yaw:stowFor(plan),radius:3.3,height:1.28,curl:.31}),...yard.solids?.()??[]];
 // It can no more swing through the excavator here than on the real job.
 const into=p=>clash(vehicle('bulldozer',{...p,lift:0}),still)?.depth??0,free=(a,b)=>{const d=into(b);return d<=.02||d<=into(a)+1e-9};
 const blade=createBlade(copy),machine=createGlide({start,height:copy.height,loose:copy.looseHeight,blade,free});
 const feeder=plan.pit?createFeeder(copy,plan,{lacks:lacksOf(copy,trial)}):null;
 const op=createOperator(copy,trial,{...yardFor(plan,yard),team:!!feeder});let time=0,spent=0,fill=null,dug=0;
 // How much of the drawn height is missing, as a share of all of it.
 const marks=plan.points.filter(p=>!p.foot),uneven=()=>marks.reduce((v,p)=>v+Math.max(0,(p.top??plan.level)-copy.height(p.x,p.z)),0)/marks.reduce((v,p)=>v+Math.max(.01,(p.top??plan.level)-soil.height(p.x,p.z)),0);
 // Good enough to leave: within two inches or so, and no real holes.
 const good=()=>{let v=0,deep=0;for(const p of marks){const d=(p.top??plan.level)-copy.height(p.x,p.z);v+=Math.max(0,d,-d-.08);if(Math.abs(d)>.25)deep++}return v/marks.length<.055&&deep<marks.length*.04};
 const out={advance,found:null,tried:null};let rough=false;return out;
 function advance(seconds){
  for(let t=0;t<seconds&&!op.done;t+=1/30){feeder?.advance(1/30);op.drive({machine:feeder?.guard(machine)??machine,blade});machine.advance(1/30);time+=1/30;if(time>1500)break}
  if(START+time/60/PACE>most){out.tried={time};return true}
  if(!op.done&&time<=1500)return false;
  const left=plan.ramp?missing(copy,trial)/plan.kg:0;
  if(plan.ramp){
   plan.checking=false;plan.left=left;
   if(!op.climbed){plan.error='The bulldozer can’t finish that slope. Try another spot.';return true}
   plan.crew={name:'Bulldozer',workers:1,minutes:START+time/60/PACE};plan.options=[plan.crew];return true;
  }
  // Then the excavator's share, on the same copy.
  if(!fill){
   spent=time;rough=good();const trim=trimming(copy,trial);
   plan.placed=1-missing(copy,{...trim,points:trim.points.slice(0,plan.points.length)})/plan.total;fill=startFill(copy,trim);
  }
  for(let t=0;t<seconds*4&&!fill.done;t+=.1){fill.advance(.1);dug+=.1}
  if(!fill.done)return false;
  // Loose banks the bulldozer got right don’t need a second machine.
  const soft=!plan.steep||plan.easy,loads=soft&&rough?0:fill.passes,all=plan.total/BUCKET_KG,short=uneven();
  // It has to be back at its parking spot before the arm may swing.
  const {pose}=machine,home=!yard.home||gap(pose,yard.home)<2.5;
  out.tried={home,loads,all,short,passes:op.passes,left:op.left,sweeps:op.sweeps,time:spent,buckets:feeder?.loads};
  if(home&&short<.06&&plan.placed>=.5){
   const push=START+time/60/PACE,trim=loads?(feeder?0:SWITCH)+dug/60/PACE:0; // the other one is already in the excavator
   const {bite,one,placed}=plan;
   out.found={bite,...one&&{one},placed,source,sec:time,share:push/(push+trim),crew:{name:'Bulldozer',workers:1,minutes:push+trim,touch:loads>0}};
  }
  return true;
 }
}

// While the bulldozer works, the arm lies along the tracks on the far side.
export function stowFor(plan){
 if(plan.pit)return Math.atan2(plan.pit.x,plan.pit.z);
 const all=[...plan.points,...plan.source.pits],side=all.reduce((s,p)=>s+p.x*Math.sin(TRACK_YAW)+p.z*Math.cos(TRACK_YAW),0);
 return TRACK_YAW+(side>0?Math.PI:0);
}
const yardFor=(plan,yard)=>{const yaw=stowFor(plan);return {...yard,blocks:[...yard.blocks,// The back of the excavator swings round while it digs.
 ...plan.pit?[pitBlock(plan.pit),{x:0,z:0,yaw:TRACK_YAW,w:4.5,h:3,d:4.5}]:[{x:2.9*Math.sin(yaw),z:2.9*Math.cos(yaw),yaw,w:1.5,h:3,d:2.3}],...(yard.solids?.()??[]).filter(s=>s.r||s.still||s.wreck).map(s=>({x:s.x,z:s.z,yaw:s.yaw??0,w:1.8*(s.r??s.w),d:1.8*(s.r??s.d),h:s.hi}))]}};

// Dirt the shape still needs, with the slopes at its sides.
function lacksOf(soil,plan){
 const all=[...around(plan.points,plan.steep&&!plan.easy?0:Math.max(0,plan.level)/lean,lean,plan.level)].map(([k,top])=>{const [x,z]=k.split(',').map(Number);return {x,z,top}}).filter(p=>p.top>Math.min(0,plan.level)-1e-6);
 return ()=>all.reduce((kg,p)=>kg+Math.max(0,p.top-soil.height(p.x,p.z)),0)*area*LOOSE_DENSITY;
}
// Hands, shovels or the excavator: dig a load from the source, carry it over
// and shake it out where the shape is lowest.
export function startFill(soil,plan,saved=null,truck=null,space=null,about=null){
 const name=plan.crew.name==='Bulldozer'?'Excavator':plan.crew.name,manual=name!=='Excavator';
 const bare=name==='Hands',limit=manual?(bare?BARE:SHOVEL).load:BUCKET_KG,reach=manual?.7:1.28;
 let load=0,from,to,last=plan.center??plan.points[0],idle=0,best=Infinity;
 let diggers=null;
 const state={advance,done:false,stopped:!!saved?.stopped,note:'',workers:[],get packers(){return diggers},passes:saved?.passes??0,
  get moved(){return plan.cuts?got:Math.max(0,plan.kg-missing(soil,plan))}};
 // High ground to take down: it fills the low spots, then goes on the pile.
 const cuts=(plan.cuts??[]).map(p=>({x:p.x,z:p.z,low:p.top,cut:true})),high=()=>cuts.reduce((kg,p)=>kg+spare(soil,p,p.low),0);
 // Counted between loads, so nothing is saved with dirt in the air.
 let spoiling=false,got=Math.max(0,plan.kg-missing(soil,plan)-high());
 const sources=()=>[...cuts,...plan.source.nodes];
 // Where one bucket would clear the most.
 function scoopOf(taken=()=>false){
  const left=cuts.map(p=>({p,kg:spare(soil,p,p.low)})).filter(q=>q.kg>.5);let best=null;
  for(const {p} of left)if(inRing(p,plan)&&!taken(p)){let kg=0;for(const q of left)if(gap(p,q.p)<reach)kg+=q.kg;const worth=plan.light?kg>(plan.steep&&!plan.easy?350:900)||soil.height(p.x,p.z)-p.low>(plan.steep&&!plan.easy?.3:.5):kg>(manual?15:50)||soil.height(p.x,p.z)-p.low>.12;if(!worth)continue;kg=Math.min(kg,limit)-gap(p,last)*6;if(!best||kg>best.kg)best={p,kg}}
  return best;
 }
 // The deepest part of the pit, for dirt that goes back where it came from.
 function hollow(){
  let best=null,low=-.12;
  for(const p of plan.source.nodes)if(inRing(p,plan)){const h=soil.height(p.x,p.z);if(h<low&&cuts.every(q=>gap(p,q)>1)){low=h;best=p}}
  return best;
 }
 function take(){
  let kg=0;
  // No more than the shape still needs, or the last load leaves a lump.
  const want=spoiling?limit:Math.min(limit,Math.max(.5,(plan.steep?missing(soil,plan):missing(soil,plan)*1.05+5)-(diggers?.load??0)));
  for(const p of sources().filter(p=>gap(p,from)<reach&&!p.cut===!from.cut).sort((a,b)=>soil.height(b.x,b.z)-soil.height(a.x,a.z))){
   kg+=soil.cutTo(p.x,p.z,-p.low,want-kg);if(kg>=want-1e-7)break;
  }
  return load=kg;
 }
 function drop(x,z,kg){
  if(spoiling){lay(soil,x,z,kg);return}
  if(plan.steep){
   // Thin layers, lowest first, each one packed before the next goes on.
   for(const r of [1.1,1.7,2.6,20]){
    const near=plan.points.filter(p=>gap(p,{x,z})<r);
    for(let n=0;n<24&&kg>1e-6;n++){
     const was=kg;near.sort((a,b)=>firm(soil,a)-firm(soil,b));
     for(const p of near){
      soil.pack(p.x,p.z,p.top);
      const room=(p.top-firm(soil,p))*NATIVE_DENSITY/LOOSE_DENSITY;if(room<1e-4)continue;
      kg-=soil.fillTo(p.x,p.z,soil.height(p.x,p.z)+Math.min(.1,room),kg);soil.pack(p.x,p.z,p.top);if(kg<=1e-6)break;
     }
     if(kg===was)break;
    }
   }
   if(kg>1e-6)lay(soil,x,z,kg);else soil.settle();
   for(const p of plan.points)soil.pack(p.x,p.z,p.top);
   return;
  }
  // Shake it out in thin layers close by, then further along the shape,
  // rather than leave one heap.
  for(const r of [1.1,1.7,2.6,20]){
   const near=plan.points.filter(p=>gap(p,{x,z})<r).sort((a,b)=>soil.height(a.x,a.z)-soil.height(b.x,b.z));
   for(let n=0;n<14&&kg>1e-6;n++)for(const p of near){
    kg-=soil.fillTo(p.x,p.z,Math.min(p.top??plan.level,soil.height(p.x,p.z)+.1),kg);if(kg<=1e-6)break;
   }
  }
  if(kg>1e-6)lay(soil,x,z,kg);else soil.settle();
 }
 const machine=state.machine=excavation(soil,take,drop,null,space,!!plan.steep&&!manual&&(()=>!spoiling));
 const folds=space&&manual&&soil.inner>0;if(folds)machine.stow(clearBearing(plan,plan.source.pits));
 let started=!folds,quiet=0;
 const end=note=>{state.done=true;state.note=note??''};
 // What the truck still has to bring.
 if(truck)truck.wanted=()=>missing(soil,plan)*1.05-holds(soil,plan.source)-truck.load;
 // What the next load is: where from and where to. A person with a shovel
 // passes `ask`, and leaves alone what the others are at.
 function next(ask=null){
  state.waiting=false;
  const over=note=>{if(!ask?.carried)end(note);return null},taken=ask?.taken??(p=>!!truck?.over(p));
  if(state.stopped)return over();
  if(spilt>5)return over('Nobody can reach the last of it.');
  const short=missing(soil,plan),extra=high(),left=short+extra,bit=Math.max(25,plan.steep?0:plan.kg*.02);
  got=Math.max(0,plan.kg-left);spoiling=short<bit&&!!plan.cuts;
  if(short<bit&&extra<25)return over();
  const scrape=extra<25?null:scoopOf(taken);
  if(plan.light&&short<Math.max(400,plan.total*(plan.fine||plan.steep&&!plan.easy?.03:.06))&&(!scrape||plan.quick))return over();
  // The last dusting isn’t worth another bucketful.
  if(spoiling&&!scrape)return over();
  if(left<best-1){best=left;idle=0}else if(++idle>25+(ask?.crowd??0)*4)return over('The sides keep slipping. This is as high as it goes.');
  let low=0;to=null;
  if(spoiling){to=landingPoint(soil,{to:plan.backfill?hollow()??plan.to:plan.to,points:[...plan.points,...plan.cuts]});if(!to||plan.even)return over()}
  else for(const p of plan.points){const d=(plan.steep?p.top-firm(soil,p):(p.top??plan.level)-soil.height(p.x,p.z))-gap(p,ask?.at??last)*.01-(ask?.near(p)?.25:0);if(d>low||!to&&d>-.24){low=d;to=p}}
  // Only a skin is missing. Clear up instead.
  if(!to&&!spoiling&&scrape){spoiling=true;to=landingPoint(soil,{to:plan.backfill?hollow()??plan.to:plan.to,points:[...plan.points,...plan.cuts]})}
  if(!to)return over();
  from=scrape?scrape.p:null;let most=0;
  if(!from)for(const p of sources()){
   if(spoiling&&!p.cut||taken(p))continue;
   const kg=(p.cut?400:0)+spare(soil,p,p.low)*(1+Math.max(0,soil.height(p.x,p.z)))-gap(p,to)*.3;
   if(inRing(p,plan)&&kg>most&&spare(soil,p,p.low)>.5){most=kg;from=p}
  }
  // Scraping the last handfuls out of a pit wastes the swing. Open it up first.
  if(from&&!manual&&!from.cut&&!plan.haul){
   let kg=0;for(const p of plan.source.nodes)if(gap(p,from)<reach)kg+=spare(soil,p,p.low);
   if(kg<Math.min(limit*.5,short*.9)&&widen(plan.source))return next(ask);
  }
  if(!from){
   if(truck&&(!truck.home||truck.wanted()>0&&truck.more())){if(space&&!state.waited)machine.stow(beside(plan.haul.spot));state.waited=state.waiting=true;idle=0;return}
   // The others are at it all. Wait for one of them.
   if(ask?.crowd>1)return null;
   if(!widen(plan.source))return over('Out of dirt here. Raise it again from another spot.');
   return next(ask);
  }
  if(ask){const at=ask.stand(from);if(!at){skip.push({...from});if(skip.length>40)skip.shift();return null}state.passes++;return {from,to,at,spoil:spoiling}}
  last=to;load=0;state.passes++;state.waited=false;
  machine.scoop(from);machine.send(reachable(to));
 }
 // Spots nobody could find a place to stand at, for now.
 const skip=[];let spilt=0;
 if(manual)diggers=createDiggers(soil,{hands:bare,inner:soil.inner&&3.12,steep:!!plan.steep,space,saved:saved?.people??about},{
  next:(at,taken,stand,near)=>state.done?null:next({at,stand,near,taken:p=>taken(p)||skip.some(q=>gap(p,q)<.3),carried:diggers.load,crowd:diggers.count}),
  // `ok` asks for the neediest spot somebody can get at, or nothing.
  place(at,ok){
   if(ok){const need=p=>(p.top??plan.level)-soil.height(p.x,p.z),tried=[];for(const p of plan.points.filter(p=>need(p)>.02).sort((a,b)=>need(b)-need(a))){if(tried.some(q=>gap(p,q)<.6))continue;if(ok(p))return p;if(tried.push(p)>20)break}return null}
   return spoiling?plan.to:plan.points.reduce((a,p)=>(p.top??plan.level)-soil.height(p.x,p.z)>(a.top??plan.level)-soil.height(a.x,a.z)?p:a,plan.points[0]??plan.to);
  },
  spill(){spilt++},
  // Once it is called done nobody picks up any more.
  take(trip){if(state.done)return 0;from=trip.from;spoiling=!!trip.spoil;skip.length=0;return take()},
  spots:()=>plan.points,
  drop(trip,kg){spoiling=!!trip.spoil;if(!spoiling)spilt=0;drop(trip.to.x,trip.to.z,kg)},
  done(){got=Math.max(0,plan.kg-missing(soil,plan)-high())}});
 const reachable=p=>{const r=Math.hypot(p.x,p.z),k=Math.min(REACH_MAX,Math.max(REACH_MIN,r))/r;return {x:p.x*k,z:p.z*k}};
 function advance(dt){
  if(state.done)return;
  if(!started){machine.advance(dt);if(machine.phase!=='idle')return;started=true;if(!manual)return next()}
  if(manual){
   diggers.advance(dt);state.held=diggers.held;
   quiet=soil.inner||diggers.load||!diggers.count?0:quiet+dt;
   if(quiet>QUIET&&!state.stopped&&!state.done)end('The rest is out of reach');
   if(state.stopped&&!diggers.load)end();
   if(state.done)diggers.leave();
   return;
  }
  if(state.waiting){machine.advance(dt);return machine.phase==='idle'&&next()}
  machine.advance(dt);if(machine.phase!=='idle')return;
  next();
 }
 if(manual)diggers.staff(saved?.people?saved.people.filter(q=>!q.off).length:plan.crew.workers);else next();
 return state;
}

// Past the time it was given a job is nearly there, and ever nearer, but not done.
const near=x=>x<.85?x:1-.15*Math.exp((.85-x)/.15);
// Build it, then bring in the bulldozer to grade the slope and drive up it.
export function startGraded(soil,plan,rig,saved=null,truck=null,space=null){
 let fill=saved?.finishing?null:startFill(soil,plan,saved,truck,space),push=null,count=0;
 let packers=fill?.packers??null;
 const begin=()=>{push=startPush(soil,finishPlan(plan.finish),rig,saved?.finishing?saved:null,space)};
 if(!fill)begin();
 const now=()=>push??fill;
 const state={advance,done:false,stopped:!!saved?.stopped,note:'',
  // Set when the operator has to change machines.
  swap:false,get finishing(){return !!push},get dozer(){return !!push},get testing(){return !!push?.testing},
  get machine(){return now().machine},get workers(){return now().workers},get packers(){return packers},
  get waiting(){return !!fill?.waiting},get held(){return now().held??0},get passes(){return now().passes},
  get turn(){return count},get moved(){return push?plan.kg*.99:Math.min(plan.kg*.98,fill.moved)}};
 function advance(dt){
  if(state.done)return;
  const job=now(),was=job.turn??job.moved;job.stopped=state.stopped;job.advance(dt);packers=fill?.packers??packers;
  if((job.turn??job.moved)!==was||job.done)count++;
  if(!job.done)return;
  if(push||state.stopped||job.note){state.done=true;state.note=job.note;return}
  begin();fill=null;state.swap=true;
 }
 return state;
}

// The bulldozer does the bulk. Then the same operator walks over to the
// excavator and trims the edges. `rig` is the real machine at the worksite.
export function startPush(soil,plan,rig,saved=null,space=null){
 const feeder=plan.pit&&!saved?.touching?createFeeder(soil,plan,{space,lacks:lacksOf(soil,plan)}):null;
 if(feeder&&saved?.held>0)lay(soil,plan.pit.x,plan.pit.z,saved.held);
 const idle=feeder?.machine??excavation(soil,null,null,null,space);let fill=null,count=0,far=0,folded=false;
 if(space&&!feeder)idle.stow(stowFor(plan));
 let op=saved?.touching?null:createOperator(soil,plan,{...yardFor(plan,rig.yard),team:!!feeder},saved);
 if(op&&feeder)op.guard=feeder.guard;
 const share=plan.share??1;let spent=saved?.spent??0;
 // The part of the weight that is the bulldozer's.
 const bulk=share===1?1:Math.min(.95,plan.placed??share),trimmed=()=>Math.max(0,Math.min(1,(extra?plan.trim-missing(soil,extra):fill.moved)/Math.max(1,plan.trim)));
 // Bucket work the trial didn't see coming. Only the low spots of the shape.
 let extra=null;
 const state={dozer:true,advance,done:false,stopped:!!saved?.stopped,note:'',swap:false,get workers(){return []},
  get machine(){return fill?fill.machine:idle},get touching(){return !!fill},get tidying(){return !fill&&op?.sweeps>0},get testing(){return !!op&&['line up','climb','top','down'].includes(op.phase)},get passes(){return op?.passes??saved?.passes??0},
  // Changes only between passes, when it is safe to save.
  get turn(){return count},get spent(){return spent},get aloft(){return fill?undefined:feeder?.held},
  // Someone is called away: has the excavator put its load down and folded its
  // arm, and is the bulldozer home if that is where it should go?
  parting:null,home:false,get parted(){return !fill&&(!feeder||feeder.idle&&!feeder.held)&&(state.parting!=='home'||state.home)},get high(){return high},
  // How far along it is in time, going by the trial run.
  get progress(){
   if(plan.ramp||!plan.sec)return state.moved/plan.kg;
   const pushed=share*near(spent/plan.sec),from=extra?pushed:share;
   return fill?from+(1-from)*trimmed():pushed;
  },
  get moved(){
   if(fill)return plan.kg*(bulk+(1-bulk)*trimmed());
   return far=Math.max(far,Math.min(1,1-lackOf()/plan.kg)*plan.kg*bulk);
  }};
 // What is still missing, sloping sides and all.
 const sides=plan.ramp?null:[...around(plan.points,plan.steep&&!plan.easy?0:Math.max(0,plan.level)/lean,lean,plan.level)].map(([k,top])=>{const [x,z]=k.split(',').map(Number);return {x,z,top}}).filter(p=>p.top>Math.min(0,plan.level)-1e-6);
 const gapOf=()=>sides.reduce((v,p)=>v+Math.max(0,p.top-soil.height(p.x,p.z)),0),high=plan.ramp?1:saved?.high??Math.max(.01,gapOf());
 const lackOf=()=>plan.ramp?missing(soil,plan):Math.min(1,gapOf()/high)*plan.kg;
 function touch(){
  // Left lower than the trial run promised? Then the bucket finishes it.
  const marks=plan.points.filter(p=>!p.foot),low=marks.reduce((v,p)=>v+Math.max(0,(p.top??plan.level)-soil.height(p.x,p.z)),0)/marks.length,worst=Math.max(...marks.map(p=>(p.top??plan.level)-soil.height(p.x,p.z)));
  if(plan.ramp||state.stopped||share===1&&!(low>.055||worst>.35)){state.done=true;state.note=plan.ramp||missing(soil,plan)>plan.kg*.1?op.note:'';return}
  const trim=trimming(soil,plan);
  if(share===1){trim.fine=trim.quick=true;trim.points=trim.points.slice(0,plan.points.length);trim.kg=missing(soil,trim)+trim.cuts.reduce((kg,p)=>kg+soil.quoteCut(p.x,p.z,-p.top),0);extra=trim;plan.trim??=missing(soil,trim)}
  plan.trim??=trim.kg;
  fill=startFill(soil,trim,null,null,space);state.dozer=false;state.swap=!!op;
 }
 function advance(dt){
  if(state.done)return;
  if(fill){const n=fill.passes;fill.stopped=state.stopped;fill.advance(dt);if(fill.passes!==n||fill.done)count++;if(fill.done){state.done=true;state.note=fill.note}return}
  // The arm folds away before the bulldozer comes near it.
  if(!folded){idle.advance(dt);if(idle.phase!=='idle'&&!(feeder&&idle.held>1))return;folded=true}
  feeder?.advance(dt);
  spent+=dt;const n=op.passes;
  // Time's up: what little these passes still add is quicker with the bucket.
  if(!op.done)rig.work(op,dt,state.stopped||state.parting==='home'||spent>plan.sec*(share<1?1.02:1.1));
  if(op.passes!==n)count++;
  if(state.parting||state.stopped||op.done)feeder?.end();
  if(op.done&&!state.home){state.home=true;rig.release();count++}
  if(op.done&&(!feeder||feeder.idle&&!feeder.held)){count++;if(state.parting!=='home')touch()}
 }
 if(!op)touch();
 return state;
}
