import {createSoil,BUCKET_KG,LOOSE_DENSITY,NATIVE_DENSITY,REACH_MIN,REACH_MAX} from './soil.js';
import {assignment,handCrew} from './earthwork.js';
import {excavation} from './excavation.js';
import {bowls,missing,spare,widen} from './dozer-plan.js';
import {createOperator} from './operator.js';
import {createGlide} from './glide.js';
import {createBlade} from './blade.js';

// Raising ground. The player draws where and how high. The crew finds the
// dirt, or takes it from where the player says, and the soil is only moved,
// never made.
export const levels=[0,1,2,3,5];
const area=.0625,lean=.7; // loose dirt stands no steeper than this
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const inRing=p=>{const r=Math.hypot(p.x,p.z);return r>=REACH_MIN&&r<=REACH_MAX};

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
// Rebuilds the parts of a plan that are worked out rather than stored.
export function prepare(plan,busy=()=>false){
 const keep=Math.max(0,plan.level)/lean+.5,{source}=plan;
 source.ok=p=>{
  const r=Math.hypot(p.x,p.z);
  return r>=REACH_MIN-.2&&r<=8.1&&!busy(p)&&plan.points.every(q=>gap(p,q)>keep);
 };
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
// A big shape may need dirt from two or three places.
function pits(soil,plan,spots,kg,deep=false){
 const used=[];if(deep)plan.source=undefined;
 for(const p of spots){
  if(used.some(q=>gap(p,q)<4.2))continue;
  const before=plan.source?holds(soil,plan.source):0,had=plan.source;
  if(pitAt(soil,plan,p,kg,deep))return true;
  if(holds(soil,plan.source)<before+900){plan.source=had;continue}
  used.push(p);if(used.length===(deep?6:3))return false;
 }
 return false;
}

export function planRaise(soil,cells,ft,from=null,tools='all',busy=()=>false){
 const level=ft*.3048,points=[...cells.values()].filter(p=>level-soil.height(p.x,p.z)>.005).map(({x,z})=>({x,z}));
 const plan={raise:true,ft,level,depth:0,points,kg:0,radius:0};
 if(!cells.size)return {...plan,error:'Draw between the rings'};
 plan.kg=missing(soil,plan);
 if(plan.kg<20)return {...plan,error:ft?'Already this high':'Already level'};
 plan.center={x:0,z:0};for(const p of points){plan.center.x+=p.x/points.length;plan.center.z+=p.z/points.length}
 Object.defineProperty(plan,'busy',{value:busy});
 const total=volume(soil,points,level);plan.total=total;
 const want=total*1.15;
 if(from&&!inRing(from))plan.error='Keep the dirt source between the rings';
 else{
  // Spare dirt first, and close by. Otherwise a pit with a clear run.
  const options=[];
  for(let i=0;i<36;i++)for(const r of [5.2,6]){
   const a=i*Math.PI/18,p={x:Math.sin(a)*r,z:Math.cos(a)*r};
   if(!soil.looseHeight(p.x,p.z)&&Math.abs(p.x)+Math.abs(p.z)>10)continue;
   const d=gap(p,plan.center),pile=Math.max(0,soil.height(p.x,p.z)),t=clearOf(p,plan.center);
   options.push({p,score:(from?gap(p,from)*.5:0)+d*.5+Math.max(0,4.6-d)*3+(t<3.6?(3.6-t)*3:0)-Math.min(6,pile*9)});
  }
  options.sort((a,b)=>a.score-b.score);
  const spots=[...from?[from]:[],...options.map(o=>o.p)];
  plan.deep=!pits(soil,plan,spots,want);
  if(plan.deep&&!pits(soil,plan,spots,want,true))plan.error='Needs more dirt than is in reach. Mark a smaller area.';
 }
 if(plan.source){const {x,z,r}=plan.source.pits[0];Object.assign(plan,{to:{x,z},radius:r})}
 if(plan.error)return plan;
 const haul=gap(plan.to,plan.center);
 plan.options=[assignment(total,haul,tools)];
 plan.crew=plan.options[0];
 plan.checking=tools==='all'&&!plan.deep;
 return plan;
}
// How near a straight run between two spots comes to the parked excavator.
function clearOf(a,b){
 const dx=b.x-a.x,dz=b.z-a.z,t=Math.max(0,Math.min(1,-(a.x*dx+a.z*dz)/(dx*dx+dz*dz||1)));
 return Math.hypot(a.x+dx*t,a.z+dz*t);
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
 const copy=createSoil(soil.layers),trial=prepare({...plan,source:{grown:0,pits:plan.source.pits.map(p=>({...p}))}},plan.busy);
 const blade=createBlade(copy),machine=createGlide({start,height:copy.height,loose:copy.looseHeight,blade});
 const op=createOperator(copy,trial,yard);let time=0;
 return {advance(seconds){
  for(let t=0;t<seconds&&!op.done;t+=1/30){op.drive({machine,blade});machine.advance(1/30);time+=1/30;if(time>1500)break}
  if(!op.done&&time<=1500)return false;
  const left=missing(copy,trial)/plan.kg;plan.spill=spilled(soil,copy,plan)/plan.total;
  plan.checking=false;
  // A wide blade can’t build a narrow bank without burying the ground round it.
  if(left<.3&&plan.spill<.6){
   // Starting it up, and the odd second look, take time as well.
   let minutes=6+time/60*1.5;
   const touch=left>.05;if(touch)minutes+=8+Math.ceil(left*plan.kg/BUCKET_KG)*.6;
   plan.options.push({name:'Bulldozer',workers:1,minutes,touch});
   plan.options.sort((a,b)=>a.minutes-b.minutes);plan.crew=plan.options[0];
  }
  return true;
 }};
}

// Hands, shovels or the excavator: dig a load from the source, carry it over
// and shake it out where the shape is lowest.
export function startFill(soil,plan,saved=null){
 const name=plan.crew.name==='Bulldozer'?'Excavator':plan.crew.name,manual=name!=='Excavator';
 const limit=manual?(name==='Hands'?23:48):BUCKET_KG;
 let time=0,load=0,from,to,last=plan.center??plan.points[0],idle=0,best=missing(soil,plan);
 const state={advance,done:false,stopped:!!saved?.stopped,note:'',workers:[],passes:saved?.passes??0,
  get moved(){return Math.max(0,plan.kg-missing(soil,plan))}};
 function take(){
  let kg=0;
  // No more than the shape still needs, or the last load leaves a lump.
  const want=Math.min(limit,missing(soil,plan)*1.05+5);
  for(const p of plan.source.nodes.filter(p=>gap(p,from)<1.28).sort((a,b)=>soil.height(b.x,b.z)-soil.height(a.x,a.z))){
   kg+=soil.cutTo(p.x,p.z,Math.max(0,-p.low),want-kg);if(kg>=want-1e-7)break;
  }
  return load=kg;
 }
 function drop(x,z,kg){
  // Shake it out in thin layers close by, then further along the shape,
  // rather than leave one heap.
  for(const r of [1.1,1.7,2.6,20]){
   const near=plan.points.filter(p=>gap(p,{x,z})<r).sort((a,b)=>soil.height(a.x,a.z)-soil.height(b.x,b.z));
   for(let n=0;n<14&&kg>1e-6;n++)for(const p of near){
    kg-=soil.fillTo(p.x,p.z,Math.min(plan.level,soil.height(p.x,p.z)+.1),kg);if(kg<=1e-6)break;
   }
  }
  if(kg>1e-6)soil.dump(x,z,kg);else soil.settle();
 }
 const machine=state.machine=excavation(soil,take,drop);
 const end=note=>{state.done=true;state.note=note??''};
 function next(){
  if(state.stopped)return end();
  const left=missing(soil,plan);
  if(left<Math.max(25,plan.kg*.02))return end();
  if(left<best-1){best=left;idle=0}else if(++idle>25)return end('The sides keep slipping. This is as high as it goes.');
  let low=0;to=null;
  for(const p of plan.points){const d=plan.level-soil.height(p.x,p.z)-gap(p,last)*.01;if(d>low){low=d;to=p}}
  if(!to)return end();
  from=null;let most=0;
  for(const p of plan.source.nodes){
   const kg=spare(soil,p,p.low)*(1+Math.max(0,soil.height(p.x,p.z)))-gap(p,to)*.3;
   if(inRing(p)&&kg>most&&spare(soil,p,p.low)>.5){most=kg;from=p}
  }
  if(!from){
   if(!widen(plan.source))return end('Out of dirt here. Raise it again from another spot.');
   return next();
  }
  last=to;load=0;state.passes++;
  if(manual){time=0;state.workers=handCrew(soil,from,to,name==='Hands')}
  else{machine.scoop(from);machine.send(reachable(to))}
 }
 const reachable=p=>{const r=Math.hypot(p.x,p.z),k=Math.min(REACH_MAX,Math.max(REACH_MIN,r))/r;return {x:p.x*k,z:p.z*k}};
 function advance(dt){
  if(state.done)return;
  if(!manual){machine.advance(dt);if(machine.phase!=='idle')return}
  else{
   const was=time;time+=dt/(name==='Hands'?4:3);
   if(was<.26&&time>=.26)take();
   if(was<.68&&time>=.68&&load)drop(to.x,to.z,load);
   for(const w of state.workers)w.pose(Math.min(time,1),load>0);
   if(time<1)return;
  }
  next();
 }
 next();return state;
}

// The bulldozer does the bulk. If it can't reach a corner, the excavator
// finishes it. `rig` is the real machine at the worksite.
export function startPush(soil,plan,rig,saved=null){
 const idle=excavation(soil);let fill=null,count=0;
 let op=saved?.touching?null:createOperator(soil,plan,rig.yard,saved);
 const state={dozer:true,advance,done:false,stopped:!!saved?.stopped,note:'',get workers(){return []},
  get machine(){return fill?fill.machine:idle},get touching(){return !!fill},get passes(){return op?.passes??saved?.passes??0},
  // Changes only between passes, when it is safe to save.
  get turn(){return count},get moved(){return Math.max(0,Math.min(plan.kg,plan.kg-missing(soil,plan)))}};
 function touch(){
  if(!state.stopped&&missing(soil,plan)>plan.kg*.05){fill=startFill(soil,plan);state.dozer=false;return}
  state.done=true;
 }
 function advance(dt){
  if(state.done)return;
  if(fill){const n=fill.passes;fill.stopped=state.stopped;fill.advance(dt);if(fill.passes!==n||fill.done)count++;if(fill.done){state.done=true;state.note=fill.note}return}
  const n=op.passes;rig.work(op,dt,state.stopped);
  if(op.passes!==n)count++;
  if(op.done){rig.release();count++;touch()}
 }
 if(!op)touch();
 return state;
}
