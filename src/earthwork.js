import {BUCKET_KG,REACH_MIN,REACH_MAX,NATIVE_DENSITY,LOOSE_DENSITY} from './soil.js';
import {excavation} from './excavation.js';

export const depths=[1,2,3,5,7];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const radial=p=>Math.hypot(p.x,p.z);
const reachable=p=>radial(p)>=REACH_MIN&&radial(p)<=REACH_MAX;
const square=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const grid=(x,z)=>x+z*128;

// The brush sweeps a capsule between events, even at a low touch sample
// rate. The same nodes drive the preview, mass estimate and actual cut.
export function paint(cells,a,b,step,erase=false){
 const r=.78,dx=b.x-a.x,dz=b.z-a.z,len=dx*dx+dz*dz;
 const min=v=>Math.ceil(Math.max(-REACH_MAX,v-r)/step);
 const max=v=>Math.floor(Math.min(REACH_MAX,v+r)/step);
 let changed=false;
 for(let j=min(Math.min(a.z,b.z));j<=max(Math.max(a.z,b.z));j++)
  for(let i=min(Math.min(a.x,b.x));i<=max(Math.max(a.x,b.x));i++){
   const p={x:i*step,z:j*step},key=grid(i,j);
   if(!reachable(p)||cells.has(key)!==erase)continue;
   const t=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/len)):0;
   if((p.x-a.x-t*dx)**2+(p.z-a.z-t*dz)**2>r*r)continue;
   if(erase)cells.delete(key);else cells.set(key,p);
   changed=true;
  }
 return changed;
}

export function outline(cells,step){
 const lines=[];
 for(const [id,p] of cells)for(const [i,j] of [[0,1],[1,0],[0,-1],[-1,0]]){
  if(cells.has(id+grid(i,j)))continue;
  const x=p.x+i*step/2,z=p.z+j*step/2;
  lines.push([x+j*step/2,z-i*step/2,x-j*step/2,z+i*step/2]);
 }
 return lines;
}

// Keep the toe of the projected loose cone off the planned cut. Never
// silently move a player-dragged destination to a different side of the pit.
export function fits(soil,plan,p){
 if(!p||!reachable(p)||soil.height(p.x,p.z)>.1||soil.depth(p.x,p.z)>.1)return false;
 const d=(plan.radius+.42)**2;
 return plan.points.every(q=>square(q,p)>d);
}
function findBank(soil,plan){
 let best=Infinity,spot;
 for(let i=0;i<48;i++){
  const a=i*Math.PI/24;
  for(const r of [5.9,5.25,6.6,4.25,7.08,3.5]){
   const p={x:Math.sin(a)*r,z:Math.cos(a)*r};
   // Favour a full visible footprint clear of the parked boom.
   const score=distance(p,plan.center)+Math.abs(5.8-r)*1.3+
    Math.max(0,Math.abs(p.x)+plan.radius-8.3)*2+(p.x< -2&&Math.abs(p.z)<2?1.6:0)+
    Math.max(0,plan.radius+2.5-r)*3+Math.max(0,plan.radius+r-9.7)*3;
   if(score>=best||!fits(soil,plan,p))continue;
   best=score;spot=p;
  }
 }
 return spot;
}

// Provisional work rates for this short-haul site. Include setup and
// carrying time so a tiny scrape can be faster with a shovel.
export function assignment(kg,haul,tools){
 const options=[{name:'Hands',workers:2,minutes:kg*(.09+haul*.003)}];
 if(tools!=='hands')options.push({name:'Shovels',workers:2,minutes:1+kg*(.011+haul*.0007)});
 if(tools==='all')options.push({name:'Excavator',workers:1,minutes:16+Math.ceil(kg/BUCKET_KG)*(.46+.013*haul)});
 return options.sort((a,b)=>a.minutes-b.minutes)[0];
}

export function planDig(soil,cells,ft,bank=null,tools='all'){
 const depth=ft*.3048,points=[];
 let kg=0,x=0,z=0;
 for(const p of cells.values()){
  const amount=soil.quoteCut(p.x,p.z,depth);
  if(amount<1e-7)continue;
  points.push(p);kg+=amount;x+=p.x*amount;z+=p.z*amount;
 }
 if(!kg)return {error:cells.size?'Already at this depth':'Draw between the rings',points,kg};
 const center={x:x/kg,z:z/kg},radius=Math.cbrt(3*kg/(LOOSE_DENSITY*Math.PI*.7));
 const plan={kg,depth,points,center,radius};
 if(radius>4.65)return {...plan,error:'Too much soil for one pile. Try a smaller cut.'};
 const to=bank??findBank(soil,plan);
 if(!to)return {...plan,error:'No room for a pile. Erase part of the cut.'};
 if(!fits(soil,plan,to))return {...plan,to,error:'Move the pile away from the cut.'};
 const haul=points.reduce((s,p)=>s+distance(p,to),0)/points.length;
 return {...plan,to,crew:assignment(kg,haul,tools)};
}

