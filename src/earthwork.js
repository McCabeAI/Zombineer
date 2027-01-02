import {lay,BUCKET_KG,REACH_MIN,REACH_MAX,NATIVE_DENSITY,LOOSE_DENSITY} from './soil.js';
import {planBank,landingPoint} from './bank.js';
import {excavation} from './excavation.js';
import {createDiggers,SHOVEL,BARE} from './diggers.js';

const TRUCK_LOAD=11000;
export const depths=[1,2,3,5,7];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const radial=p=>Math.hypot(p.x,p.z);
const square=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
// One number for a node. Drawings may run on far past a single worksite.
export const ROW=4096,grid=(x,z)=>x+z*ROW;

// The brush sweeps a capsule between events, even at a low touch sample
// rate. The same nodes drive the preview, mass estimate and actual cut.
export function paint(cells,a,b,step,erase=false,top,now=()=>0,inner=REACH_MIN,outer=REACH_MAX,no=null){
 const r=.78,dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz;
 const min=v=>Math.ceil(Math.max(-outer,v-r)/step);
 const max=v=>Math.floor(Math.min(outer,v+r)/step);
 let changed=false;
 for(let j=min(Math.min(a.z,b.z));j<=max(Math.max(a.z,b.z));j++)
  for(let i=min(Math.min(a.x,b.x));i<=max(Math.max(a.x,b.x));i++){
   const p={x:i*step,z:j*step},key=grid(i,j);
   if(radial(p)<inner||radial(p)>outer||top===undefined&&cells.has(key)!==erase)continue;
   const t=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/len)):0;
   if((p.x-a.x-t*dx)**2+(p.z-a.z-t*dz)**2>r*r)continue;
   if(!erase&&no?.(p.x,p.z))continue;
   if(top!==undefined){
    // Raise never lowers anything, and Lower never raises it.
    const h=cells.get(key)?.top??now(p);
    if(top>=0?h>top-.005:h<top+.005)continue;
    cells.set(key,{...p,top});changed=true;continue;
   }
   if(erase)cells.delete(key);else cells.set(key,p);
   changed=true;
  }
 return changed;
}

// Marks for a job that was drawn earlier.
export const cellsFor=(points,step)=>new Map(points.map(p=>[grid(Math.round(p.x/step),Math.round(p.z/step)),p]));

export function outline(cells,step){
 const lines=[];
 for(const [id,p] of cells)for(const [i,j] of [[0,1],[1,0],[0,-1],[-1,0]]){
  if(cells.has(id+grid(i,j)))continue;
  const x=p.x+i*step/2,z=p.z+j*step/2;
  lines.push([x+j*step/2,z-i*step/2,x-j*step/2,z+i*step/2]);
 }
 return lines;
}

// Provisional work rates for this short-haul site. Include setup and
// carrying time so a tiny scrape can be faster with a shovel.
export function assignment(kg,haul,tools){
 const options=[{name:'Hands',workers:2,minutes:kg*(.09+haul*.003)}];
 if(tools!=='hands')options.push({name:'Shovels',workers:2,minutes:1+kg*(.011+haul*.0007)});
 if(tools==='all'||tools==='digger')options.push({name:'Excavator',workers:1,minutes:16+Math.ceil(kg/BUCKET_KG)*(.46+.013*haul)});
 return options.sort((a,b)=>a.minutes-b.minutes)[0];
}

export function planDig(soil,cells,ft,bank=null,tools='all',truck=null){
 const depth=ft*.3048,points=[];
 let kg=0,x=0,z=0;
 for(const p of cells.values()){
  const amount=soil.quoteCut(p.x,p.z,p.grade??depth);
  // Ignore under 10 grams, the rounding left in saved ground.
  if(amount<.01)continue;
  points.push(p);kg+=amount;x+=p.x*amount;z+=p.z*amount;
 }
 if(!kg)return {error:cells.size?'Already at this depth':'Draw between the rings',points,kg};
 const center={x:x/kg,z:z/kg};
 const plan={kg,depth,points,center,graded:points.some(p=>p.grade!==undefined)};
 const drives=tools==='all'||tools==='digger',away=bank&&Math.hypot(bank.x,bank.z)>8.2&&drives;
 if(!away)planBank(soil,plan,bank);
 // No room for the pile, or the player wants it gone: the truck takes it.
 if(truck&&drives&&(away||plan.error&&!bank)){
  const haul=truck(plan,'out');
  if(haul){
   const trips=haul.trips=Math.ceil(kg/TRUCK_LOAD);
   const base=assignment(kg,4,'all');
   return {...plan,error:undefined,stackedKg:0,to:haul.spot,radius:1.5,haul,crew:{name:'Excavator',workers:2,minutes:base.name==='Excavator'?base.minutes+trips*haul.minutes:16+Math.ceil(kg/BUCKET_KG)*.5+trips*haul.minutes}};
  }
  if(away)plan.error='No way in for the truck. Choose a closer spot.';
 }
 if(plan.error)return plan;
 const {to}=plan;
 const haul=points.reduce((s,p)=>s+distance(p,to),0)/points.length;
 return {...plan,to,crew:assignment(kg,haul,tools)};
}

