import {createSoil,BUCKET_KG,LOOSE_DENSITY,NATIVE_DENSITY,REACH_MIN,REACH_MAX} from './soil.js';
import {assignment,beside,clearBearing,handCrew} from './earthwork.js';
import {excavation} from './excavation.js';
import {landingPoint,planBank} from './bank.js';
import {createTampers,sweep} from './tampers.js';
import {finishPlan} from './ramp.js';
import {bowls,firm,missing,spare,widen} from './dozer-plan.js';
import {createOperator} from './operator.js';
import {TRACK_YAW} from './digger.js';
import {createGlide} from './glide.js';
import {createBlade} from './blade.js';
import {armAt,clash,vehicle} from './solids.js';

// Raising ground. The player draws where and how high. The crew finds the
// dirt, or takes it from where the player says, and the soil is only moved,
// never made.
export const levels=[0,1,2,3,5];
const batter=3; // packed earth stands this steep, about 72 degrees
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
const keepOf=plan=>plan.steep?.9:Math.max(0,plan.level)/lean+.5;
// Rebuilds the parts of a plan that are worked out rather than stored.
// The way on and off a slope stays whole. Nobody digs a pit at its foot.
const inLane=({x,z,yaw},p)=>{const s=(p.x-x)*Math.sin(yaw)+(p.z-z)*Math.cos(yaw),l=(p.x-x)*Math.cos(yaw)-(p.z-z)*Math.sin(yaw);return s>-.3&&s<6.5&&Math.abs(l)<2.1};
export function prepare(plan,busy=()=>false){
 const keep=keepOf(plan),{source}=plan;
 source.ok=p=>{
  const r=Math.hypot(p.x,p.z);
  return r>=REACH_MIN-.2&&r<=8.1&&!busy(p)&&plan.points.every(q=>gap(p,q)>keep)&&!plan.cuts?.some(q=>gap(p,q)<.6)&&!plan.clear?.some(q=>inLane(q,p));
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

// A steep wall: every drawn spot to full height, and a narrow foot round it.
function steepShape(soil,cells,level){
 const out=new Map([...cells.values()].map(({x,z,top=level})=>[x+','+z,{x,z,top}])),n=Math.ceil(level/batter/.25),drawn=new Set(out.keys());
 for(const {x,z,top:high=level} of cells.values())for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
  const p={x:x+i*.25,z:z+j*.25,top:high-batter*Math.hypot(i,j)*.25},k=p.x+','+p.z,r=Math.hypot(p.x,p.z);
  // What the player drew next to it stays as drawn.
  if(drawn.has(k))continue;
  if(p.top>.05&&r>2.9&&r<8&&!(out.get(k)?.top>=p.top))out.set(k,p);
 }
 return [...out.values()].filter(p=>p.top-firm(soil,p)>.005);
}

export function planRaise(soil,cells,ft,from=null,tools='all',busy=()=>false,steep=false,truck=null,cuts=null,clear=null){
 const level=ft*.3048,points=steep&&ft?steepShape(soil,cells,level):[...cells.values()].filter(p=>level-soil.height(p.x,p.z)>.005).map(({x,z})=>({x,z}));
 const plan={raise:true,ft,level,depth:0,points,kg:0,radius:0,...steep&&ft&&{steep:true},...clear?.length&&{clear}};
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
 else if(from&&!inRing(from))plan.error='Keep the dirt source between the rings';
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
 // The truck brings it from the spoil heap instead.
 if(plan.error&&truck&&tools==='all'&&(far||!from||inRing(from))){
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
   if(plan.steep)Object.assign(plan.options[0],{workers:8,minutes:plan.options[0].minutes+total*.0058});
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
 // Two more people pack every layer. Without tools they stamp it down.
 if(plan.steep)plan.options[0]={...plan.options[0],workers:plan.options[0].workers+2,minutes:plan.options[0].minutes+total*(tools==='hands'?.012:.0058)};
 plan.crew=plan.options[0];
 plan.checking=tools==='all'&&!plan.deep&&!plan.steep&&!plan.cuts;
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
 if(!plan.push&&!plan.finish)return tryOut(soil,plan,start,yard);
 // First choice: push up a pile that lies ready. Otherwise the crew builds it
 // and the bulldozer only grades the slope and drives up it.
 let push=plan.push,run=null,last=null;
 return {advance(seconds){
  if(push){
   run??=tryOut(soil,push,start,yard);if(!run.advance(seconds))return false;
   run=null;
   if(!push.error&&push.crew.minutes<plan.crew.minutes){for(const k of ['steep','finish','deep'])delete plan[k];Object.assign(plan,push);return true}
   push=null;return false;
  }
  last??=finishPlan(plan.finish);run??=tryOut(finished(soil,plan),last,start,yard);
  if(!run.advance(seconds))return false;
  plan.checking=false;
  if(last.error)delete plan.finish;
  else plan.crew={...plan.crew,workers:plan.crew.workers+1,minutes:plan.crew.minutes+last.crew.minutes};
  return true;
 }};
}
// The ground as it will be when the digging and packing are done.
export function finished(soil,plan){
 const cut=Float64Array.from(soil.layers.cut),fill=Float64Array.from(soil.layers.fill),n=p=>Math.round(p.x/soil.step)+(soil.size-1)/2+(Math.round(p.z/soil.step)+(soil.size-1)/2)*soil.size;
 for(const p of [...plan.points,...plan.cuts??[]])if(p.top!==undefined){cut[n(p)]=-p.top;fill[n(p)]=0}
 return createSoil({cut,fill});
}
function tryOut(soil,plan,start,yard){
 const copy=createSoil(soil.layers),trial=prepare({...plan,source:{grown:0,pits:plan.source.pits.map(p=>({...p}))}},plan.busy);
 const still=[...armAt({yaw:stowFor(plan),radius:3.3,height:1.28,curl:.31}),...yard.solids?.()??[]];
 // It can no more swing through the excavator here than on the real job.
 const into=p=>clash(vehicle('bulldozer',{...p,lift:0}),still)?.depth??0,free=(a,b)=>{const d=into(b);return d<=.02||d<=into(a)+1e-9};
 const blade=createBlade(copy),machine=createGlide({start,height:copy.height,loose:copy.looseHeight,blade,free});
 const op=createOperator(copy,trial,yardFor(plan,yard));let time=0;
 return {advance(seconds){
  for(let t=0;t<seconds&&!op.done;t+=1/30){op.drive({machine,blade});machine.advance(1/30);time+=1/30;if(time>1500)break}
  if(!op.done&&time<=1500)return false;
  const left=missing(copy,trial)/plan.kg;
  if(plan.ramp){
   plan.checking=false;plan.left=left;
   if(!op.climbed){plan.error='The bulldozer can’t finish that slope. Try another spot.';return true}
   plan.crew={name:'Bulldozer',workers:1,minutes:6+time/60*1.5};plan.options=[plan.crew];return true;
  }
plan.spill=spilled(soil,copy,plan)/plan.total;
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

// While the bulldozer works, the arm lies along the tracks on the far side.
export function stowFor(plan){
 const all=[...plan.points,...plan.source.pits],side=all.reduce((s,p)=>s+p.x*Math.sin(TRACK_YAW)+p.z*Math.cos(TRACK_YAW),0);
 return TRACK_YAW+(side>0?Math.PI:0);
}
const yardFor=(plan,yard)=>{const yaw=stowFor(plan);return {...yard,blocks:[...yard.blocks,{x:2.9*Math.sin(yaw),z:2.9*Math.cos(yaw),yaw,w:1.5,h:3,d:2.3},...(yard.solids?.()??[]).filter(s=>s.r).map(s=>({x:s.x,z:s.z,yaw:0,w:1.8*s.r,d:1.8*s.r,h:s.hi}))]}};

// Hands, shovels or the excavator: dig a load from the source, carry it over
// and shake it out where the shape is lowest.
export function startFill(soil,plan,saved=null,truck=null,space=null){
 const name=plan.crew.name==='Bulldozer'?'Excavator':plan.crew.name,manual=name!=='Excavator';
 const limit=manual?(name==='Hands'?23:48):BUCKET_KG;
 let time=0,load=0,from,to,last=plan.center??plan.points[0],idle=0,best=Infinity;
 let packers=null;
 const pack=()=>{if(plan.steep)packers=createTampers(soil,plan,name==='Hands',space,!manual,!!saved)};
 const state={advance,done:false,stopped:!!saved?.stopped,note:'',workers:[],get helpers(){return packers?.people??[]},get packers(){return packers},passes:saved?.passes??0,
  get moved(){return plan.cuts?got:Math.max(0,plan.kg-missing(soil,plan))}};
 // High ground to take down: it fills the low spots, then goes on the pile.
 const cuts=(plan.cuts??[]).map(p=>({x:p.x,z:p.z,low:p.top,cut:true})),high=()=>cuts.reduce((kg,p)=>kg+spare(soil,p,p.low),0);
 // Counted between loads, so nothing is saved with dirt in the air.
 let spoiling=false,got=Math.max(0,plan.kg-missing(soil,plan)-high());
 const sources=()=>[...cuts,...plan.source.nodes];
 function take(){
  let kg=0;
  // No more than the shape still needs, or the last load leaves a lump.
  const want=spoiling?limit:Math.min(limit,plan.steep?missing(soil,plan):missing(soil,plan)*1.05+5);
  for(const p of sources().filter(p=>gap(p,from)<1.28&&!p.cut===!from.cut).sort((a,b)=>soil.height(b.x,b.z)-soil.height(a.x,a.z))){
   kg+=soil.cutTo(p.x,p.z,-p.low,want-kg);if(kg>=want-1e-7)break;
  }
  return load=kg;
 }
 function drop(x,z,kg){
  if(spoiling){soil.dump(x,z,kg);return}
  if(plan.steep){
   packers.follow({x,z});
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
   if(kg>1e-6)soil.dump(x,z,kg);else soil.settle();
   for(const p of plan.points)soil.pack(p.x,p.z,p.top);
   return;
  }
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
 const machine=state.machine=excavation(soil,take,drop,null,space);
 if(space&&manual)machine.stow(clearBearing(plan,plan.source.pits));
 let started=!space||!manual;
 const end=note=>{packers?.leave();state.done=true;state.note=note??''};
 // Packing what landed last, and then getting out from under the next load.
 let fresh=null,clearing=false,stowed=false;
 // What the truck still has to bring.
 if(truck)truck.wanted=()=>missing(soil,plan)*1.05-holds(soil,plan.source)-truck.load;
 function next(){
  state.waiting=false;
  if(state.stopped)return end();
  const short=missing(soil,plan),extra=high(),left=short+extra,bit=Math.max(25,plan.steep?0:plan.kg*.02);
  got=Math.max(0,plan.kg-left);spoiling=short<bit&&!!plan.cuts;
  if(short<bit&&extra<25)return end();
  if(left<best-1){best=left;idle=0}else if(++idle>25)return end('The sides keep slipping. This is as high as it goes.');
  let low=0;to=null;
  if(spoiling){to=landingPoint(soil,{to:plan.to,points:[...plan.points,...plan.cuts]});if(!to||plan.even)return end()}
  else for(const p of plan.points){const d=(plan.steep?p.top-firm(soil,p):plan.level-soil.height(p.x,p.z))-gap(p,last)*.01;if(d>low){low=d;to=p}}
  if(!to)return end();
  from=null;let most=0;
  for(const p of sources()){
   if(spoiling&&!p.cut)continue;
   const kg=(p.cut?400:0)+spare(soil,p,p.low)*(1+Math.max(0,soil.height(p.x,p.z)))-gap(p,to)*.3;
   if(inRing(p)&&kg>most&&spare(soil,p,p.low)>.5){most=kg;from=p}
  }
  if(!from){
   if(truck&&(!truck.home||truck.wanted()>0&&truck.more())){if(space&&!state.waited)machine.stow(beside(plan.haul.spot));state.waited=state.waiting=true;idle=0;return}
   if(!widen(plan.source))return end('Out of dirt here. Raise it again from another spot.');
   return next();
  }
  last=to;load=0;state.passes++;state.waited=false;
  if(manual){time=0;state.workers=handCrew(soil,from,to,name==='Hands',space);packers?.follow(to,state.workers.path.map(p=>({...p,r:.95})))}
  else{const at=reachable(to);
   // With people about, the bucket waits over the pit until they are clear.
   machine.scoop(from);if(packers)clearing=at;else machine.send(at)}
 }
 const reachable=p=>{const r=Math.hypot(p.x,p.z),k=Math.min(REACH_MAX,Math.max(REACH_MIN,r))/r;return {x:p.x*k,z:p.z*k}};
 function advance(dt){
  if(state.done)return;
  if(!packers?.leaving)packers?.advance(dt);if(machine.held>1.5)packers?.aside(machine.arm,machine.held>5);else if(state.held>1)packers?.follow(last,undefined,state.held>4);
  if(!started){machine.advance(dt);if(machine.phase!=='idle')return;started=true;pack();return next()}
  if(state.waiting){machine.advance(dt);return machine.phase==='idle'&&next()}
  if(!manual){
   machine.advance(dt);
   if(clearing){
    const {arm}=machine,now={x:arm.radius*Math.sin(arm.yaw),z:arm.radius*Math.cos(arm.yaw)};
    // While the bucket fills they pack the last load. Then they stand back.
    if(fresh&&packers.pack(fresh,sweep(now,from),dt))fresh=null;
    if(!fresh&&packers.standClear([...sweep(now,clearing),...sweep(from,clearing)],dt)&&machine.phase==='hold'){fresh=clearing;machine.send(clearing);clearing=false}
    return;
   }
   if(machine.phase!=='idle')return;
   // Nothing more to bring: pack the last of it before they go.
   if(fresh&&(state.stopped||missing(soil,plan)<25)){
    if(!stowed){stowed=true;machine.stow(stowFor(plan));return}
    if(!packers.pack(fresh,[],dt))return;fresh=null;
   }
  }
  else{
   const was=time,then=was+dt/(name==='Hands'?4:3);
   if(space&&!space.crew(state.workers,was,Math.min(then,1),load>0)){state.held=(state.held??0)+dt;return}
   state.held=0;time=then;
   if(was<.26&&time>=.26)take();
   if(was<.68&&time>=.68&&load)drop(to.x,to.z,load);
   for(const w of state.workers)w.pose(Math.min(time,1),load>0);
   if(time<1)return;
  }
  next();
 }
 if(started){pack();next()}return state;
}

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

// The bulldozer does the bulk. If it can't reach a corner, the excavator
// finishes it. `rig` is the real machine at the worksite.
export function startPush(soil,plan,rig,saved=null,space=null){
 const idle=excavation(soil,null,null,null,space);let fill=null,count=0;
 if(space)idle.stow(stowFor(plan));
 let op=saved?.touching?null:createOperator(soil,plan,yardFor(plan,rig.yard),saved);
 const state={dozer:true,advance,done:false,stopped:!!saved?.stopped,note:'',get workers(){return []},
  get machine(){return fill?fill.machine:idle},get touching(){return !!fill},get testing(){return !!op&&['line up','climb','top','down'].includes(op.phase)},get passes(){return op?.passes??saved?.passes??0},
  // Changes only between passes, when it is safe to save.
  get turn(){return count},get moved(){return Math.max(0,Math.min(plan.kg,plan.kg-missing(soil,plan)))}};
 function touch(){
  if(plan.ramp){state.done=true;state.note=op.note;return}
  if(!state.stopped&&missing(soil,plan)>plan.kg*.05){fill=startFill(soil,plan,null,null,space);state.dozer=false;return}
  state.done=true;
 }
 function advance(dt){
  if(state.done)return;
  if(fill){const n=fill.passes;fill.stopped=state.stopped;fill.advance(dt);if(fill.passes!==n||fill.done)count++;if(fill.done){state.done=true;state.note=fill.note}return}
  // The arm folds away before the bulldozer comes near it.
  if(idle.phase!=='idle')return idle.advance(dt);
  const n=op.passes;rig.work(op,dt,state.stopped);
  if(op.passes!==n)count++;
  if(op.done){rig.release();count++;touch()}
 }
 if(!op)touch();
 return state;
}
