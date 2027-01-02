import {assignment} from './earthwork.js';
import {SHOVEL} from './diggers.js';

// How many people a dirt job can use, and how long it takes that many. The
// town's list decides how many come. Nothing here fixes the number.
const MOST=8,SWITCH=8,LOADERS=.0055;
// Two people don't halve the time. They wait for each other at the pile.
// Measured by running jobs with one to eight people.
const speed=n=>n<2?.52*n:(n/2)**.58,crowd=(from,to)=>speed(from)/speed(to);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// What it takes people with shovels, in place of the machine.
function byShovel(plan){
 if(!plan.to||!plan.center||plan.haul||plan.ramp||plan.finish)return null;
 const kg=plan.raise?Math.max(plan.total??0,plan.kg-(plan.total??0)):plan.kg,haul=Math.max(3,gap(plan.to,plan.center));
 return assignment(kg,haul,'shovels').minutes+(plan.steep?kg*SHOVEL.firm:0);
}
// Minutes a load for somebody on their own to climb out of the excavator, drive
// the truck themselves and climb back in.
const CHANGE=6;
// Adds to plan.crew: fewest, most, minutesFor(n), pick(n), skills and tools.
// They are worked out from the plan, so they are never saved.
export function staffing(plan){
 const now=plan.crew;if(!now||now.minutesFor)return plan;
 const first=plan.single?.crew??now;
 const {name}=first,manual=name==='Shovels'||name==='Hands',{haul}=plan;
 const fewest=!haul?1:haul.mode==='in'?3:haul.solo?1:2,room=Math.max(1,Math.min(MOST,Math.round((plan.points.length+(plan.cuts?.length??0))*.0625/.8)));
 const shovel=manual?null:byShovel(plan);
 const pick=n=>{
  if(!(n>=fewest))return null;
  if(manual){const k=Math.min(n,room);return {name,workers:k,minutes:first.minutes*crowd(first.workers,k)}}
  if(haul){
   const k=Math.min(n,haul.mode==='in'?6:2);
   return {name,workers:k,minutes:first.minutes+(haul.mode==='in'?plan.kg*LOADERS*(4/(k-2)-1):k<2?haul.trips*CHANGE:0)};
  }
  // A second person can sit ready in the excavator for the trim.
  const machine={...first,workers:first.touch?Math.min(2,n):1,minutes:first.minutes-(first.touch&&n>1?SWITCH:0)};
  // Some shapes only a machine can make: then there are no shovels to compare.
  const k=Math.min(n,room),hands=shovel?shovel*crowd(2,k):Infinity;
  // Or both machines go at once. See teamwork.js.
  const both=plan.pair?.crew;
  if(both&&n>1&&both.minutes<machine.minutes)return {...both,workers:2,pair:true};
  // Enough people with shovels can be done before a machine has warmed up.
  return hands<machine.minutes*.95?{name:'Shovels',workers:k,minutes:hands}:machine;
 };
 // Looked up each time: how two would do it may still be being worked out.
 const top=()=>{let most=fewest;for(let n=fewest+1;n<=MOST;n++)if(pick(n).minutes<pick(most).minutes*.98)most=n;return most};
 const skills=manual?['digging']:['machines','digging'],tools=plan.single?['bulldozer','excavator']:manual?[name.toLowerCase()]:[...name==='Bulldozer'?['bulldozer']:['excavator'],...first.touch?['excavator']:[],...haul?['dump truck']:[]];
 const hide=value=>({value,enumerable:false});
 Object.defineProperties(now,{fewest:hide(fewest),most:{get:top,enumerable:false,configurable:true},pick:hide(pick),minutesFor:hide(n=>pick(n)?.minutes??Infinity),skills:hide(skills),tools:hide(tools)});
 return plan;
}
