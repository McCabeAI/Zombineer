import {lay,BUCKET_KG,REACH_MIN,REACH_MAX,LOOSE_DENSITY} from './soil.js';
import {excavation} from './excavation.js';
import {bowls,drawn,goal,spare} from './dozer-plan.js';

// Two people, two machines. One lifts dirt onto the drawn shape with the
// excavator. The other spreads, shapes and packs it with the bulldozer, and
// brings more from the far side. They take turns where the arm swings over.
const SPREAD=3000; // kg heaped on the shape before the next load waits its turn
const SPARE=.1; // what has spilled beside the shape makes up the last of it
const area=.0625,{sin,cos,hypot,abs,atan2,PI,max,min}=Math;
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z),wrap=a=>atan2(sin(a),cos(a)),bearing=p=>atan2(p.x,p.z);
const inRing=p=>{const r=hypot(p.x,p.z);return r>=REACH_MIN&&r<=REACH_MAX};
const snap=v=>Math.round(v*4)/4;

// Ground the bulldozer never enters: the pit, and the arm while it digs.
export function pitBlock({x,z,r}){
 const yaw=bearing({x,z}),w=2*r+1;return {x:4.3*sin(yaw),z:4.3*cos(yaw),yaw,w,h:3,d:8.6};
}
// How wide the arm turns while it digs, either side of the middle of the pit.
const spread=({r,x,z})=>min(.7,r/hypot(x,z))+.06;
// The stretch of ground the arm crosses between the pit and where a load is
// to go, as a test for a pose.
function swath(pit,to){
 const from=bearing(pit),turn=wrap(bearing(to)-from),way=Math.sign(turn)||1,near=spread(pit),far=abs(turn)+.05;
 const over=(x,z)=>{
  const r=hypot(x,z);if(r>8.5)return false;
  const a=way*wrap(atan2(x,z)-from);if(a>=near&&a<=far)return true;
  // Half a bucket, and a bit of room, past the load.
  const b=a-far;return abs(b)<PI/2&&abs(r*sin(b))<1.15;
 };
 const covers=p=>{const s=sin(p.yaw),c=cos(p.yaw);for(const d of [-2.6,-1.3,0,1.4,2.9])for(const l of [-1.9,0,1.9])if(over(p.x+d*s+l*c,p.z+d*c-l*s))return true;return false};
 return {covers,
  // Would going straight there, turning first if need be, cross it?
  crosses(p,to,back){
   const yaw=atan2(to.x-p.x,to.z-p.z)+(back?PI:0),far=gap(p,to),turn=wrap(yaw-p.yaw);
   if(far<.05)return covers(p);
   for(let t=0;t<=1;t+=.25)if(covers({...p,yaw:p.yaw+turn*t}))return true;
   for(let d=0;d<far+.6;d+=.6){const k=min(1,d/far);if(covers({x:p.x+(to.x-p.x)*k,z:p.z+(to.z-p.z)*k,yaw}))return true}
   return false;
  }};
}

