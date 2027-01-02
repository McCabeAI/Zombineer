import {TRACK_YAW} from './digger.js';
import {fleet,vehicleSizes} from './fleet.js';
import {loadPhysics} from './physics.js';
import {createCrawler} from './crawler.js';
import {createGlide} from './glide.js';
import {createBlade,BLADE} from './blade.js';
import {ridge,speeds} from './worksite.js';
import {x as sx,z as sz} from './dig-site.js';
import {createRidgeWrecks,sane,upright} from './wrecks.js';
import {trouble} from './trouble.js';
import {fixtures} from './ridge-water.js';
import {CLIMB,clash,freeSpot,scenery,vehicle} from './solids.js';

// The bulldozer at Iron Ridge. It lives in the saved world like the ground.
// 3D physics loads only when it has to move or the soil under it does.
const key='thing/iron-ridge-dozer';
export const pad={west:-13,east:15,north:-9.5,south:13};
const home={x:6.5,z:10.6,yaw:-Math.PI/2};
const number=Number.isFinite,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const blocks=[{x:0,z:0,w:3.12,h:2.8,d:4.5,yaw:TRACK_YAW},
 ...fleet.vehicles.filter(p=>Math.hypot(p.x-sx,p.z-sz)<22&&p.type==='dumpTruck').map(p=>{
  const [w,d]=vehicleSizes[p.type];return {x:p.x-sx,z:p.z-sz,w,h:2.8,d,yaw:p.yaw};
 })];

