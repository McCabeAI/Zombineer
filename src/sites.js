// Ground work anywhere on the map. Iron Ridge keeps its own worksite, with the
// machines that stand there. Any other drawing becomes a project: one or more
// stations, each a worksite of its own that the same people work through one
// after the other. What they have changed is part of the land from then on.
//
// The town's list, the editor and the main loop talk to `crew`, which is
// whatever worksite has the job, so none of them needs to know where it is.
import {ridge,createWorksite} from './worksite.js';
import {nodeAt,NODE} from './world-save.js';
import {createSoil,REACH_MAX} from './soil.js';
import {grid,cellsFor} from './earthwork.js';
import {planShape} from './shape.js';
import {surroundings} from './map-solids.js';
import {createSiteWater} from './site-water.js';
import {land,shore} from './land.js';
import {actors} from './driver.js';
import {WALK} from './pace.js';
import {EDGE} from './tree-crew.js';
import {calm,changeAt,groundAt,live,nearWater,nodeIn,wading} from './lay.js';

const {abs,min,max,hypot,floor,ceil,round}=Math;
const KEY='work/project',POOLS='work/waters',NEAR=150;
const snap=v=>nodeAt(v)*NODE;
// Close enough to Camp to walk there and back in sight.
const camp=p=>hypot(p.x-EDGE.x,p.z-EDGE.z);

