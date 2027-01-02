import {driveArea} from './drive-route.js';
import {journey} from './drive-motion.js';
import {box} from './districts.js';
import {TRACK_YAW} from './digger.js';
import {x as sx,z as sz,site as place,truckHome as home} from './dig-site.js';
import {clash,heapAt,scenery,vehicle} from './solids.js';

// The dump truck that carries dirt between Iron Ridge and the spoil heap
// across the mine road. It is used when the ground in reach of the machines
// has too little dirt, or too little room for it. Worksite metres, seconds.
export const TRUCK_KG=11000,HEAP_KG=45000; // provisional: one load, and what the mine left behind
const SWING=5,TICK=.05;
const size={half:1.35,length:7.6,bed:1.17},{sin,cos,PI,hypot,min,max,floor,atan2}=Math;
const gap=(a,b)=>hypot(a.x-b.x,a.z-b.z);
const ahead=(p,f,s=0)=>({x:p.x+f*sin(p.yaw)+s*cos(p.yaw),z:p.z+f*cos(p.yaw)-s*sin(p.yaw)});
const world=p=>({...p,x:p.x+sx,z:p.z+sz}),local=p=>({...p,x:p.x-sx,z:p.z-sz});

const bounds={west:sx-62,east:sx+38,north:sz-34,south:sz+40};
let area;
// What stands round the dig, once the crew has cleared its working room.
const ground={x:sx,z:sz,cleared:true,hidden:new Set([place.rig,place.truck])};
const standing=()=>scenery(ground).filter(s=>s.r);
const roads=()=>area??=driveArea(bounds,({walking,radius:swept,stamp})=>{
 for(const p of standing())stamp({...box(p.x+sx,p.z+sz,0,0,0),terrain:true},swept+p.r);
 if(!walking)stamp(box(sx-25.6,sz+18.4,0,4.5,4.5),swept);
},{radius:2.3});

// Reverse round a quarter turn into a stop that faces the way out.
function backing({x,z,yaw,turn}){
 const c={x:x+turn*SWING*cos(yaw),z:z-turn*SWING*sin(yaw)},points=[];
 for(let i=12;i>=0;i--){
  const a=yaw+turn*i/12*PI/2;
  points.push({x:c.x-turn*SWING*cos(a),z:c.z+turn*SWING*sin(a),speed:2.1,offroad:true,avoiding:false});
 }
 return {points,metres:SWING*PI/2};
}
function line(from,end,yaw,moved){
 const trip=roads().planTrip(ahead(from,3),ahead({...end,yaw},-5),moved);
 if(!trip)return null;
 const raw=[from,...trip.points,{...end,speed:2.1,offroad:true}],points=[{x:from.x,z:from.z,speed:2.1}];
 for(let i=1;i<raw.length;i++){
  const a=raw[i-1],b=raw[i],n=Math.ceil(gap(a,b)/.5);
  for(let j=1;j<=n;j++)points.push({x:a.x+(b.x-a.x)*j/n,z:a.z+(b.z-a.z)*j/n,speed:b.speed??2.1,offroad:b.offroad??true,avoiding:false});
 }
 for(let pass=0;pass<50;pass++)for(let i=2;i<points.length-3;i++){
  const a=points[i-1],b=points[i],c=points[i+1];
  b.x+=((a.x+c.x)/2-b.x)*.6;b.z+=((a.z+c.z)/2-b.z)*.6;
 }
 let metres=0;for(let i=1;i<points.length;i++)metres+=gap(points[i],points[i-1]);
 return {points,metres};
}
// One whole drive, recorded. Where the truck is depends only on the time.
function drive(from,to,moved){
 from=world(from);to=world(to);
 const back=backing(to),out=line(from,back.points[0],to.yaw+to.turn*PI/2,moved);
 if(!out)return null;
 const pose={x:from.x,z:from.z,yaw:from.yaw},frames=[local(pose)];
 for(const route of [out,back]){
  const trip=journey(route,pose,false,{topKph:60});
  for(let done=false;!done&&frames.length<4000;){done=trip.advance(TICK);frames.push(local(pose))}
 }
 return {seconds:(frames.length-1)*TICK,frames,at(t){
  const n=max(0,min(frames.length-1,t/TICK)),a=frames[floor(n)],b=frames[min(frames.length-1,floor(n)+1)],u=n%1;
  return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,yaw:a.yaw+atan2(sin(b.yaw-a.yaw),cos(b.yaw-a.yaw))*u};
 }};
}
// A stretch of the mine road the truck keeps clear, so others can get past it.
const lane={x:-5.243086,z:14.653998,yaw:-2.080044};
const corners=(p,k=1)=>[-3.8,-1.9,0,1.9,3.8].flatMap(f=>[-1.35,1.35].map(s=>ahead(p,f*k,s*k)));
// The excavator, the crew's bulldozer and the truck's own first parking spot.
function others(dozer){
 const moved=new Map([[place.rig,{x:sx,z:sz,yaw:TRACK_YAW}],[place.truck,{x:bounds.west-60,z:sz,yaw:0}]]);
 moved.set({type:'pickup'},world(lane));
 if(dozer)moved.set({type:'bulldozer'},world(dozer));
 return moved;
}

