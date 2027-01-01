import {BUCKET_KG,REACH_MIN,REACH_MAX,NATIVE_DENSITY,LOOSE_DENSITY} from './soil.js';
import {planBank,landingPoint} from './bank.js';
import {excavation} from './excavation.js';

const TRUCK_LOAD=11000;
export const depths=[1,2,3,5,7];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const radial=p=>Math.hypot(p.x,p.z);
const reachable=p=>radial(p)>=REACH_MIN&&radial(p)<=REACH_MAX;
const square=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const grid=(x,z)=>x+z*128;

// The brush sweeps a capsule between events, even at a low touch sample
// rate. The same nodes drive the preview, mass estimate and actual cut.
export function paint(cells,a,b,step,erase=false,top,now=()=>0){
 const r=.78,dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz;
 const min=v=>Math.ceil(Math.max(-REACH_MAX,v-r)/step);
 const max=v=>Math.floor(Math.min(REACH_MAX,v+r)/step);
 let changed=false;
 for(let j=min(Math.min(a.z,b.z));j<=max(Math.max(a.z,b.z));j++)
  for(let i=min(Math.min(a.x,b.x));i<=max(Math.max(a.x,b.x));i++){
   const p={x:i*step,z:j*step},key=grid(i,j);
   if(!reachable(p)||top===undefined&&cells.has(key)!==erase)continue;
   const t=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/len)):0;
   if((p.x-a.x-t*dx)**2+(p.z-a.z-t*dz)**2>r*r)continue;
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
 if(tools==='all')options.push({name:'Excavator',workers:1,minutes:16+Math.ceil(kg/BUCKET_KG)*(.46+.013*haul)});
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
 const away=bank&&Math.hypot(bank.x,bank.z)>8.2&&tools==='all';
 if(!away)planBank(soil,plan,bank);
 // No room for the pile, or the player wants it gone: the truck takes it.
 if(truck&&tools==='all'&&(away||plan.error&&!bank)){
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

// A crew finishes nearby nodes together. Never teleport a scoop from a
// disconnected mark or remove soil outside the painted columns.
export function startDig(soil,plan,saved=null,truck=null,space=null){
 if(!plan.crew||plan.error)throw Error('Dig requires a valid plan');
 const manual=plan.crew.name!=='Excavator';
 // A resumed job skips finished columns. Its last check catches any slides.
 const remaining=new Set(saved?plan.points.filter(p=>soil.quoteCut(p.x,p.z,p.grade??plan.depth)>.05):plan.points);
 // A hand crew carries one load between two workers, never a bucketful.
 const limit=manual?(plan.crew.name==='Hands'?23:48):BUCKET_KG;
 let passes=saved?.passes??0;
 let moved=saved?.moved??0,from,to,handTime=0,load=0,last=plan.points[0];
 const state={advance,done:false,stopped:!!saved?.stopped,note:'',workers:[],get moved(){return moved},get passes(){return passes}};
 function take(){
  let mass=0,volume=0;
  for(const p of remaining){
   if(square(p,from)>1.28**2)continue;
   const loose=soil.looseHeight(p.x,p.z)*soil.step**2*LOOSE_DENSITY;
   const room=(1-volume)*LOOSE_DENSITY;
   const capacity=loose>=room?room:loose+(room-loose)*NATIVE_DENSITY/LOOSE_DENSITY;
   const amount=soil.cutTo(p.x,p.z,p.grade??plan.depth,Math.min(capacity,limit-mass));
   mass+=amount;volume+=Math.min(amount,loose)/LOOSE_DENSITY+Math.max(0,amount-loose)/NATIVE_DENSITY;
   if(soil.quoteCut(p.x,p.z,p.grade??plan.depth)<1e-7)remaining.delete(p);
   if(volume>=1-1e-8||mass>=limit-1e-7)break;
  }
  load=mass;
  return mass;
 }
 const machine=state.machine=truck?excavation(soil,take,(x,z,kg)=>truck.add(kg),p=>p===plan.haul.spot?1.45:undefined,space):excavation(soil,take,null,null,space);
 if(space&&manual){machine.stow(clearBearing(plan));}
 let started=!space||!manual;
 function next(){
  state.waiting=false;
  if(state.stopped){state.done=true;return}
  // The previous drop can settle old fill back into a finished column.
  // Recheck grade and trim it, but never loop on a collapsing slope.
  if(!remaining.size){
   for(const p of plan.points)if(soil.quoteCut(p.x,p.z,p.grade??plan.depth)>.05)remaining.add(p);
   if(!remaining.size){state.done=true;return}
   if(++passes>3){state.note='Loose soil slid back into the cut';state.done=true;return}
  }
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
    if(space&&!state.waited){state.waited=true;machine.stow(beside(plan.haul.spot))}
    if(machine.phase==='idle')truck.leave();
    state.waiting=true;return;
   }
   state.waited=false;
  }else to=landingPoint(soil,plan);
  last=from;
  if(!to){state.note='Pile full. Choose a new spot.';state.done=true;return}
  load=0;
  if(!manual){
   machine.scoop(from);machine.send(to);
  }else{
   handTime=0;
   state.workers=handCrew(soil,from,to,plan.crew.name==='Hands',space);
  }
 }
 function advance(dt){
  if(state.done)return;
  if(!started){machine.advance(dt);if(machine.phase!=='idle')return;started=true;return next()}
  if(state.waiting){machine.advance(dt);return machine.phase==='idle'&&next()}
  if(!manual){
   machine.advance(dt);
   if(machine.phase!=='idle')return;
  }else{
   // A compact animation represents a crew pass. Each pass moves the
   // collected soil only once, at the end of the carry.
   const before=handTime,after=before+dt/(plan.crew.name==='Hands'?4:3);
   // People wait for whatever is in their way.
   if(space&&!space.crew(state.workers,before,Math.min(after,1),load>0)){state.held=(state.held??0)+dt;return}
   state.held=0;handTime=after;
   if(before<.26&&handTime>=.26)take();
   if(before<.68&&handTime>=.68&&load)soil.dump(to.x,to.z,load);
   for(const worker of state.workers)worker.pose(Math.min(handTime,1),load>0);
   if(handTime<1)return;
  }
  if(load<=0){state.done=true;state.note='No more soil in reach.';return}
  moved+=load;
  next();
 }
 if(started)next();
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