export function createSites(home=ridge){
 let project=null,now=null,busy=false;
 const queue=[],list=[],world=()=>home.world;
 const sites={home,list,queue,begin,cancel,goHome,flatten,survey,plan,sketch,tick,rest,near,show,ready:null,crew:null,
  get project(){return project},get busy(){return !!project||!!home.job&&!home.job.done}};

 // --- The ground before any work -------------------------------------------
 const walls=new Map();
 // What stands round here. Trees the crew has cut are gone.
 function around(x,z,reach=34){
  const key=x+','+z+','+reach;let w=walls.get(key);
  if(!w){w=surroundings({x,z},reach,{gone:p=>!!actors.cut?.(p)});walls.set(key,w);if(walls.size>8)walls.delete(walls.keys().next().value)}
  return w;
 }
 // Nobody digs the ground from under something, or out in deep water.
 const taken=(w,x,z)=>{const k=w.at(x,z);return k>=0&&w.berth[k]<.55};
 function soilAt(x,z,shut){
  const size=81,half=40,x0=nodeAt(x)-half,z0=nodeAt(z)-half,cut=new Float64Array(size*size),fill=new Float64Array(size*size);
  for(let j=0,n=0;j<size;j++)for(let i=0;i<size;i++,n++){const [c,f]=nodeIn(world(),x0+i,z0+j);cut[n]=c;fill[n]=f}
  return Object.assign(createSoil({cut,fill},{inner:0,lie:groundAt(x,z).lie,beyond:(u,v)=>changeAt(world(),x+u,z+v)}),{shut});
 }
 // A wide, read-only view of the ground to draw on, in metres about x,z.
 function sketch(p){
  const x=snap(p.x),z=snap(p.z),datum=land(x,z);
  let seen=-1;const known=new Map();
  // Asked for the same spots over and over while a finger is down.
  const height=(u,v)=>{
   if(seen!==sites.version){known.clear();seen=sites.version}
   const k=round(u*64)*1048576+round(v*64);let h=known.get(k);if(h===undefined)known.set(k,h=changeAt(world(),x+u,z+v));return h;
  };
  const shuts=new Map(),shut=(u,v)=>{const k=round(u*4)*65536+round(v*4);let t=shuts.get(k);if(t===undefined)shuts.set(k,t=hypot(x+u-home.x,z+v-home.z)<10||taken(around(snap32(x+u),snap32(z+v),44),x+u,z+v));return t};
  const loose=(u,v)=>nodeIn(world(),nodeAt(x+u),nodeAt(z+v))[1];
  const soil={step:NODE,size:81,inner:0,height,depth:(u,v)=>max(0,-height(u,v)),looseHeight:loose,looseKg:0,revision:1,lieAt:(u,v)=>land(x+u,z+v)-datum,
   shut};
  return {x,z,soil,open:true,parts:[]};
 }
 const snap32=v=>round(v/32)*32;

 // --- Cutting a drawing into stations --------------------------------------
 // `cells` holds marks {x,z,top} in metres about `at`. Each station is as far
 // as people can reach from one place.
 function survey(cells,at){
  const all=[...cells.values()].map(p=>({x:at.x+p.x,z:at.z+p.z,top:p.top}));if(!all.length)return [];
  const box=l=>{let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity;for(const p of l){a=min(a,p.x);b=max(b,p.x);c=min(c,p.z);d=max(d,p.z)}return {a,b,c,d,x:snap((a+b)/2),z:snap((c+d)/2)}};
  const reach=(o,l)=>l.every(p=>hypot(p.x-o.x,p.z-o.z)<=REACH_MAX-.05);
  // Where there is water on the move already, stay with it.
  const old=list.find(s=>s.water!==calm&&reach(s,all));if(old)return [{x:old.x,z:old.z,marks:all}];
  const whole=box(all);if(reach(whole,all))return [{x:whole.x,z:whole.z,marks:all}];
  const w=whole.b-whole.a,d=whole.d-whole.c,nx=ceil(w/10),nz=ceil(d/10),out=new Map();
  for(const p of all){const i=min(nx-1,floor((p.x-whole.a)/w*nx||0)),j=min(nz-1,floor((p.z-whole.c)/d*nz||0)),k=i+j*nx;if(!out.has(k))out.set(k,[]);out.get(k).push(p)}
  // From one end to the other, so they never walk far.
  const order=[...out.entries()].sort(([a],[b])=>{const ja=floor(a/nx),jb=floor(b/nx);return ja-jb||(ja%2?b%nx-a%nx:a%nx-b%nx)});
  return order.map(([,marks])=>{const b=box(marks);return {x:b.x,z:b.z,marks}});
 }
 const waysOf=st=>st.marks.length?waysFor(st):null;
 const local=(st,l=st.marks)=>cellsFor(l.map(p=>({x:round((p.x-st.x)/NODE)*NODE,z:round((p.z-st.z)/NODE)*NODE,top:p.top})),NODE);
 // Spots a pile or a pit may not use: things that stand here, deep water, and
 // every other mark of the same drawing.
 function shutFor(st,stations){
  const w=around(st.x,st.z),marks=new Set();
  for(const o of stations)if(o!==st)for(const p of o.marks)marks.add(grid(round((p.x-st.x)/NODE),round((p.z-st.z)/NODE)));
  return (u,v)=>taken(w,st.x+u,st.z+v)||wading(st.x+u,st.z+v)||marks.size>0&&marks.has(grid(round(u/NODE),round(v/NODE)));
 }
 // Where somebody can get to on foot from the work itself. A spot across the
 // river or behind a wall is no use to them, however close it is. Null when
 // there is no way in at all.
 const ways=new Map();
 function waysFor(st){
  const key=st.x+','+st.z+','+st.marks.length;let way=ways.get(key);
  if(way!==undefined&&way?.version===sites.version)return way;
  const w=around(st.x,st.z),half=66,n=2*half+1,step=.5,wet=shore(st.x,st.z).d<50,area=new Int16Array(n*n),sizes=[0],edge=[false],votes=[0];
  const ok=new Int8Array(n*n).fill(-1),free=(i,j)=>{
   const k=j*n+i;if(ok[k]<0){const x=st.x+(i-half)*step,z=st.z+(j-half)*step,c=w.at(x,z);ok[k]=+(c>=0&&w.berth[c]>=.42&&!(wet&&wading(x,z,changeAt(world(),x,z))))}
   return ok[k]>0;
  };
  // Spread out from every spot beside a mark.
  for(const m of st.marks){
   const i0=round((m.x-st.x)/step)+half,j0=round((m.z-st.z)/step)+half;
   for(let u=-2;u<3;u++)for(let v=-2;v<3;v++){
    const i=i0+u,j=j0+v;if(i<0||j<0||i>=n||j>=n||!free(i,j))continue;
    let id=area[j*n+i];
    if(!id){
     id=sizes.length;sizes.push(0);edge.push(false);votes.push(0);const open=[j*n+i];area[open[0]]=id;
     while(open.length){
      const k=open.pop(),a=k%n,b=(k-a)/n;sizes[id]++;if(!a||!b||a===n-1||b===n-1)edge[id]=true;
      for(const [c,d] of [[a+1,b],[a-1,b],[a,b+1],[a,b-1]])if(c>=0&&d>=0&&c<n&&d<n&&!area[d*n+c]&&free(c,d)){area[d*n+c]=id;open.push(d*n+c)}
     }
    }
    votes[id]++;
   }
  }
  let best=0;for(let i=1;i<sizes.length;i++)if(edge[i]&&(!best||votes[i]>votes[best]))best=i;
  const open=(u,v)=>{const i=round(u/step)+half,j=round(v/step)+half;return i<0||j<0||i>=n||j>=n||area[j*n+i]===best};
  // The spot they can reach that is closest to the one asked for.
  const nearest=p=>{
   let q=null,least=Infinity;
   for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++)if(area[k]===best){const u=(i-half)*step,v=(j-half)*step,d=(u-p.x)**2+(v-p.z)**2;if(d<least){least=d;q={x:u,z:v}}}
   return q;
  };
  way=best?{open,nearest,version:sites.version}:null;ways.set(key,way);if(ways.size>12)ways.delete(ways.keys().next().value);return way;
 }
 // What a station takes. Worked out again when its turn comes, because the
 // ones before it may have spilled onto it.
 function planAt(st,stations,{bank=null,slopes=[],tools='shovels'}={},soil=null){
  const way=waysFor(st);if(!way)return {points:[],kg:0,error:'Nobody can walk in there'};
  const block=shutFor(st,stations),shut=(u,v)=>block(u,v)||!way.open(u,v);soil??=soilAt(st.x,st.z,shut);
  return planShape(soil,local(st),{bank,tools,slopes,busy:p=>shut(p.x,p.z)});
 }
 // The whole drawing: one plan, or the sum of several.
 function plan(stations,options){
  const plans=stations.map(st=>planAt(st,stations,options));
  if(plans.length===1)return plans[0];
  const real=plans.filter(p=>p.crew),bad=plans.find(p=>p.error&&!/already/i.test(p.error));
  if(bad)return {points:[],kg:0,error:bad.error};
  if(!real.length)return plans[0];
  const sum=k=>real.reduce((n,p)=>n+p[k],0);
  return {...summary(real),points:real.flatMap(p=>p.points),kg:sum('kg'),stations:real.length,
   crew:{name:real[0].crew.name,workers:max(...real.map(p=>p.crew.workers)),minutes:real.reduce((n,p)=>n+p.crew.minutes,0)}};
 }
 const summary=l=>({raise:l.every(p=>p.raise),level:max(...l.map(p=>p.level??0)),sloped:l.some(p=>p.sloped||p.cuts)||new Set(l.map(p=>!!p.raise)).size>1,even:true});

 // --- Doing the work --------------------------------------------------------
 function near(x,z,r=100){return list.filter(s=>abs(s.x-x)<r&&abs(s.z-z)<r)}
 function siteAt(st,stations){
  const block=shutFor(st,stations),way=st.marks.length?waysFor(st):null,shut=way?(u,v)=>block(u,v)||!way.open(u,v):block,had=list.find(s=>s.x===st.x&&s.z===st.z);
  if(had){had.soil.shut=shut;return had}
  const water=nearWater(st.x,st.z)?createSiteWater(st):calm;
  const s=createWorksite(Promise.resolve(world().failed?null:true),{x:st.x,z:st.z,world:world(),water,walls:around(st.x,st.z),shut,open:(u,v)=>waysOf(st)?.open(u,v)??true,gate:()=>gate(st)});
  s.managed=home.managed;s.saved=()=>{for(const o of list)if(o!==s&&abs(o.x-s.x)<20.5&&abs(o.z-s.z)<20.5)o.reread();sites.version++};list.push(s);live.unshift({get x(){return s.x},get z(){return s.z},get soil(){return s.soil},site:s});show();
  return s;
 }
 // People come from Camp, along the last stretch of the way.
 function gate(st){
  const d=camp(st),k=d<33?1:(d<NEAR?32:24)/d,p={x:(EDGE.x-st.x)*k,z:(EDGE.z-st.z)*k};
  return waysOf(st)?.nearest(p)??p;
 }
 // Put the ground back the way the map made it.
 function flatten(stations){
  for(const st of stations){const s=siteAt(st,[]);s.job=s.plan=null;s.reset()}
  sites.version++;save();
 }
 function begin({stations,options,bank,plan}){
  const p={stations,plan,options:{tools:options?.tools??'shovels',slopes:options?.slopes??[]},bank:bank??null,index:0,moved:0,minutes:0};
  for(const st of stations)st.kg=planAt(st,stations,p.options).kg;
  p.kg=stations.reduce((n,s)=>n+s.kg,0);
  if(sites.busy){queue.push(p);save();return false}
  start(p);return true;
 }
 // Anyone at the last dig walks over. From further off they make a trip of it.
 function start(p){
  const from=now??home,to=p.stations[0],gap=hypot(from.x-to.x,from.z-to.z),close=gap<NEAR&&(!now||from.job?.done!==false);
  const people=now&&close?now.hand():[];
  const was=crew.place;project=p;p.token={};p.id=to.x+','+to.z;if(close&&now)sites.moved?.(was,p.id);now=null;crew.last=null;open(people);
 }
 // Back to the machines.
 function goHome(){now=null}
 // The next station that still needs something done.
 async function open(people=[],speed=1){
  const p=project;busy=true;
  while(p===project&&p.index<p.stations.length){
   const st=p.stations[p.index],s=siteAt(st,p.stations);await s.ready;
   if(p!==project)break;
   s.managed=home.managed;
   if(s.job&&!s.job.done){now=s;s.place=p.id;break}
   const plan=planAt(st,p.stations,{...p.options,bank:p.stations.length===1?p.bank:null},s.soil);
   if(plan.crew&&!plan.error){
    s.carried.push(...people.map(q=>({x:q.x-s.x,z:q.z-s.z,yaw:q.yaw})));
    plan.ft??=3;s.begin(plan);if(s.managed&&people.length)s.staff(people.length);s.setSpeed(speed);now=s;s.place=p.id;break;
   }
   if(plan.error&&!/already/i.test(plan.error))p.note=plan.error;
   p.index++;
  }
  if(p===project&&p.index>=p.stations.length){project=null;now??=null}
  busy=false;save();show();
 }
 // One station is done. Whoever is there walks over to the next.
 function follow(){
  if(!project||busy||!now?.job?.done)return;
  const s=now,p=project;p.moved+=s.job.moved;if(s.job.note)p.note=s.job.note;
  if(s.job.stopped||p.index+1>=p.stations.length){p.done=true;project=null;crew.last={plan:crew.plan,job:s.job,project:p};save();return}
  p.index++;const people=s.hand();open(people,s.speed);
 }
 function cancel(p){const i=queue.indexOf(p);if(i>=0){queue.splice(i,1);save()}}
 function save(){
  const w=world();if(w.failed)return;
  const strip=p=>({stations:p.stations.map(s=>({x:s.x,z:s.z,kg:s.kg,marks:s.marks.map(({x,z,top})=>[x,z,top])})),options:p.options,bank:p.bank,index:p.index,moved:p.moved,kg:p.kg});
  if(project||queue.length)w.set(KEY,{now:project&&strip(project),next:queue.map(strip)});else if(w.get(KEY))w.remove(KEY);
  const pools=list.filter(s=>s.water!==calm&&s.soil.revision>0).map(s=>[s.x,s.z]);
  if(pools.length||w.get(POOLS))w.set(POOLS,pools);
 }
 const ok=Number.isFinite,whole=p=>p&&Array.isArray(p.stations)&&p.stations.length&&p.stations.every(s=>ok(s.x)&&ok(s.z)&&Array.isArray(s.marks)&&s.marks.every(m=>m.length===3&&m.every(ok)))&&ok(p.index)&&ok(p.moved)&&ok(p.kg);
 const unpack=p=>({...p,token:{},id:p.stations[0].x+','+p.stations[0].z,stations:p.stations.map(s=>({...s,marks:s.marks.map(([x,z,top])=>({x,z,top}))}))});
 let awake=false;
 sites.ready=home.ready.then(async()=>{
  awake=true;
  try{
   await world().load([KEY,POOLS]);
   const r=world().get(KEY),pools=world().get(POOLS);
   for(const q of r?.next??[])if(whole(q))queue.push(unpack(q));
   if(Array.isArray(pools))sites.pools=pools.filter(p=>p?.length===2&&p.every(ok)).map(([x,z])=>({x,z}));
   if(whole(r?.now)){project=unpack(r.now);await load(project.stations[project.index]??project.stations[0]);await open()}
  }catch(err){console.warn('The digs could not be restored',err)}
 });
 sites.pools=[];
 // Changed ground round a place, from the save.
 const asked=new Set();
 function load({x,z},r=60){
  if(!awake)return null;
  const x0=nodeAt(x-r),z0=nodeAt(z-r),keys=world().groundKeys(x0,z0,nodeAt(2*r)).filter(k=>!asked.has(k));
  if(!keys.length)return null;
  for(const k of keys)asked.add(k);
  return world().load(keys).then(()=>{sites.version++;return true}).catch(()=>false);
 }
 sites.version=0;sites.load=load;
 // Water that was left standing starts again when somebody comes to look.
 function visit({x,z}){
  for(const p of [...sites.pools])if(abs(p.x-x)<160&&abs(p.z-z)<160){
   sites.pools.splice(sites.pools.indexOf(p),1);if(list.some(s=>s.x===p.x&&s.z===p.z))continue;
   load(p)?.then(()=>siteAt({...p,marks:[]},[]))??siteAt({...p,marks:[]},[]);return;
  }
 }
 sites.visit=visit;
 function show(){actors.digs=list.map(s=>s.site)}
 function tick(dt,budget,view){
  let moving=home.tick(dt,budget);
  for(const s of list){if(view)s.watched=abs(s.x-view.cam.x)<view.w/view.cam.zoom&&abs(s.z-view.cam.z)<1.6*view.h/view.cam.zoom;if(s.tick(dt,budget))moving=true}
  follow();
  if(!sites.busy&&queue.length&&!busy){start(queue.shift());save()}
  // Ground nobody is working on needs no worksite of its own.
  for(const s of [...list])if(s!==now&&!busy&&s.water===calm&&s.empty||s===now&&!project&&s.empty){
   if(s===now)now=null;if(s.water!==calm)continue;
   s.keep();list.splice(list.indexOf(s),1);live.splice(live.findIndex(l=>l.site===s),1);sites.version++;show();
  }
  return moving;
 }
 function rest(){home.rest();for(const s of list)s.rest()}

 // --- The crew, wherever it is ----------------------------------------------
 const at=()=>now??home;
 // A job whose next station is still being got ready.
 const between=()=>!!project&&!now,idle={done:false,stopped:false,paused:false,note:'',workers:[],moved:0,progress:0};
 // The pickup only ever stands at Iron Ridge. People on foot can be anywhere.
 const pickup={get here(){return home.pickup.here},get pose(){return home.pickup.pose},get phase(){return home.pickup.phase},get save(){return home.pickup.save},
  get moving(){return home.pickup.moving||list.some(s=>s.pickup.moving)},get people(){return at().pickup.people},
  arrive:ids=>now?ids.forEach(id=>now.pickup.enter(id)):home.pickup.arrive(ids),enter:id=>at().pickup.enter(id),park:()=>home.pickup.park(),restore:r=>home.pickup.restore(r),
  advance(dt,heard){let on=home.pickup.advance(dt,heard);for(const s of list)if(s.pickup.advance(dt,heard))on=true;return on}};
 const crew=sites.crew={last:null,
  get away(){return !!now},get worksite(){return at()},get site(){return at().site},get soil(){return at().soil},
  // One plan from the first station to the last, so the list sees one job.
  get plan(){
   if(!now&&!project)return home.plan;
   const p=project??crew.last?.project;if(!p)return now.plan;
   const t=p.token;return Object.assign(t,{raise:now?.plan?.raise,level:now?.plan?.level,sloped:now?.plan?.sloped,cuts:now?.plan?.cuts,points:now?.plan?.points??[],to:now?.plan?.to,center:now?.plan?.center,kg:max(1,p.kg),crew:now?.plan?.crew??p.plan?.crew??{name:'Shovels',workers:2,minutes:1}});
  },
  get job(){
   if(between())return {...idle,moved:project.moved,progress:project.moved/max(1,project.kg)};
   if(!now)return home.job;const j=now.job;if(!j)return null;
   if(!project)return j;
   const p=project;
   return {get done(){return false},get stopped(){return j.stopped},get paused(){return j.paused},get note(){return j.note},workers:j.workers,machine:j.machine,packers:j.packers,
    get moved(){return min(p.kg,p.moved+j.moved)},get progress(){return min(1,(p.moved+j.moved)/max(1,p.kg))}};
  },
  get present(){return between()?0:at().present},get tied(){return between()?0:at().tied},get people(){return at().people},get held(){return at().held},get boarding(){return at().boarding},
  get minutesLeft(){
   if(between())return 0;if(!now)return home.minutesLeft;const p=project,left=now.minutesLeft;if(!p)return left;
   const rest=p.stations.slice(p.index+1).reduce((n,s)=>n+s.kg,0),rate=now.plan?.crew?.minutes/max(1,now.plan?.kg);return left+rest*(rate||0);
  },
  staff:n=>between()?0:at().staff(n),
  // The player is done looking at a job that is over.
  clear(){const s=at();if(!project&&s.job?.done)s.job=s.plan=null;if(!project)crew.last=null},leave:(id,ride)=>at().leave(id,now?false:ride),pickup,
  get speed(){return at().speed},setSpeed:n=>at().setSpeed(n),stop:()=>at().stop(),pause:()=>at().pause(),
  get saving(){return home.saving},get water(){return at().water},get space(){return at().space},
  // Seconds on foot from Camp. None when people simply walk over.
  get trip(){if(!now)return undefined;const d=camp(now);return d<NEAR?0:min(30,d/WALK)},
  // Nobody takes the pickup where it has no road and nowhere to stop.
  get drives(){return !now},
  // Seconds back to Camp when it is within sight.
  get near(){return now&&camp(now)<NEAR?max(1,camp(now)/WALK):1},sites,
  get place(){return project?.id??now?.place??'ridge'},
  // Somebody leaves a dig that is over. True when they ride.
  desert(place,id,ride){const s=place==='ridge'?home:list.find(s=>s.place===place);return s?s.leave(id,ride&&s===home):false},
  get managed(){return home.managed},set managed(v){home.managed=v;for(const s of list)s.managed=v}};
 return sites;
}
export const sites=createSites();
export const crew=sites.crew;