export function createRidgeDozer(site=ridge){
 let good=null,faults=0,plain=false,ready=false,loaded=false,sim=null,blade=null,mode='up',soil=null,revision=-1,pending=null,failed=false,dug=false,since=0,saved=false;
 const machine={type:'bulldozer',variant:0,pose:null};
 const dozer={machine,brief,bring,park,tick,tow,overlaps,order,stop,backup,
  get here(){return !!machine.pose&&!site.lent},get pose(){return machine.pose},
  // Where it stands, in worksite metres.
  get spot(){const p=machine.pose;return p&&{x:p.x-sx,z:p.z-sz,yaw:p.yaw}},
  get goal(){const g=sim?.goal;return g&&{x:g.x+sx,z:g.z+sz}},
  // The crew's marks must stay put, so the blade waits for them to finish.
  get crew(){return !!site.job&&!site.job.done&&!driven()},
  // True while a character has it out on a job.
  get busy(){return driven()||!!site.lent},
  get blade(){return mode},set blade(m){mode=m;if(blade){blade.mode=m;aim()}},get load(){return blade?.load??0},
  get moving(){return !!sim?.moving},get reverse(){return !!sim?.reverse}};
 // Wrecks live in the same physics as the bulldozer, so they can be shoved.
 const wrecks=createRidgeWrecks(site,{blocks,around:()=>near(true)});
 dozer.wrecks=wrecks;
 // Everything it must stay out of, apart from the ground.
 const body=p=>vehicle('bulldozer',p),around=()=>site.space.movers().filter(s=>s.of!=='bulldozer');
 const others=()=>[...around(),...scenery({...site.site,dozer:machine})];
 // Where it can stand, as near as possible to where it is wanted.
 const clear=p=>freeSpot(body,p,others(),{ok:q=>q.x>pad.west&&q.x<pad.east&&q.z>pad.north&&q.z<pad.south})??p;
 // A shade bigger than life, because thirty thousand pounds sinks in a little.
 const near=(parked=false)=>[...scenery({...site.site,dozer:machine}).filter(s=>s.r&&Math.abs(s.x)<20&&Math.abs(s.z)<20),
  // Parked vehicles are in the physics already. The creek's stone walls aren't.
  ...site.site?.water?fixtures:[],
  ...(parked?site.space.movers():around()).filter(s=>!s.wreck).map(s=>s.of==='excavator'&&s.r?{...s,lo:s.lo-CLIMB}:s).filter(s=>s.lo<3.2&&s.of!=='heap').map(s=>s.r?{...s,r:s.r+.15}:s)];
 const driven=()=>!!site.job?.dozer&&!site.job.done;
 dozer.ready=wrecks.ready.then(async()=>{
  const {world}=site;
  try{await world.load([key])}catch{return}
  const r=world.get(key),p=r?.pose,b=r?.body;
  if(!p||!b||!sane(b)||b.q&&!upright(b.q)||![p.x,p.z,p.yaw,p.pitch,p.roll,p.lift,b.x,b.y,b.z,b.q?.x,b.q?.y,b.q?.z,b.q?.w].every(number))return;
  machine.pose={...p,speed:0,slip:0,load:0,blade:BLADE.carry,grounded:true};machine.body=b;saved=true;soil=site.soil;
  // An older save can have it standing in something, or far off the worksite.
  // Move it clear.
  const at={x:p.x-sx,z:p.z-sz,yaw:p.yaw},away=beyond(at)>3,hit=away||clash(body({...at,lift:p.lift}),others().filter(s=>!s.wreck),.12);
  if(hit){const q=clear({...at,x:clamp(at.x,pad.west+.5,pad.east-.5),z:clamp(at.z,pad.north+.5,pad.south-.5)});Object.assign(machine.pose,{x:q.x+sx,z:q.z+sz,yaw:q.yaw,pitch:0,roll:0,lift:soil.height(q.x,q.z)});machine.body={x:q.x,z:q.z,yaw:q.yaw}}
  site.machine=machine;
 });
 dozer.ready.then(()=>{loaded=true});
 function start(from,simple=false){
  sim?.free();
  soil=site.soil;revision=soil.revision;
  const ground=soil;
  blade=createBlade(ground,()=>!dozer.crew,machine.pose?.blade);blade.mode=mode;plain=simple;
  sim=(simple?createGlide:createCrawler)({start:simple&&from.q?{x:from.x,z:from.z,yaw:machine.pose.yaw}:from,height:ground.height,loose:ground.looseHeight,size:ground.size,cell:ground.step,blocks,blade,visitors:()=>near(),riders:wrecks.riders,
   free:(a,b)=>{const list=others(),d=clash(body({...b,lift:0}),list)?.depth??0;return d<=.02||d<=(clash(body({...a,lift:0}),list)?.depth??0)+1e-9}});
  show();keep();
 }
 const aim=()=>blade.aim(soil.height(sim.pose.x,sim.pose.z));
 function show(){
  const p=sim.pose;
  machine.pose=Object.assign(machine.pose??{},p,{x:p.x+sx,z:p.z+sz,blade:blade.raise,grounded:p.tilt<.6,stalled:p.stuck||p.tipped});
  site.machine=machine;
 }
 // A few words on what was going on, for a report.
 function brief(){
  const p=machine.pose,f=v=>Number(v).toFixed(2);if(!p)return 'no bulldozer';
  return ['dozer',f(p.x-sx),f(p.z-sz),f(p.lift),f(p.yaw),f(p.pitch),f(p.roll),mode,sim?.reverse?'back':'',p.stuck?'stuck':'',sim?.goal?'to '+f(sim.goal.x)+' '+f(sim.goal.z):'',
   ...wrecks.wrecks.list.map(w=>w.type+' '+[w.t.x,w.t.y,w.t.z,w.pose.yaw,w.pose.pitch,w.pose.roll].map(f).join(' ')),'soil '+site.soil?.revision].filter(Boolean).join(', ');
 }
 // Where everything was a moment ago, while it all still made sense.
 function keep(){
  const body=sim.save(),list=wrecks.wrecks.snapshot();
  if(sane(body)&&upright(body.q??{x:0,y:0,z:0,w:1})&&list)good={body,list};
  else throw Error('Something was lost from the world');
 }
 // The physics engine failed. Nothing it says can be trusted now, so make a
 // new one with everything back where it last was. If that keeps failing,
 // the wrecks lie still and the bulldozer goes back to its parking place.
 function rescue(err){
  trouble.note('The physics failed and was started again',err,brief());
  const dead=sim;sim=blade=null;faults++;
  try{dead?.free()}catch{wrecks.riders.leave()}
  if(good)wrecks.wrecks.restore(good.list,faults>2);
  try{start(good&&faults<3?good.body:clear(home),plain)}
  catch(worse){trouble.note('The physics could not start again',worse);sim=blade=null;ready=false;wrecks.riders.leave()}
 }
 async function bring(){
  await dozer.ready;await loadPhysics();
  ready=true;
  if(sim&&!plain)return;
  if(sim)return start(sim.save());
  const p=machine.pose;
  // Stuck is stuck, also after the game was closed.
  const stuck=!!p?.stuck&&soil===site.soil;
  // Ground wiped since it parked: same spot, new height.
  start(!p?clear(home):soil===site.soil?machine.body:{x:p.x-sx,z:p.z-sz,yaw:p.yaw});
  if(stuck){sim.pose.stuck=true;show()}
  if(!saved)save();
 }
 function save(){
  saved=true;since=0;machine.body=sim.save();if(wrecks.here)wrecks.save();
  if(site.world.failed)return;
  const {x,z,yaw,pitch,roll,lift,pivot,stuck,tipped}=machine.pose;
  site.world.set(key,{body:machine.body,pose:{x,z,yaw,pitch,roll,lift,pivot,stuck,tipped}});
 }
 // Stand it at its parking place, for a job that is about to use it. Nobody
 // walks over to a machine that isn't there yet.
 function park(){if(machine.pose)return;start(clear(home),true);save();sim.free();sim=blade=null}
 function order(p){
  if(!sim)return void bring().catch(err=>trouble.note('The bulldozer could not start',err));
  aim();
  sim.order({x:clamp(p.x-sx,pad.west,pad.east),z:clamp(p.z-sz,pad.north,pad.south)});show();
 }
 function stop(){sim?.order(null)}
 // Backing stops at the edge of the worksite, give or take a few feet, so
 // one standing along the edge isn't stuck there. From outside, nearer is fine.
 const beyond=p=>Math.hypot(p.x-clamp(p.x,pad.west,pad.east),p.z-clamp(p.z,pad.north,pad.south));
 function backup(){return !!sim?.backup(p=>beyond(p)<1||beyond(p)<beyond(sim.pose))}
 // A way out of anything, back where it was parked.
 function tow(){faults=0;start(clear(home));save()}
 // A character drives it for a job. Close up that is the full 3D machine.
 // Out of sight or sped up, the plain one does the same passes.
 // Boulders and the like stand where the map put them.
 const yard={blocks,pad,home,solids:()=>[...scenery({...site.site,dozer:machine}),...wrecks.wrecks.solids].filter(s=>s.x>pad.west-4&&s.x<pad.east+4&&s.z>pad.north-4&&s.z<pad.south+4)};
 site.rig={yard,park,
  door(){
   const p=machine.pose??{x:home.x+sx,z:home.z+sz,yaw:home.yaw},c=Math.cos(p.yaw),s=Math.sin(p.yaw),side=s>0?-1:1;
   // Whichever side has room, the near one first.
   const at=k=>({x:p.x-sx+2.3*k*c-.7*s,z:p.z-sz-2.3*k*s-.7*c});
   return site.space.stands(at(side))?at(side):at(-side);
  },
  work(op,dt,stopping){
   if(!loaded)return;
   const full=ready&&site.watched&&speeds[site.speed]<=4;
   if(site.watched&&!ready&&!pending&&!failed)
    pending=loadPhysics().then(()=>{ready=true}).catch(()=>{failed=true}).finally(()=>{pending=null});
   if(!sim||soil!==site.soil||op.between&&plain===full)
    start(sim&&soil===site.soil?sim.save():machine.body??clear(home),!full);
   for(let left=dt;left>1e-9&&!op.done;left-=1/30){
    op.drive({machine:op.guard?.(sim)??sim,blade,stopping});
    try{sim.advance(Math.min(left,1/30));keep()}catch(err){rescue(err);if(!sim)return;break}
   }
   if(op.tipped)tow();
   revision=soil.revision;show();if(op.between)save();
  },
  release(){mode='up';blade.mode='up';blade.guide=null;if(plain){save();sim.free();sim=blade=null}else save()}};
 function tick(dt){
  const rolling=wrecks.tick(dt);return drive(dt)||rolling;
 }
 function drive(dt){
  if(!machine.pose||driven()||site.lent)return false;
  const changed=sim?soil!==site.soil||revision!==site.soil.revision:false;
  if(!sim){
   // The crew may be working right beside a machine nobody has started.
   if((site.job&&!site.job.done||soil!==site.soil)&&!pending&&!failed)
    pending=bring().catch(()=>{failed=true}).finally(()=>{pending=null});
   return false;
  }
  if(soil!==site.soil){
   const {x,z,yaw}=sim.pose;start({x,z,yaw});
  }else if(changed){revision=soil.revision;sim.reshape()}
  if(!sim.moving){
   // Parked with the engine running, the blade still answers.
   const was=blade.raise;blade.hold(sim.pose,false,dt);show();
   return changed||blade.raise!==was;
  }
  try{sim.advance(dt);keep()}catch(err){rescue(err);return true}
  faults=Math.max(0,faults-dt/20);show();
  // Our own blade has already told the physics.
  const pushed=soil.revision!==revision;revision=soil.revision;dug||=pushed;
  // Once a second on the move, and again the moment it stops.
  since+=dt;
  if(!sim.moving||since>1){if(dug){dug=false;site.keep()}save()}
  return true;
 }
 // Would this spot, in worksite metres, be under the machine?
 function overlaps(p,margin=.3){
  const q=machine.pose;if(!q||site.lent)return false;
  const dx=p.x+sx-q.x,dz=p.z+sz-q.z,c=Math.cos(q.yaw),s=Math.sin(q.yaw);
  return Math.abs(dx*c-dz*s)<1.8+margin&&Math.abs(dx*s+dz*c)<2.8+margin;
 }
 return dozer;
}
export const ridgeDozer=createRidgeDozer();