// A crew finishes nearby nodes together. Never teleport a scoop from a
// disconnected mark or remove soil outside the painted columns.
export function startDig(soil,plan){
 if(!plan.crew||plan.error)throw Error('Dig requires a valid plan');
 const manual=plan.crew.name!=='Excavator';
 const remaining=new Set(plan.points);
 // A hand crew carries one load between two workers, never a bucketful.
 const limit=manual?(plan.crew.name==='Hands'?23:48):BUCKET_KG;
 let passes=0;
 let moved=0,from,to,handTime=0,load=0,last=plan.points[0];
 const state={advance,done:false,stopped:false,note:'',workers:[],get moved(){return moved}};
 function take(){
  let mass=0,volume=0;
  for(const p of remaining){
   if(square(p,from)>1.28**2)continue;
   const loose=soil.looseHeight(p.x,p.z)*soil.step**2*LOOSE_DENSITY;
   const room=(1-volume)*LOOSE_DENSITY;
   const capacity=loose>=room?room:loose+(room-loose)*NATIVE_DENSITY/LOOSE_DENSITY;
   const amount=soil.cutTo(p.x,p.z,plan.depth,Math.min(capacity,limit-mass));
   mass+=amount;volume+=Math.min(amount,loose)/LOOSE_DENSITY+Math.max(0,amount-loose)/NATIVE_DENSITY;
   if(soil.quoteCut(p.x,p.z,plan.depth)<1e-7)remaining.delete(p);
   if(volume>=1-1e-8||mass>=limit-1e-7)break;
  }
  load=mass;
  return mass;
 }
 const machine=state.machine=excavation(soil,take);
 function next(){
  if(state.stopped){state.done=true;return}
  // The previous drop can settle old fill back into a finished column.
  // Recheck grade and trim it, but never loop on a collapsing slope.
  if(!remaining.size){
   for(const p of plan.points)if(soil.quoteCut(p.x,p.z,plan.depth)>.05)remaining.add(p);
   if(!remaining.size){state.done=true;return}
   if(++passes>3){state.note='Loose soil slid back into the cut';state.done=true;return}
  }
  let best=Infinity;
  for(const p of remaining){
   const d=square(p,last);
   if(d<best){best=d;from=p}
  }
  last=from;to=plan.to;
  // A tall bank needs a new landing point on its shoulder.
  if(soil.height(to.x,to.z)>2.5){
   let choice,low=Infinity;
   for(let i=0;i<24;i++){
    const a=i*Math.PI/12,p={x:to.x+1.35*Math.sin(a),z:to.z+1.35*Math.cos(a)};
    const h=soil.height(p.x,p.z);
    if(reachable(p)&&h<low&&h<2.5&&plan.points.every(q=>square(q,p)>4)){
     choice=p;low=h;
    }
   }
   if(!choice){state.note='Pile full. Mark the remaining cut with a new pile.';state.done=true;return}
   to=choice;
  }
  load=0;
  if(!manual){
   machine.scoop(from);machine.send(to);
  }else{
   handTime=0;
   state.workers=handCrew(soil,from,to,plan.crew.name==='Hands');
  }
 }
 function advance(dt){
  if(state.done)return;
  if(!manual){
   machine.advance(dt);
   if(machine.phase!=='idle')return;
  }else{
   // A compact animation represents a crew pass. Each pass moves the
   // collected soil only once, at the end of the carry.
   const before=handTime;
   handTime+=dt/(plan.crew.name==='Hands'?4:3);
   if(before<.26&&handTime>=.26)take();
   if(before<.68&&handTime>=.68&&load)soil.dump(to.x,to.z,load);
   for(const worker of state.workers)worker.pose(Math.min(handTime,1),load>0);
   if(handTime<1)return;
  }
  if(load<=0){state.done=true;state.note='No more soil in reach.';return}
  moved+=load;
  next();
 }
 next();
 return state;
}

// Two workers travel on opposite sides of the path. Bend their routes
// around the stationary tracks and sample the actual worked surface.
function handCrew(soil,a,b,hands){
 const az=Math.atan2(a.x,a.z),delta=Math.atan2(b.x,b.z)-az;
 const turn=Math.atan2(Math.sin(delta),Math.cos(delta));
 return [-1,1].map(side=>{
  const person={type:'driver',scale:1,variant:0,pose};
  function pose(t,loaded){
   const walk=t<.26?0:t<.68?(t-.26)/.42:(1-t)/.32;
   const angle=az+turn*walk,r=radial(a)+(radial(b)-radial(a))*walk+side*(hands?.54:.83);
   const x=Math.sin(angle)*r,z=Math.cos(angle)*r;
   const yaw=t<.26?az+(side>0?Math.PI:0):angle+Math.sign(turn||1)*(t<.68?1:-1)*Math.PI/2;
   const step=Math.round(2+2*Math.sin(31*walk));
   const variant=t<.26?(hands?20:10)+Math.round(4*t/.26):
    loaded&&t<.68?30+step:step*2-4;
   Object.assign(person,{x,z,yaw,lift:soil.height(x,z),variant});
  }
  pose(0,false);return person;
 });
}
