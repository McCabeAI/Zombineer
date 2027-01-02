// Wrecks as real weight on real ground. Every foot of ground under a wreck
// pushes back on it. Firm earth hardly gives. Loose dirt does: it holds only so
// much on each square foot, and gets squeezed out from under and ploughed up
// in front. Walls are left to the physics engine. Nothing here knows about
// ditches, ramps or edges.
import {createPhysics,loadPhysics,STEP} from './physics.js';
import {wreckShapes} from './wreck-shapes.js';
import {freeSpot,scenery} from './solids.js';
import {trouble} from './trouble.js';

const CELL=.25,AREA=CELL*CELL,G=9.81;
const press=150000,soak=8000; // pascals per metre sunk in, and per metre a second
const give=.08; // dirt squashes this far before it has to move aside
const heave=.5*3.5*1300*G; // what a bank of loose dirt pushes back, per metre wide, times depth squared
const hard=1500000,jolt=17000; // the same two numbers for firm earth
const crush=.05; // pressed in further than this, firm earth breaks up
const wall=.35; // firm earth this far up the side is a wall, not a floor
const scrape=.7,rub=.7;
const QUIET=.6;
const number=Number.isFinite;

const turn=(q,x,y,z)=>{
 const a=2*(q.y*z-q.z*y),b=2*(q.z*x-q.x*z),c=2*(q.x*y-q.y*x);
 return [x+q.w*a+q.y*c-q.z*b,y+q.w*b+q.z*a-q.x*c,z+q.w*c+q.x*b-q.y*a];
};
// The less steep of two slopes, or level where they disagree.
const gentler=(a,b)=>a*b<=0?0:Math.abs(a)<Math.abs(b)?a:b;
// A pose anyone could have pushed something into, near the worksite.
export const sane=p=>[p.x,p.y,p.z].every(number)&&Math.abs(p.x)<60&&Math.abs(p.z)<60&&p.y>-9&&p.y<30;
export const upright=q=>!!q&&[q.x,q.y,q.z,q.w].every(number)&&Math.abs(Math.hypot(q.x,q.y,q.z,q.w)-1)<.05;
const back=q=>({x:-q.x,y:-q.y,z:-q.z,w:q.w});

// Where an upright line at x,z enters the wreck from below, or null.
function below(shape,t,rows,x,z){
 const dx=x-t.x,dz=z-t.z;
 const o=[rows[0][0]*dx+rows[2][0]*dz,rows[0][1]*dx+rows[2][1]*dz,rows[0][2]*dx+rows[2][2]*dz],d=rows[1];
 let low=Infinity,face=null;
 for(const {faces} of shape.hulls){
  let a=-Infinity,b=Infinity,hit=null;
  for(const f of faces){
   const k=f[0]*d[0]+f[1]*d[1]+f[2]*d[2],r=f[3]-f[0]*o[0]-f[1]*o[1]-f[2]*o[2];
   if(Math.abs(k)<1e-9){if(r<0){b=-Infinity;break}}
   else if(k<0){if(r/k>a){a=r/k;hit=f}}
   else b=Math.min(b,r/k);
   if(a>=b)break;
  }
  if(a<b&&a<low){low=a;face=hit}
 }
 return face?{y:t.y+low,face}:null;
}
// World axes as seen from the wreck.
const axes=q=>{const r=back(q);return [turn(r,1,0,0),turn(r,0,1,0),turn(r,0,0,1)]};