// The person in the excavator. `lacks` says how much the shape still needs.
export function createFeeder(soil,plan,{lacks,space=null}){
 const {pit}=plan,nodes=bowls({pits:[pit],ok:p=>hypot(p.x,p.z)>=REACH_MIN-.2&&hypot(p.x,p.z)<8.1}),home=bearing(pit);
 const all=drawn({...plan,drawn:undefined}),on=new Set(all.map(p=>p.x+','+p.z));
 // Near the edge half a load would run off the side. The bulldozer brings it there.
 const edge=p=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(!on.has((p.x+i/4)+','+(p.z+j/4)))return true;return false};
 const spots=all.filter(inRing),inner=new Set(spots.filter(p=>!edge(p))),zones=new Map();
 let sim=null,gate=null,wait=null,to=null,zone=null,from=null,since=9,ending=false,dry=false,loads=0;
 const arm=excavation(soil,take,drop,null,space);
 // Until it lies over the pit, the bulldozer keeps clear of its way there.
 zone=swath(pit,{x:5*sin(arm.arm.yaw),z:5*cos(arm.arm.yaw)});
 arm.stow(home);
 function take(){
  let kg=0;const want=min(BUCKET_KG,max(.5,lacks()*1.05+150));
  for(const p of nodes.filter(p=>gap(p,from)<1.28).sort((a,b)=>soil.height(b.x,b.z)-soil.height(a.x,a.z))){kg+=soil.cutTo(p.x,p.z,-p.low,want-kg);if(kg>=want-1e-7)break}
  return kg;
 }
 // Shaken out in thin layers, lowest spots first, a little above the layer the
 // bulldozer is on.
 function drop(x,z,kg){
  for(const r of [1.1,1.7,2.4]){
   const near=all.filter(p=>gap(p,{x,z})<r).sort((a,b)=>soil.height(a.x,a.z)-soil.height(b.x,b.z));
   for(let n=0;n<10&&kg>1e-6;n++)for(const p of near){
    const h=soil.height(p.x,p.z),top=min(h+.1,goal(plan,p)+.1);if(top>h)kg-=soil.fillTo(p.x,p.z,top,kg);if(kg<=1e-6)break;
   }
  }
  if(kg>1e-6)lay(soil,x,z,kg);else soil.settle();
 }
 // Dirt standing above the layer the bulldozer is on. It spreads that first.
 const proud=()=>spots.reduce((kg,p)=>kg+max(0,soil.height(p.x,p.z)-goal(plan,p)-.05),0)*area*LOOSE_DENSITY;
 const zoneFor=p=>{const k=p.x+','+p.z;if(!zones.has(k))zones.set(k,swath(pit,p));return zones.get(k)};
 // Is the bulldozer on the ground the arm has to cross, or on its way there?
 const taken=z=>!!sim&&(z.covers(sim.pose)||!!sim.goal&&z.crosses(sim.pose,sim.goal,sim.reverse));
 // The lowest part of the shape the arm can reach without getting in the way.
 function choose(){
  const low=[];
  for(const p of spots){
   if(p.x%.5||p.z%.5||inner.size&&!inner.has(p))continue;
   let v=0,n=0;for(const q of spots)if(gap(p,q)<.8){v+=(q.top??plan.level)-soil.height(q.x,q.z);n++}
   if(n>12||spots.length<60)low.push({p,v:v/n*min(1,n/25+.4)});
  }
  low.sort((a,b)=>b.v-a.v);
  for(const {p,v} of low.slice(0,24))if(v>.02&&!taken(zoneFor(p)))return p;
  return null;
 }
 const inside=()=>abs(wrap(arm.arm.yaw-home))<=spread(pit)+.02;
 const out=()=>arm.phase==='swing'||arm.phase==='tip'||!inside();
 // The bulldozer's controls, with a look at the arm before every move.
 function guard(s){
  if(s===sim)return gate;
  sim=s;wait=null;
  return gate={get pose(){return s.pose},get goal(){return wait?.p??s.goal},get reverse(){return s.reverse},get moving(){return s.moving},
   order(p,back=false,forward=false){
    wait=null;
    if(p&&out()&&zone&&!zone.covers(s.pose)&&zone.crosses(s.pose,p,back)){s.order(null);wait={p,back,forward}}
    else s.order(p,back,forward);
   }};
 }
 function next(){
  if(ending||lacks()<max(80,plan.total*SPARE)){ending=true;if(!inside()||arm.arm.radius>3.5)arm.stow(home);return}
  let most=40;from=null;
  for(const p of nodes)if(inRing(p)&&spare(soil,p,p.low)>.5){let all=0;for(const q of nodes)if(gap(p,q)<1.28)all+=spare(soil,q,q.low);all=min(all,BUCKET_KG)-gap(p,plan.center)*8;if(all>most){most=all;from=p}}
  if(!from){dry=ending=true;return next()}
  arm.scoop(from);
 }
 return {machine:arm,guard,get loads(){return loads},get dry(){return dry},
  // Dirt in the bucket or falling, for the save.
  get held(){return arm.bucket+arm.air},get idle(){return arm.phase==='idle'},
  // Put down what is in the bucket, fold the arm and stop.
  end(){ending=true},
  advance(dt){
   // Swung back to let the bulldozer by: stay there until it is through.
   if(!(arm.phase==='yield'&&inside()&&taken(zone)))arm.advance(dt);
   since+=dt;
   if(arm.phase==='hold'&&since>.2){since=0;if(ending||proud()<SPREAD){to=choose();if(to){zone=zoneFor(to);arm.send(to);loads++}}}
   if(arm.phase==='idle'&&since>.3){since=0;next()}
   if(wait&&!out()){const {p,back,forward}=wait;wait=null;sim.order(p,back,forward)}
  }};
}

// Where the pit could go: clear of the shape, with a short swing to it.
export function digSpots(plan,pitFor){
 const marks=plan.points.filter(p=>!p.foot),busy=plan.busy??(()=>false),out=[],some=[];
 if(!marks.length)return out;
 const mid=bearing(plan.center);
 for(let i=0;i<24;i++){
  const a=i*PI/12-PI,p={x:snap(5.6*sin(a)),z:snap(5.6*cos(a))},d=min(...marks.map(q=>gap(p,q)));if(d<2.4||busy(p))continue;
  out.push({p,score:abs(wrap(a-mid))+max(0,3.6-d)});
 }
 out.sort((a,b)=>a.score-b.score);
 for(const {p} of out){if(some.some(q=>gap(q,p)<3.4))continue;const pit=pitFor(p);if(pit)some.push(pit);if(some.length===3)break}
 return some;
}
// Switch a plan between one person and two. Each way of working keeps its own
// numbers, and the ground tells either of them where the job has got to.
const own=['pit','source','bite','one','placed','sec','share','crew','trim'];
const keep=plan=>{const o={};for(const k of own)if(plan[k]!==undefined)o[k]=plan[k];if(o.source)o.source={grown:o.source.grown,pits:o.source.pits.map(p=>({...p}))};return o};
const use=(plan,o)=>{for(const k of own)delete plan[k];Object.assign(plan,keep(o))};
export function pairUp(plan){plan.single=keep(plan);use(plan,plan.pair);return plan}
export function partWays(plan){
 use(plan,plan.single);delete plan.single;return plan;
}