// Seconds without anyone finding a load before the crew calls it done.
export const QUIET=75;
// A crew finishes nearby nodes together. Never teleport a scoop from a
// disconnected mark or remove soil outside the painted columns.
export function startDig(soil,plan,saved=null,truck=null,space=null,about=null){
 if(!plan.crew||plan.error)throw Error('Dig requires a valid plan');
 const manual=plan.crew.name!=='Excavator';
 // A resumed job skips finished columns. Its last check catches any slides.
 const remaining=new Set(saved?plan.points.filter(p=>soil.quoteCut(p.x,p.z,p.grade??plan.depth)>.05):plan.points);
 const bare=plan.crew.name==='Hands',limit=manual?(bare?BARE:SHOVEL).load:BUCKET_KG,reach=manual?.7:1.28;
 let passes=saved?.passes??0,quiet=0;
 let moved=saved?.moved??0,from,to,load=0,last=plan.points[0];
 const state={advance,done:false,stopped:!!saved?.stopped,note:'',workers:[],get packers(){return diggers},get moved(){return moved},get passes(){return passes}};
 let diggers=null;
 function take(most=limit){
  let mass=0,volume=0;
  for(const p of remaining){
   if(square(p,from)>reach**2)continue;
   const loose=soil.looseHeight(p.x,p.z)*soil.step**2*LOOSE_DENSITY;
   const room=(1-volume)*LOOSE_DENSITY;
   const capacity=loose>=room?room:loose+(room-loose)*NATIVE_DENSITY/LOOSE_DENSITY;
   const amount=soil.cutTo(p.x,p.z,p.grade??plan.depth,Math.min(capacity,most-mass));
   mass+=amount;volume+=Math.min(amount,loose)/LOOSE_DENSITY+Math.max(0,amount-loose)/NATIVE_DENSITY;
   if(soil.quoteCut(p.x,p.z,p.grade??plan.depth)<1e-7)remaining.delete(p);
   if(volume>=1-1e-8||mass>=most-1e-7)break;
  }
  load=mass;
  return mass;
 }
 const machine=state.machine=truck?excavation(soil,take,(x,z,kg)=>truck.add(kg),p=>p===plan.haul.spot?1.45:undefined,space):excavation(soil,take,null,null,space);
 const folds=space&&manual&&soil.inner>0;if(folds)machine.stow(clearBearing(plan));
 let started=!folds;
 let looked=0,best={left:Infinity,moved:0};
 // The last drop can settle old fill back into a finished column. Recheck
 // the depth and trim it, but never loop on a collapsing slope.
 function recheck(){
  const busy=diggers?.load>0;
  // All of it has been moved once, and digging on gets them no further.
  if(moved>=plan.kg&&!busy&&moved>=looked){
   looked=moved+300;
   const left=plan.points.reduce((n,p)=>n+soil.quoteCut(p.x,p.z,p.grade??plan.depth),0);
   if(left<best.left*.98)best={left,moved};
   else if(moved-best.moved>Math.max(1500,plan.kg*.06)){state.note='Loose soil slid back into the cut';state.done=true;return false}
  }
  if(remaining.size&&moved<=plan.kg*1.8+400)return true;
  // It runs back in as fast as it comes out. Somebody has to call it.
  if(moved>plan.kg*1.8+400){state.note='Loose soil slid back into the cut';state.done=true;return false}
  for(const p of plan.points)if(soil.quoteCut(p.x,p.z,p.grade??plan.depth)>.05)remaining.add(p);
  if(busy)return remaining.size>0;
  if(!remaining.size){state.done=true;return false}
  if(++passes>3){state.note='Loose soil slid back into the cut';state.done=true;return false}
  return true;
 }
 // People with shovels spread out over the marks, each to the nearest spot
 // nobody else is at.
 let spilt=0;
 if(manual)diggers=createDiggers(soil,{hands:bare,inner:soil.inner&&3.12,space,saved:saved?.people??about},{
  next(at,taken,stand){
   if(state.stopped||!recheck())return null;
   const drop=landingPoint(soil,plan);
   if(!drop){if(!diggers.load){state.note='Pile full. Choose a new spot.';state.done=true}return null}
   const near=[...remaining].filter(p=>!taken(p)).sort((a,b)=>square(a,at)-square(b,at));
   const tried=[];
   for(const p of near){
    if(tried.some(q=>square(p,q)<.49))continue;
    const at=stand(p);if(at)return {from:p,to:drop,at};
    if(tried.push(p)>24)break;
   }
   // Hemmed in by something that isn't going to move.
   if(tried.length&&diggers.held>90&&!diggers.load){state.note="Nobody can reach the last of it.";state.done=true}
   return null;
  },
  // `ok` asks for a spot somebody can get at, or nothing.
  place(at,ok){const to=landingPoint(soil,plan)??plan.to;return !ok||ok(to)?to:null},
  spill(){if(++spilt>5){state.stopped=true;state.note='Nobody can reach the last of it.'}},
  // Once it is called done nobody picks up any more.
  take(trip,most){if(state.done)return 0;from=trip.from;return take(most)},
  drop(trip,kg){if(!trip.spoil)spilt=0;lay(soil,trip.to.x,trip.to.z,kg)},
  done(kg){moved+=kg}});
 function next(){
  state.waiting=false;
  if(state.stopped){state.done=true;return}
  if(!recheck())return;
  let best=Infinity;
  for(const p of remaining){
   const d=square(p,last);
   if(d<best){best=d;from=p}
  }
  if(truck){
   to=plan.haul.spot;
   // A full truck goes, and the excavator waits for it to come back.
   if(!truck.room(BUCKET_KG)){
    // Fold the arm out of the truck's way first.
    if(space&&!state.waited){state.waited=true;machine.stow(plan.haul.fold??beside(plan.haul.spot))}
    if(machine.phase==='idle')truck.leave();
    state.waiting=true;return;
   }
   state.waited=false;
  }else to=landingPoint(soil,plan);
  last=from;
  if(!to){state.note='Pile full. Choose a new spot.';state.done=true;return}
  load=0;machine.scoop(from);machine.send(to);
 }
 function advance(dt){
  if(state.done)return;
  if(!started){machine.advance(dt);if(machine.phase!=='idle')return;started=true}
  if(manual){
   diggers.advance(dt);state.held=diggers.held;
   // Water or a fresh edge can leave the last of it where nobody can stand.
   quiet=soil.inner||diggers.load||!diggers.count?0:quiet+dt;
   if(quiet>QUIET&&!state.stopped){state.note='The rest is out of reach';state.done=true}
   if(state.stopped&&!diggers.load)state.done=true;
   if(state.done)diggers.leave();
   return;
  }
  if(state.waiting){machine.advance(dt);return machine.phase==='idle'&&next()}
  machine.advance(dt);
  if(machine.phase!=='idle')return;
  if(load<=0){state.done=true;state.note='No more soil in reach.';return}
  moved+=load;
  next();
 }
 if(manual)diggers.staff(saved?.people?saved.people.filter(q=>!q.off).length:plan.crew.workers);else next();
 return state;
}
// A quarter turn from where the truck stops.
export const beside=p=>Math.atan2(p.x,p.z)+Math.PI/2;
// The widest gap between the places people will work, for a folded arm.
export function clearBearing(plan,pits=[]){
 const all=[...plan.points,plan.to,...pits].filter(Boolean).map(p=>Math.atan2(p.x,p.z)).sort((a,b)=>a-b);let best=0,yaw=0;
 all.forEach((a,i)=>{const d=i?a-all[i-1]:a+2*Math.PI-all.at(-1);if(d>best){best=d;yaw=a-d/2}});
 return yaw;
}