export function createWrecks(ground){
 const list=[];let physics=null,pusher=null,count=0,boxes=null;
 const wrecks={list,add,clear,join,leave,before,after,wake,settleOn,overlaps,
  get moving(){return list.some(w=>w.quiet<QUIET)},
  get solids(){return boxes??=list.flatMap(outline)},
  get load(){return load()},
  snapshot,restore,
  // For the checks: the deepest any two solid things are into each other.
  get closest(){let d=.05;if(physics)for(const [i,w] of list.entries()){if(pusher)d=Math.min(d,physics.gap(w.body,pusher));for(const v of list.slice(i+1))d=Math.min(d,physics.gap(w.body,v.body))}return d}};
 function add({type,variant=0,x,y=0,z,q,yaw=0,rest=false}){
  const shape=wreckShapes[type];if(!shape)throw Error('No weight for '+type);
  const w={of:'wreck '+ ++count,type,variant,shape,t:{x,y,z},q:q?{...q}:{x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)},quiet:rest?QUIET:0,felt:null,pose:{}};
  list.push(w);if(physics)embody(w);show(w);return w;
 }
 // Where everything was, to go back to if the engine ever fails.
 function snapshot(){return list.every(w=>sane(w.t)&&upright(w.q))?list.map(w=>({w,t:{...w.t},q:{...w.q},quiet:w.quiet})):null}
 function restore(old,rest=false){
  for(const {w,t,q,quiet} of old)if(list.includes(w)){w.t={...t};w.q={...q};w.quiet=rest?QUIET:quiet;w.mark=w.near=null;show(w)}
 }
 function clear(){if(physics)for(const w of list)physics.remove(w.body);list.length=0;boxes=null}
 function embody(w){
  const {mass,centre,inertia,hulls}=w.shape;
  w.body=physics.body({restless:true,...w.t,q:w.q,mass,centre,inertia,hulls:hulls.flatMap(h=>[{points:h.points,above:true},{points:h.inset,under:true}])});
  w.held=false;if(w.quiet>=QUIET)hold(w,true);
 }
 function join(p,body=null){physics=p;pusher=body;for(const w of list)embody(w)}
 function leave(){physics=pusher=null;for(const w of list)w.body=null}

 // Every node under a wreck, with the wreck's underside there.
 function under(w,use){
  const rows=axes(w.q),{t}=w,r=w.shape.radius;
  for(let j=Math.ceil((t.z-r)/CELL);j<=(t.z+r)/CELL;j++)for(let i=Math.ceil((t.x-r)/CELL);i<=(t.x+r)/CELL;i++){
   if((i*CELL-t.x)**2+(j*CELL-t.z)**2>r*r)continue;
   const u=below(w.shape,t,rows,i*CELL,j*CELL);if(u)use(i,j,u);
  }
 }
 // Loose dirt against one wreck, for one step. True when dirt moved.
 function bear(w,soil){
  const {body}=w,v=body.linvel(),s=body.angvel(),c=body.worldCom(),{fill,cut}=soil.layers,n=soil.size,half=(n-1)/2;
  body.resetForces(false);body.resetTorques(false);
  const nodes=new Map(),speed=Math.hypot(v.x,v.z),at=(i,j)=>Math.abs(i)<=half&&Math.abs(j)<=half?i+half+(j+half)*n:-1;let squash=false,touching=false,broke=false;
  const top=(i,j)=>{const k=at(i,j);return k<0?0:fill[k]-cut[k]};
  under(w,(i,j,u)=>{
   const k=at(i,j),earth=k<0?0:-cut[k],dirt=k<0?0:fill[k],h=earth+dirt;
   if(k>=0)nodes.set(k,u.y+give);
   const deep=Math.min(dirt,h-u.y),base=earth-u.y,firm=base>0&&(base<wall||k<0)?Math.min(base,.1):0;
   if(deep<=0&&!firm)return;
   touching=true;if(deep>give+.004)squash=true;
   if(firm>crush&&k>=0&&soil.crumble(k,Math.min(.02,firm-crush)))squash=broke=true;
   // Lean with the ground. A lip counts as level until it is passed.
   const nx0=-gentler(h-top(i-1,j),top(i+1,j)-h)/CELL,nz0=-gentler(h-top(i,j-1),top(i,j+1)-h)/CELL;
   const l=1/Math.hypot(nx0,1,nz0),nx=nx0*l,ny=l,nz=nz0*l,p={x:i*CELL,y:u.y,z:j*CELL};
   const rx=p.x-c.x,ry=p.y-c.y,rz=p.z-c.z,ux=v.x+s.y*rz-s.z*ry,uy=v.y+s.z*rx-s.x*rz,uz=v.z+s.x*ry-s.y*rx;
   const out=ux*nx+uy*ny+uz*nz;
   const N=Math.max(0,(deep>0?press*Math.min(deep,2*give)-soak*out:0)+(firm?hard*firm-jolt*out:0))*AREA;if(!N)return;
   const sx=ux-out*nx,sy=uy-out*ny,sz=uz-out*nz,g=-(firm?w.shape.drag:scrape)*N/Math.max(.06,Math.hypot(sx,sy,sz));
   body.addForceAtPoint({x:nx*N+sx*g,y:ny*N+sy*g,z:nz*N+sz*g},p,false);
  });
  // The dirt it is ploughing into. It pushes back as a bank would, but never
  // harder than it takes to slide all of it along.
  if(speed>.005){
   const a=v.x/speed,b=v.z/speed,ease=Math.min(1,speed/.05);
   for(const [k,lid] of nodes){
    const i=k%n-half,j=Math.floor(k/n)-half,u=lid-give;let bank=0,kg=0;
    for(let d=1;d<=10;d++){
     const m=at(Math.round(i+a*d),Math.round(j+b*d));if(m<0||d===1&&nodes.has(m))break;
     const tall=Math.min(fill[m],fill[m]-cut[m]-u);if(!(tall>.02))break;
     if(d<3)bank=Math.max(bank,tall);kg+=tall*AREA*1300;
    }
    if(!bank)continue;
    const F=Math.min(heave*bank*bank*CELL,rub*G*kg)*ease;
    body.addForceAtPoint({x:-a*F,y:0,z:-b*F},{x:i*CELL,y:u+bank/3,z:j*CELL},false);
   }
  }
  // Ground soaks up rocking. Air doesn't.
  body.setAngularDamping(touching?1.2:.1);
  return squash&&soil.squeeze(nodes,v.x,v.z)>0||broke;
 }
 const hold=(w,on)=>{if(w.held!==on){w.held=on;physics.hold(w.body,on)}};
 // Could anything that moves reach it soon?
 function nudged(w){
  const close=(p,r)=>Math.hypot(p.x-w.t.x,p.y-w.t.y,p.z-w.t.z)<w.shape.radius+r+.3;
  return pusher&&close(pusher.translation(),3.4)||list.some(v=>v!==w&&v.quiet<QUIET&&close(v.t,v.shape.radius));
 }
 function before(){
  let moved=false;const soil=ground();
  for(const w of list){
   // At rest with nothing coming near, it is as good as part of the ground.
   hold(w,w.quiet>=QUIET&&!nudged(w));
   if(!w.held&&bear(w,soil))moved=true;
  }
  wrecks.ploughed||=moved;return moved;
 }
 function after(dt){
  for(const w of list){
   if(w.held)continue;
   read(w);
   const v=w.body.linvel(),s=w.body.angvel();
   // At rest means slow, or only trembling without getting anywhere.
   const m=w.mark??={t:w.t,q:w.q,time:0},far=Math.hypot(w.t.x-m.t.x,w.t.y-m.t.y,w.t.z-m.t.z),turned=2*Math.hypot(w.q.x-m.q.x,w.q.y-m.q.y,w.q.z-m.q.z,w.q.w-m.q.w);
   if(far>.02||turned>.025){w.mark=null;w.quiet=0}
   else if(w.quiet<QUIET)w.quiet=(m.time+=dt)>1.5?QUIET:Math.hypot(v.x,v.y,v.z)<.06&&Math.hypot(s.x,s.y,s.z)<.06?w.quiet+dt:0;
   // One rocking on a stone or an edge can tremble harder than that for good.
   // If it has got nowhere in a while, it is as settled as it will be.
   const n=w.near??={t:w.t,q:w.q,time:0},off=Math.hypot(w.t.x-n.t.x,w.t.y-n.t.y,w.t.z-n.t.z),spun=2*Math.hypot(w.q.x-n.q.x,w.q.y-n.q.y,w.q.z-n.q.z,w.q.w-n.q.w);
   if(off>.15||spun>.15)w.near=null;else if((n.time+=dt)>6)w.quiet=QUIET;
   if(w.quiet<QUIET)w.felt=null;else w.felt??=feel(w);
   // Lost under the ground would be a bug. Put it back on top.
   if(w.t.y<-6)settleOn(w);
  }
 }
 function read(w){
  const t=w.body.translation(),q=w.body.rotation();
  w.t={x:t.x,y:t.y,z:t.z};w.q={x:q.x,y:q.y,z:q.z,w:q.w};show(w);
 }
 // Yaw, then pitch, then roll, the order both renderers use.
 function show(w){
  const [ax,ay,az]=turn(w.q,0,0,1),up=turn(w.q,0,1,0),right=turn(w.q,1,0,0);boxes=null;
  Object.assign(w.pose,{x:w.t.x,z:w.t.z,lift:w.t.y,yaw:Math.atan2(ax,az),pitch:-Math.asin(Math.max(-1,Math.min(1,ay))),roll:Math.atan2(right[1],up[1]),pivot:0});
 }
 // What the ground under and around it looks like, to notice when it changes.
 function feel(w){
  const soil=ground(),r=w.shape.radius;let sum=0;
  for(let x=-r;x<=r;x+=.5)for(let z=-r;z<=r;z+=.5)sum+=soil.height(w.t.x+x,w.t.z+z)*(1+.3*Math.sin(x*3+z*7));
  return sum;
 }
 // Ground dug away or piled up by somebody else.
 function wake(){
  let any=false;
  for(const w of list)if(w.quiet>=QUIET){
   const now=feel(w);w.felt??=now;if(Math.abs(now-w.felt)<.02)continue;
   w.quiet=0;w.mark=w.near=null;any=true;
  }
  return any;
 }
 // Put it just clear of whatever ground is there now.
 function settleOn(w){
  const soil=ground();let up=-Infinity;
  under(w,(i,j,u)=>{up=Math.max(up,soil.height(i*CELL,j*CELL)-u.y)});
  w.t.y+=up+.02;w.quiet=0;w.mark=w.near=null;show(w);
  if(w.body){w.body.setTranslation(w.t,true);w.body.setLinvel({x:0,y:0,z:0},true)}
 }
 // Footprints for everything that isn't on the physics engine.
 function outline(w){
  const {yaw}=w.pose,s=Math.sin(yaw),c=Math.cos(yaw);
  return w.shape.hulls.filter(h=>!h.wheel).map(({points})=>{
   let a=9,b=-9,d=9,e=-9,lo=9,hi=-9;
   for(const p of points){
    const [x,y,z]=turn(w.q,...p),l=x*c-z*s,f=x*s+z*c;
    a=Math.min(a,l);b=Math.max(b,l);d=Math.min(d,f);e=Math.max(e,f);lo=Math.min(lo,y);hi=Math.max(hi,y);
   }
   const l=(a+b)/2,f=(d+e)/2;
   return {of:w.of,wreck:true,x:w.t.x+l*c+f*s,z:w.t.z-l*s+f*c,yaw,w:(b-a)/2,d:(e-d)/2,lo:w.t.y+lo,hi:w.t.y+hi};
  });
 }
 // Would this spot be under a wreck?
 function overlaps(p,margin=.3){
  return wrecks.solids.some(b=>{
   const dx=p.x-b.x,dz=p.z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
   return Math.abs(dx*c-dz*s)<b.w+margin&&Math.abs(dx*s+dz*c)<b.d+margin;
  });
 }
 // What is against the bulldozer, counting a wreck pushed by a wreck.
 function load(){
  if(!physics||!pusher)return {count:0,tonnes:0};
  const seen=new Set([pusher]);let kg=0;
  for(const b of seen)for(const w of list)if(!seen.has(w.body)&&physics.gap(w.body,b,.1,b===pusher)<.08){seen.add(w.body);kg+=w.shape.mass}
  return {count:seen.size-1,tonnes:kg/1000};
 }
 return wrecks;
}