// Find where the truck can back up to the work. `mode` is 'in' to bring dirt
// and 'out' to take it away. Returns what a job needs to remember.
export function planHaul(soil,plan,mode,dozer=null){
 const r=mode==='in'?11.4:7.9,keep=mode==='in'?plan.keep+2.3:2,moved=others(dozer),found=[];
 // Machines standing round the dig.
 const busy=[{x:-6.4,z:-12},...dozer?[dozer]:[]],free=(soil,plan,p)=>level(soil,plan,p)&&busy.every(b=>gap(b,p)>5.2)&&!clash(vehicle('dumpTruck',p,'truck'),pickup);
 const pickup=vehicle('pickup',lane,'pickup').map(b=>({...b,w:b.w+.3,d:b.d+.3}));
 for(let i=0;i<24;i++){
  const a=i*PI/12,stop={x:r*sin(a),z:r*cos(a),yaw:a},spot={x:(mode==='in'?5.7:r-size.bed)*sin(a),z:(mode==='in'?5.7:r-size.bed)*cos(a)};
  const near=min(...plan.points.map(p=>gap(p,spot)));
  if(near<keep||!free(soil,plan,stop)||mode==='in'&&soil.height(spot.x,spot.z)<-.1)continue;
  found.push({stop,spot,score:near+.25*gap(stop,home)});
 }
 found.sort((a,b)=>a.score-b.score);
 for(const {stop,spot} of found.slice(0,8))for(const turn of [1,-1]){
  const s={...stop,turn},arc=backing(s).points;
  if(!free(soil,plan,{...arc[0],yaw:s.yaw+turn*PI/2}))continue;
  const haul={mode,stop:s,spot,trips:0},legs=route(haul,moved);
  if(legs&&legs.every(l=>l.frames.every((p,n)=>n%8||free(soil,plan,p))))return haul;
 }
 return null;
}
// Level ground under every wheel, and nothing the crew is about to dig.
const level=(soil,plan,p)=>corners(p).every(q=>Math.abs(soil.height(q.x,q.z))<.12&&hypot(q.x,q.z)>3&&!plan.points.some(m=>gap(m,q)<.8)&&!standing().some(b=>gap(b,q)<b.r));
function route(haul,moved=others()){
 const there=drive(home,haul.stop,moved),back=there&&drive(haul.stop,home,moved);
 return back?[there,back]:null;
}
// Minutes away from the work for one trip, both ways and the tip.
export const tripMinutes=haul=>{const l=route(haul);return l?(l[0].seconds+l[1].seconds)/60+2:10};