// Two workers travel on opposite sides of the path. Bend their routes
// around the stationary tracks and sample the actual worked surface.
export const INNER=3.12; // as close as a person walks to the excavator
export function handCrew(soil,a,b,hands,space=null){
 const az=Math.atan2(a.x,a.z),delta=Math.atan2(b.x,b.z)-az;
 let turn=Math.atan2(Math.sin(delta),Math.cos(delta));
 const room=hands?.54:.83;
 const radius=(walk,side)=>{const r=radial(a)+(radial(b)-radial(a))*walk,inner=Math.max(INNER,r-room);return side<0?inner:Math.max(r+room,inner+1)};
 const way=turn=>Array.from({length:25},(_,i)=>[-1,1].map(side=>{const w=i/24,r=radius(w,side),t=az+turn*w;return {x:Math.sin(t)*r,z:Math.cos(t)*r}})).flat();
 // Go the other way round when something stands in the short way.
 if(space&&way(turn).some(p=>!space.stands(p))){const other=turn-Math.sign(turn||1)*2*Math.PI;if(way(other).every(p=>space.stands(p)))turn=other}
 const crew=[-1,1].map(side=>{
  const person={type:'driver',scale:1,variant:0,pose};
  function pose(t,loaded){
   const walk=t<.26?0:t<.68?(t-.26)/.42:(1-t)/.32;
   const angle=az+turn*walk,r=radius(walk,side);
   const x=Math.sin(angle)*r,z=Math.cos(angle)*r;
   const yaw=t<.26?az+(side>0?Math.PI:0):angle+Math.sign(turn||1)*(t<.68?1:-1)*Math.PI/2;
   const step=Math.round(2+2*Math.sin(31*walk));
   const variant=t<.26?(hands?20:10)+Math.round(4*t/.26):
    loaded&&t<.68?30+step:step*2-4;
   Object.assign(person,{x,z,yaw,lift:soil.height(x,z),variant});
  }
  pose(0,false);return person;
 });
 crew.path=way(turn);return crew;
}