// The wrecks at Iron Ridge. They belong to the saved world, like the ground.
const key='thing/iron-ridge-wrecks';
const trial=[{type:'roofCar',variant:3,x:.2,z:10.7,yaw:1.9},{type:'smashedCar',variant:1,x:-5,z:6.8,yaw:.15},{type:'sideTruck',variant:0,x:9.4,z:1.4,yaw:.06}];
export function createRidgeWrecks(site,{blocks=[],around=()=>[]}={}){
 const wrecks=createWrecks(()=>site.soil);
 let soil=null,revision=-1,own=null,hosted=false,acc=0,since=0,wasMoving=false,loading=null,failed=false,stale=0,idle=0;
 const firm=(x,z)=>site.soil.height(x,z)-Math.min(.6,site.soil.looseHeight(x,z));
 const ridge={wrecks,tick,tryOut,remove,save,get here(){return wrecks.list.length>0},get moving(){return wrecks.moving},
  get load(){return wrecks.load},overlaps:wrecks.overlaps,
  // The bulldozer's world takes them over while it is running.
  riders:{join(p,b){drop();hosted=true;wrecks.join(p,b)},leave(){hosted=false;wrecks.leave()},before:wrecks.before,after:wrecks.after,get moving(){return wrecks.moving}}};
 ridge.ready=site.ready.then(async()=>{
  const {world}=site;
  try{await world.load([key])}catch{return}
  const saved=world.get(key)?.list?.filter?.(w=>wreckShapes[w?.type]&&number(w.variant)&&sane(w)&&upright(w.q));
  soil=site.soil;
  // One damaged wreck doesn't cost the others.
  if(!saved?.length)return;
  for(const w of saved)wrecks.add(w);
  publish();
 });
 function publish(){site.wrecks=ridge.here?{list:wrecks.list.map(drawn),get solids(){return wrecks.solids}}:null}
 // The same wreck in map coordinates, for both renderers.
 const drawn=w=>({type:w.type,variant:w.variant,get pose(){
  const p=w.seen??={};return Object.assign(p,w.pose,{x:w.pose.x+site.site.x,z:w.pose.z+site.site.z,grounded:true});
 }});
 function save(){
  since=0;if(site.world.failed)return;
  if(!ridge.here)return site.world.remove(key);
  site.world.set(key,{list:wrecks.list.map(({type,variant,t,q,quiet})=>({type,variant,...t,q,rest:quiet>=QUIET}))});
 }
 // Test only. In the game, wrecks are wherever the map and the player left them.
 function tryOut(){
  for(const w of trial){
   const shape=p=>{const probe=createWrecks(()=>site.soil);probe.add({...w,...p});return probe.solids.map(s=>({...s,lo:0,hi:3}))};
   const p=freeSpot(shape,w,[...around(),...wrecks.solids,...scenery(site.site)],{ok:q=>Math.abs(site.soil.height(q.x,q.z))<.05});
   if(p)wrecks.settleOn(wrecks.add({...w,...p}));
  }
  publish();save();
 }
 function remove(){wrecks.clear();publish();save()}
 function drop(){if(own){wrecks.leave();own.free();own=null}}
 function alone(){
  own=createPhysics();own.apron((site.soil.size-1)*site.soil.step/2,40);own.setGround(site.soil.size,site.soil.step,firm);
  for(const b of blocks)own.box(b.x,b.z,b.w,b.h,b.d,b.yaw);
  own.visit(around());wrecks.join(own);
 }
 function tick(dt){
  if(!ridge.here){soil=site.soil;return false}
  if(soil!==site.soil){
   // The ground was wiped. Set everything down on what is there now.
   soil=site.soil;revision=-1;wrecks.list.forEach(wrecks.settleOn);
  }
  const changed=revision!==soil.revision;
  if(changed){revision=soil.revision;wrecks.wake();if(own)stale||=STEP}
  const moving=wrecks.moving;
  if(moving&&!hosted&&!own){
   if(!loading&&!failed)loading=loadPhysics().then(()=>{if(!hosted&&!own)alone()}).catch(()=>{failed=true}).finally(()=>{loading=null});
  }
  if(own&&moving){
   const safe=wrecks.snapshot();
   try{
   idle=0;own.visit(around());acc+=dt;
   while(acc+1e-10>=STEP){
    acc-=STEP;if(wrecks.before(STEP))stale||=STEP;
    if(stale&&(stale+=STEP)>.15){stale=0;own.setGround(soil.size,soil.step,firm)}
    own.step();wrecks.after(STEP);
   }
   if(!wrecks.snapshot())throw Error('A wreck was lost');
   }catch(err){
    // Leave everything where it last was, at rest, and start afresh.
    trouble.note('The physics failed and was started again',err,JSON.stringify(safe?.map(s=>s.t)));
    acc=stale=0;const old=own;own=null;wrecks.leave();try{old.free()}catch{/* it is gone already */}
    if(safe)wrecks.restore(safe,true);
   }
   revision=soil.revision;
  }else if(own&&(idle+=dt)>2)drop();
  since+=dt;
  // While the bulldozer's world is running, it saves them with itself.
  if(moving&&!hosted&&since>1||wasMoving&&!moving){if(wrecks.ploughed){wrecks.ploughed=false;site.keep()}save()}
  wasMoving=moving;return moving;
 }
 return ridge;
}