// A truck at work. It goes on by itself; the crew asks it for room or dirt.
export function createHaul(soil,plan,heap,saved=null,space=null){
 const {mode,stop,spot}=plan.haul,[there,back]=route(plan.haul)??[];
 if(!there)throw Error('The truck has no way through');
 let phase=saved?.phase??'home',time=saved?.time??0,load=saved?.load??0,over=false,turns=0,held=0;
 const seconds={load:14,tip:3.2,drop:3.2};
 const go=p=>{phase=p;time=0;turns++};
 const haul={path:[...there.frames,...back.frames],wanted:()=>0,shovels:4,get phase(){return phase},get load(){return load},get turns(){return turns},
  get save(){return {phase,time,load}},get home(){return phase==='home'},
  // Can another bucket go in?
  more:()=>heap.kg>1,
  room:kg=>phase==='wait'&&load+kg<=TRUCK_KG+1,
  add(kg){load+=kg},leave(){if(phase==='wait')go('back')},finish(){over=true},advance,
  // Dirt it stands on, or is about to. Nobody can dig there until it leaves.
  over(p){if(!['there','wait','tip'].includes(phase))return false;const x=p.x-stop.x,z=p.z-stop.z,f=x*sin(stop.yaw)+z*cos(stop.yaw),o=x*cos(stop.yaw)-z*sin(stop.yaw);return Math.abs(f)<4.7&&Math.abs(o)<2.3},
  // How long something has been standing in its way.
  get held(){return held},get waiting(){return held>0},
  get loading(){return phase==='load'},
  get pose(){return phase==='there'?there.at(time):phase==='back'?back.at(time):phase==='wait'||phase==='tip'?stop:home}};
 // The truck never drives into anything. It stops short and waits.
 const body=p=>vehicle('dumpTruck',p,'truck');
 const ahead=dt=>{const way=phase==='there'?there:back,now=body(way.at(time));return [dt,dt+.6].every(t=>{const p=way.at(time+t);return !space||space.free(now,body(p))&&corners(p,.8).every(q=>soil.height(q.x,q.z)<.5)})};
 const roomy=()=>!space||!space.near(spot,2.4,'truck');
 function advance(dt){
  const tipping=phase==='wait'&&mode==='in'&&!over;
  if((phase==='there'||phase==='back')&&!ahead(dt)||tipping&&!roomy()){held+=dt;return}
  held=0;time+=dt;
  if(phase==='home'){
   if(mode==='in'&&load>1)return go('drop');
   if(over)return;
   if(mode==='out')return go('there');
   if(heap.kg>1&&haul.wanted()>0)go('load');
  }else if(phase==='load'){
   const kg=min(heap.kg,TRUCK_KG-load,dt/seconds.load*TRUCK_KG*haul.shovels/4);heap.kg-=kg;load+=kg;
   if(load>=TRUCK_KG-1||heap.kg<=1||over)go('there');
  }else if(phase==='there'){if(time>=there.seconds)go('wait')}
  else if(phase==='wait'){
   if(over)return go('back');
   // Tip once the last heap has been worked down.
   if(mode==='in'&&soil.height(spot.x,spot.z)<.7)go('tip')
  }else if(phase==='tip'){
   if(over)return go('back');
   const kg=min(load,dt/seconds.tip*TRUCK_KG);load-=kg;if(kg>0)soil.dump(spot.x,spot.z,kg);
   if(load<1e-6){load=0;go('back')}
  }else if(phase==='back'){if(time>=back.seconds)go(load>1?'drop':'home')}
  else if(phase==='drop'){
   const kg=min(load,dt/seconds.drop*TRUCK_KG);load-=kg;heap.kg+=kg;if(load<1e-6){load=0;go('home')}
  }
 }
 return haul;
}
export const parked=()=>home;
// Up to four people with shovels fill the truck from the heap.
export function loaders(clock,kg=HEAP_KG,n=4){
 const pile=heapAt(kg);
 return [[-2.3,1],[2.3,-1],[-2.1,1],[2.1,-1]].slice(0,n).map(([s,side],i)=>{
  // At the edge of the heap, clear of the truck.
  const d=i<2?pile.r+.5:0,p=d?{x:pile.x+s,z:pile.z-Math.sqrt(max(0,d*d-s*s))}:{x:pile.x+s,z:home.z+2.4};if(d)p.z=min(p.z,13.4);
  const t=(clock*.8+i*.27)%1;
  return {type:'driver',scale:1,...p,yaw:atan2(pile.x-p.x,pile.z-p.z)+side*.5*(t>.6),lift:0,variant:10+Math.round(4*(t<.6?t/.6:1-(t-.6)/.4))};
 });
}
