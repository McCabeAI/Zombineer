import {REACH_MAX} from './soil.js';
import {planDig,ROW,grid as key} from './earthwork.js';
import {planRaise} from './raise.js';
import {WIDE,along,across,place,pushPlan,spread} from './ramp.js';

// The player's drawing. Raise, Lower and Smooth all write the height they want
// into one set of marks, so a single job can hold any mix of them. Nothing
// here knows what the player is making.
export const BAND=1.6; // half the width Smooth works over, about 5 ft
const round=v=>Math.round(v*1e4)/1e4;
const at=(soil,cells,x,z)=>cells.get(key(Math.round(x/soil.step),Math.round(z/soil.step)))?.top??soil.height(x,z);

// An even slope from the height where the finger went down to the height where
// it came up. High ground between them is taken down and low ground filled.
// It is even to the eye: on a hillside the lie of the land is worked out of it.
export function smooth(soil,cells,a,b,outer=REACH_MAX){
 const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz),s=soil.step;
 if(length<.75)return {error:'Drag farther to set the slope'};
 const t=Math.max(0,Math.min(1,-(a.x*dx+a.z*dz)/(length*length)));
 if(Math.hypot(a.x+dx*t,a.z+dz*t)<soil.inner)return {error:'Go round the excavator'};
 if(Math.max(Math.hypot(a.x,a.z),Math.hypot(b.x,b.z))>outer+.3)return {error:'Stay between the dashed rings'};
 const lie=(x,z)=>soil.lieAt?.(x,z)??0,from=at(soil,cells,a.x,a.z)+lie(a.x,a.z),to=at(soil,cells,b.x,b.z)+lie(b.x,b.z);let changed=false;
 const ux=dx/length,uz=dz/length,n=BAND+s,find=(u,v)=>[Math.ceil((Math.min(u,v)-n)/s),Math.floor((Math.max(u,v)+n)/s)];
 const [i0,i1]=find(a.x,b.x),[j0,j1]=find(a.z,b.z);
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
  const x=i*s,z=j*s,r=Math.hypot(x,z),u=(x-a.x)*ux+(z-a.z)*uz;
  if(r<soil.inner||r>outer||u<-1e-6||u>length+1e-6||Math.abs((x-a.x)*uz-(z-a.z)*ux)>BAND+1e-6||soil.shut?.(x,z))continue;
  const top=round(from+(to-from)*u/length-lie(x,z)),was=at(soil,cells,x,z);
  if(Math.abs(top-was)>.02)changed=true;
  if(Math.abs(top-soil.height(x,z))<.01)cells.delete(key(i,j));else cells.set(key(i,j),{x,z,top});
 }
 return changed?{a,b,from,to,changed}:{error:'Already even there'};
}

// Loose dirt leans. A drawn edge taller than this has to be packed to stand.
// Up to two feet the sides may slope off by themselves.
const LEAN=.62;
function stands(soil,cells){
 for(const [id,p] of cells){
  if(p.top<soil.height(p.x,p.z)+.005)continue;
  for(const d of [1,-1,ROW,-ROW]){
   const q=cells.get(id+d),x=p.x+(Math.abs(d)===1?d:0)*soil.step,z=p.z+(Math.abs(d)>1?Math.sign(d):0)*soil.step;
   if(p.top-(q?.top??soil.height(x,z))>LEAN)return true;
  }
 }
 return false;
}

// What it takes to turn the ground into the drawing.
export function planShape(soil,cells,{bank=null,tools='all',busy,truck=null,slopes=[],yard=null}={}){
 const fills=[],cuts=[];
 for(const [id,p] of cells){const h=soil.height(p.x,p.z);if(p.top>h+.005)fills.push([id,p]);else if(p.top<h-.005)cuts.push(p)}
 if(!fills.length&&!cuts.length)return {points:[],kg:0,error:cells.size?'The ground is already like that':'Draw between the rings'};
 const tops=new Set([...fills.map(f=>f[1].top),...cuts.map(p=>p.top)]),even=tops.size===1;
 if(!fills.length&&cuts.every(p=>p.top<=0)){
  const depth=-Math.min(...tops),marks=new Map(cuts.map(p=>[p.x+','+p.z,{x:p.x,z:p.z,...!even&&{grade:-p.top}}]));
  const plan=planDig(soil,marks,depth/.3048,bank,tools,truck);plan.sloped=!even;return plan;
 }
 const level=Math.max(0,...fills.map(f=>f[1].top)),flat=fills.every(f=>f[1].top===fills[0]?.[1].top);
 // Packed if the edges have to stand up, or the top is anything but flat.
 const steep=fills.length>0&&(!flat||cuts.length>0||stands(soil,cells));
 const plan=planRaise(soil,new Map(fills),level/.3048,bank,tools,busy,steep,truck,cuts.length?cuts.map(({x,z,top})=>({x,z,top})):null,ways(slopes));
 // Smoothed ground may run out in loose slopes at the sides.
 if(steep&&!flat)plan.easy=true;
 if(plan.error||tools!=='all')return plan;
 const r=slopes.map(s=>climb(soil,cells,s)).find(Boolean);
 if(!r)return plan;
 plan.finish=r;plan.checking=true;
 // A pile already lying in line behind the low end can simply be pushed up.
 if(!cuts.length&&!plan.haul&&yard&&fills.every(([,p])=>p.top<=spread(r,along(r,p),across(r,p))+.3&&Math.abs(across(r,p))<WIDE+.5))
  Object.defineProperty(plan,'push',{value:pushPlan(soil,r,yard),configurable:true});
 return plan;
}

// The ground straight on from both ends of every slope.
const ways=slopes=>slopes.flatMap(({a,b})=>{const yaw=Math.atan2(b.x-a.x,b.z-a.z);return [{x:b.x,z:b.z,yaw},{x:a.x,z:a.z,yaw:yaw+Math.PI}]});

// A slope the bulldozer can run up: wide enough, from flat ground to a level
// top. It grades the surface and proves it will carry a machine.
function climb(soil,cells,{a,b,from,to}){
 const [low,high,h]=to>from?[a,b,to]:[b,a,from],length=Math.hypot(b.x-a.x,b.z-a.z);
 if(Math.abs(Math.min(from,to))>.05||h<.25||h/length>.36||h/length<.1)return null;
 const r={x:low.x,z:low.z,yaw:Math.atan2(high.x-low.x,high.z-low.z),level:h,run:length};
 for(let s=.25;s<=length+.6;s+=.25)for(const l of [-1.05,0,1.05]){const p=place(r,s,l);if(Math.abs(at(soil,cells,p.x,p.z)-Math.min(h,s*h/length))>.12)return null}
 for(let s=-5;s<0;s+=.5)for(const l of [-1.05,0,1.05]){const p=place(r,s,l);if(Math.abs(at(soil,cells,p.x,p.z))>.1&&soil.looseHeight(p.x,p.z)<.1)return null}
 return r;
}
