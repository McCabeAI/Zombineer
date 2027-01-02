// Ground work anywhere on the map. Iron Ridge keeps its own worksite, with the
// machines that stand there. Any other drawing becomes a project: one or more
// stations, each a worksite of its own that the same people work through one
// after the other. What they have changed is part of the land from then on.
//
// The town's list, the editor and the main loop talk to `crew`, which is
// whatever worksite has the job, so none of them needs to know where it is.
import {ridge,createWorksite,speeds} from './worksite.js';
import {nodeAt,NODE} from './world-save.js';
import {createSoil,REACH_MAX,BUCKET_KG} from './soil.js';
import {createHauler,heapRadius} from './hauler.js';
import {grid,cellsFor} from './earthwork.js';
import {planShape} from './shape.js';
import {survey as look} from './map-solids.js';
import {createWaters} from './waters.js';
import {createTrips} from './digger-trips.js';
import {TRACK_YAW} from './digger.js';
import {land,shore} from './land.js';
import {actors} from './driver.js';
import {depth,heapAt,left,vehicle} from './solids.js';
import {truckHome} from './dig-site.js';
import {vehicleSizes} from './fleet.js';
import {WALK} from './pace.js';
import {EDGE} from './tree-crew.js';
import {createWood,assuming,all as bare,only,suppose,supposing,treesNear,girth,loose,weigh,STACK,PILE} from './wood.js';
import {createDozerTrips,CLOCK} from './dozer-trips.js';
import {createRover} from './rover.js';
import {clearingMinutes,planClearing} from './clearing.js';
import {calm,changeAt,groundAt,live,nodeIn} from './lay.js';

const {abs,min,max,hypot,floor,ceil,round}=Math;
// How much room the parked excavator takes, whichever way it faces.
// Firm ground in kg per cubic metre, and a job too small to explain.
const DENSE=1600,LEAST=4000;
// Half the room the dump truck needs on its way.
const LANE=2.1;
const KEY='work/project',NEAR=150,PARKED=2.6;
const snap=v=>nodeAt(v)*NODE;
// Close enough to Camp to walk there and back in sight.
const camp=p=>hypot(p.x-EDGE.x,p.z-EDGE.z);

export function createSites(home=ridge){
 let project=null,now=null,busy=false;
 const queue=[],list=[],world=()=>home.world;
 const waters=createWaters(()=>home.world),digger=createTrips(home,()=>home.world),wood=createWood(()=>home.world),dozer=createDozerTrips(home,()=>home.world);
 const rover=createRover(digger,()=>home.world,(x,z)=>changeAt(home.world,x,z),()=>{depart();home.away=true});
 // The machine that clears the trees here.
 const clearer=()=>now?.job?.clearing&&now.job.by==='arm'?rover:dozer;
 // Seconds until the bulldozer is back, once Iron Ridge wants it.
 let back=0;
 // Seconds until the excavator is back at Iron Ridge, once it is wanted there.
 let due=0,owed=0,crawl=null,stood=0,off=null;
 const sites={home,list,queue,wood,dozer,rover,change:(x,z)=>changeAt(home.world,x,z),waters,digger,hauler:null,kept:null,begin,cancel,goHome,flatten,survey,surveying,machine,plan,quoting,sketch,tick,rest,near,show,ready:null,crew:null,
  get project(){return project},get busy(){return !!project||!!home.job&&!home.job.done}};

 // --- The ground before any work -------------------------------------------
 const walls=new Map();
 // Long work is written to stop every so often, so that a frame never waits
 // for all of it. This does it in one go.
 const drain=work=>{for(;;){const {done,value}=work.next();if(done)return value}};
 // What stands round here. Trees the crew has cut are gone. The excavator is
 // in the way of everybody but itself.
 function around(...spot){return drain(looking(...spot))}
 function* looking(x,z,reach=34,own=false){
  const d=digger.at,parked=!own&&d&&!(d.x===x&&d.z===z)&&hypot(d.x-x,d.z-z)<reach*1.5+4;
  const cars=left(x,z,reach*1.5+8).map(([car,p])=>({x:p.x,z:p.z,yaw:p.yaw,w:vehicleSizes[car.type][0]/2,d:vehicleSizes[car.type][1]/2}));
  const t=!project&&sites.hauler?.at,lorry=t&&hypot(t.x-x,t.z-z)<reach*1.5+6?t:null;
  const pile=wood.piles.filter(p=>hypot(p.x-x,p.z-z)<reach*1.5+4),b=dozer.at,left_=b&&hypot(b.x-x,b.z-z)<reach*1.5+4&&!now?.job?.clearing;
  const key=wood.version+assuming()+','+x+','+z+','+reach+(lorry?',t'+lorry.x+','+lorry.z:'')+(left_?','+b.x+','+b.z:'')+(parked?','+d.x+','+d.z:'')+cars.map(c=>','+c.x+','+c.z).join('');let w=walls.get(key);
  if(!w){w=yield* look({x,z},reach,{wade:true,extra:[...cars,...lorry?[{x:lorry.x,z:lorry.z,yaw:lorry.yaw,w:1.4,d:3.9}]:[],...pile.map(p=>({x:p.x,z:p.z,yaw:p.yaw,...PILE})),...left_?[{x:b.x,z:b.z,r:2.9}]:[],...parked?[{x:d.x,z:d.z,r:PARKED}]:[]],gone:p=>!!actors.cut?.(p)||!!actors.gone?.(p)});walls.set(key,w);if(walls.size>8)walls.delete(walls.keys().next().value)}
  return w;
 }
 // Nobody digs the ground from under something, or out in deep water.
 // A parked pickup and a full rack count, and those come and go.
 const taken=(w,x,z)=>{if(actors.parked?.(x,z))return true;const k=w.at(x,z);return k>=0&&w.berth[k]<.55};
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
  const shuts=new Map(),shut=(u,v)=>{const k=round(u*4)*65536+round(v*4);let t=shuts.get(k);if(t===undefined)shuts.set(k,t=hypot(x+u-home.x,z+v-home.z)<10||waters.wet(x+u,z+v,0)||taken(suppose(bare,()=>around(snap32(x+u),snap32(z+v),44)),x+u,z+v));return t};
  const loose=(u,v)=>nodeIn(world(),nodeAt(x+u),nodeAt(z+v))[1];
  const soil={step:NODE,size:81,inner:0,height,depth:(u,v)=>max(0,-height(u,v)),looseHeight:loose,looseKg:0,revision:1,lieAt:(u,v)=>land(x+u,z+v)-datum,
   shut};
  return {x,z,soil,open:true,parts:[]};
 }
 const snap32=v=>round(v/32)*32;

 // --- Cutting a drawing into stations --------------------------------------
 // `cells` holds marks {x,z,top} in metres about `at`. Each station is as far
 // as people can reach from one place. Where the excavator would be done
 // sooner, the drive included, it gets one station of its own.
 // Trees are no reason to say no. What has to go goes first. See below.
 function survey(cells,at,options){return drain(surveying(cells,at,options))}
 // The same in small pieces, one plan at a time. Ends with the stations.
 function* laying(cells,at,options){
  const all=[...cells.values()].map(p=>({x:at.x+p.x,z:at.z+p.z,top:p.top}));if(!all.length)return [];
  const reach=(o,l)=>l.every(p=>hypot(p.x-o.x,p.z-o.z)<=REACH_MAX-.05);
  if(options?.tools==='all'){const rig=yield* rigFor(all,at,options);if(rig)return rig}
  const old=list.find(s=>s===now&&!s.rigged&&reach(s,all));if(old)return yield* roomy([{x:old.x,z:old.z,marks:all}]);
  const mid=box(all);if(reach(mid,all))return yield* roomy([{x:mid.x,z:mid.z,marks:all}]);
  const w=mid.b-mid.a,d=mid.d-mid.c,nx=ceil(w/10),nz=ceil(d/10),out=new Map();
  for(const p of all){const i=min(nx-1,floor((p.x-mid.a)/w*nx||0)),j=min(nz-1,floor((p.z-mid.c)/d*nz||0)),k=i+j*nx;if(!out.has(k))out.set(k,[]);out.get(k).push(p)}
  // From one end to the other, so they never walk far.
  const order=[...out.entries()].sort(([a],[b])=>{const ja=floor(a/nx),jb=floor(b/nx);return ja-jb||(ja%2?b%nx-a%nx:a%nx-b%nx)});
  return yield* roomy(order.map(([,marks])=>{const b=box(marks);return {x:b.x,z:b.z,marks}}));
 }
 const box=l=>{let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity;for(const p of l){a=min(a,p.x);b=max(b,p.x);c=min(c,p.z);d=max(d,p.z)}return {a,b,c,d,x:snap((a+b)/2),z:snap((c+d)/2)}};
 const tight=e=>/No room|more dirt than/.test(e??'');
 const halves=st=>{const {a,b,c,d}=box(st.marks),wide=b-a>=d-c,mid=wide?(a+b)/2:(c+d)/2,l=[[],[]];for(const p of st.marks)l[(wide?p.x:p.z)>mid?1:0].push(p);
  return l.filter(l=>l.length).map(marks=>{const q=box(marks);return {x:q.x,z:q.z,marks,cut:(st.cut??0)+1,close:st.close}})};
 // A piece with nowhere to put its dirt, or too little to take, is done in
 // smaller ones from more spots. Each remembers its pile, so that the next
 // one goes somewhere else.
 function* roomy(stations){
  let best=yield* pieces(stations,stations);
  // Whoever found no room chooses first the next time. After that, piles may
  // run into each other at the foot.
  for(let n=0;n<3&&best.some(st=>st.stuck)&&best.length>1;n++){
   const again=yield* pieces([...best.filter(st=>st.stuck),...best.filter(st=>!st.stuck)].map(({x,z,marks,cut})=>({x,z,marks,cut,close:n>0})),best);
   if(again.filter(st=>st.stuck).length<=best.filter(st=>st.stuck).length)best=again;else break;
  }
  // Cutting it up was no help, so leave it whole and say so.
  return best.length>stations.length&&best.some(st=>st.stuck)?stations:best;
 }
 function* pieces(stations,order){
  const out=[],due=[...stations];let tries=0;
  while(due.length){
   const st=due.shift(),p=yield* planning(st,[...out,st,...due]);yield;
   if(stations.length===1&&st===stations[0])made.set(st,{p,tools:'shovels',version:sites.version});
   if(tight(p.error)&&(st.cut??0)<3&&st.marks.length>24&&tries++<24){due.unshift(...halves(st));continue}
   st.stuck=tight(p.error);st.piles=pilesOf(st,p);out.push(st);made.set(st,{p,tools:'shovels',version:sites.version});
  }
  // They still work from one end to the other.
  const turn=st=>{const i=order.findIndex(o=>o.marks.includes(st.marks[0]));return i<0?order.length:i};
  return out.map(st=>[turn(st),st]).sort(([a],[b])=>a-b).map(([,st])=>st);
 }
 // Plans just made, so that the same one is not worked out twice.
 const made=new WeakMap();
 const pilesOf=(st,p)=>[...p.to&&!p.even?[{...p.to,r:p.radius}]:[],...p.source?.pits??[]].map(q=>({x:st.x+q.x,z:st.z+q.z,r:q.r}));
 const waysOf=st=>st.clear?suppose(only(st.clear.trees),()=>waysFor({...st,marks:st.clear.trees})):st.marks.length?waysFor(st):null;
 const seen={walls:(x,z)=>around(snap32(x),snap32(z),44,true),wet:(x,z,up)=>waters.wet(x,z,up),change:(x,z)=>changeAt(world(),x,z)};
 // `kept` is what keeps the excavator away from the last drawing it was asked
 // about, and about how long the job would be with it. Null when it comes, or
 // when the drawing is too small for it to matter.
 function* rigFor(all,at,{bank,slopes=[]}){
  sites.kept=null;
  // Too small to be worth a thought.
  if(all.length<24)return null;
  const weigh=l=>l.reduce((n,p)=>n+max(0,changeAt(world(),p.x,p.z)-p.top),0)*NODE**2*DENSE,mass=weigh(all);
  const travel=digger.minutes(all[0]),alone=1+mass*.0165,best=travel+16+mass/BUCKET_KG*.5;
  const keep=why=>{if(mass>LEAST&&best<alone*.8)sites.kept={why,minutes:best};return null};
  // At Camp it would be among the houses.
  if(hypot(all[0].x,all[0].z)<45)return keep('camp');
  let laid=0;
  const beside=yield* digger.rounds(all,seen,function*(stations){
   let minutes=travel,hands=0;laid++;
   for(const st of stations){
    const shift=q=>q&&{...q,x:q.x+at.x-st.x,z:q.z+at.z-st.z},one=stations.length===1;
    const p=yield* planning(st,stations,{tools:'digger',bank:one&&bank?shift(bank):null,slopes:one?slopes.map(s=>({...s,a:shift(s.a),b:shift(s.b)})):[]});
    if(p.error||p.crew?.name!=='Excavator'&&p.kg>400)return null;
    yield;
    // The next piles have to go where this one isn't.
    st.piles=pilesOf(st,p);if(!bank&&!slopes.length)made.set(st,{p,tools:'digger',version:sites.version});
    minutes+=p.crew.minutes;
    // What two people with shovels would take, near enough.
    hands+=1+p.kg*(p.steep?.0205:.0165);
   }
   if(minutes>hands*.95)return null;
   stations[0].travel=travel;return stations;
  });
  if(beside)return beside;
  if(!laid)return keep('stand');
  // No room to pile it all within reach of the arm. The dump truck takes it.
  // Not for raised ground, which needs its dirt from somewhere.
  if(slopes.length||all.some(p=>p.top>changeAt(world(),p.x,p.z)+.005)||mass<LEAST)return keep('dirt');
  let tries=0,land=null;
  const b=box(all),{hauler}=sites,tried=hauler.effort;
  land=yield* hauler.ground({x:b.x,z:b.z});yield;
  const carted=yield* digger.rounds(all,seen,function*(stations){
   if(tries++>5||hauler.effort-tried>70)return null;
   const lay=yield* hauler.lay(stations,stations.map(s=>weigh(s.marks)),land);if(!lay)return null;
   let minutes=travel;
   for(const [i,st] of stations.entries()){
    st.truck={...lay.stops[i],minutes:lay.minutes/lay.trips};
    const p=yield* planning(st,stations,{tools:'digger'});yield;
    if(p.error||!p.haul)return null;
    st.piles=[];made.set(st,{p,tools:'digger',version:sites.version});minutes+=p.crew.minutes;
   }
   if(minutes>alone*.95)return null;
   stations[0].heaps=lay.heaps;stations[0].lanes=lay.lanes;stations[0].travel=travel;return stations;
  },hauler.access(land));
  return carted??keep('truck');
 }
 // The same search for the excavator, in small pieces. Ends with its stations.
 function* machine(cells,at,options){
  const asis=yield* reachable(cells,at,options),{kept}=sites;if(asis)return asis;
  const pts=[...cells.values()].map(p=>({x:at.x+p.x,z:at.z+p.z})),mid=pts.length?box(pts):null;
  if(!mid||!treesNear(mid.x,mid.z,34+hypot(mid.b-mid.a,mid.d-mid.c)/2).length)return null;
  const stations=yield* supposing(bare,reachable(cells,at,options)),made=stations&&(yield* opened(stations,{...options,tools:'all'}));
  // What keeps it away is what is there now, trees and all.
  sites.kept=made?null:kept;return made;
 }
 function reachable(cells,at,options){return rigFor([...cells.values()].map(p=>({x:at.x+p.x,z:at.z+p.z,top:p.top})),at,options)}
 const local=(st,l=st.marks)=>cellsFor(l.map(p=>({x:round((p.x-st.x)/NODE)*NODE,z:round((p.z-st.z)/NODE)*NODE,top:p.top})),NODE);
 // Spots a pile or a pit may not use: things that stand here, deep water, and
 // every other mark of the same drawing.
 function shutFor(st,stations){
  const w=around(st.x,st.z,34,!!st.rig),marks=new Set();
  for(const o of stations)if(o!==st)for(const p of o.marks)marks.add(grid(round((p.x-st.x)/NODE),round((p.z-st.z)/NODE)));
  // Nor where the excavator will stand for the rest of it.
  const posts=st.rig?stations.filter(o=>o!==st&&o.rig):[];
  const heaps=stations.flatMap(o=>o!==st&&o.piles||[]);
 // And the arm keeps clear of what stands round it.
  const {arc}=st,out=(u,v)=>{if(!arc||arc.to>=4||hypot(u,v)<2.9)return false;const a=Math.atan2(u,v)-arc.mid,b=Math.atan2(Math.sin(a),Math.cos(a));return b<arc.from||b>arc.to};
  return (u,v)=>out(u,v)||posts.some(o=>hypot(st.x+u-o.x,st.z+v-o.z)<3)||heaps.some(o=>hypot(st.x+u-o.x,st.z+v-o.z)<o.r*(st.close?.6:1))||taken(w,st.x+u,st.z+v)||waters.wet(st.x+u,st.z+v)||marks.size>0&&marks.has(grid(round(u/NODE),round(v/NODE)));
 }
 // Where somebody can get to on foot from the work itself. A spot across the
 // river or behind a wall is no use to them, however close it is. Null when
 // there is no way in at all.
 const ways=new Map();
 function waysFor(st){return drain(finding(st))}
 function* finding(st){
  const key=[st.x,st.z,st.marks.length,digger.at?.x,digger.at?.z,wood.version,assuming()].join();let way=ways.get(key);
  // Only digging by the river changes where people can stand.
  if(way&&(!way.wet||sites.version-way.version<16))return way;
  const w=yield* looking(st.x,st.z,34,!!st.rig),half=66,n=2*half+1,step=.5,wet=shore(st.x,st.z).d<50,area=new Int16Array(n*n),sizes=[0],edge=[false],votes=[0];
  const ok=new Int8Array(n*n).fill(-1),free=(i,j)=>{
   const k=j*n+i;if(ok[k]<0){const x=st.x+(i-half)*step,z=st.z+(j-half)*step,c=w.at(x,z);ok[k]=+(c>=0&&w.berth[c]>=.42&&!(wet&&waters.wet(x,z,changeAt(world(),x,z))))}
   return ok[k]>0;
  };
  // Spread out from every spot beside a mark.
  let steps=0;
  for(const m of st.marks){
   const i0=round((m.x-st.x)/step)+half,j0=round((m.z-st.z)/step)+half;
   for(let u=-2;u<3;u++)for(let v=-2;v<3;v++){
    const i=i0+u,j=j0+v;if(i<0||j<0||i>=n||j>=n||!free(i,j))continue;
    let id=area[j*n+i];
    if(!id){
     id=sizes.length;sizes.push(0);edge.push(false);votes.push(0);const open=[j*n+i];area[open[0]]=id;
     while(open.length){
      if(++steps%700===0)yield;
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
   for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++)if(area[k]===best){const u=(i-half)*step,v=(j-half)*step,d=(u-p.x)**2+(v-p.z)**2;if(d<least&&abs(changeAt(world(),st.x+u,st.z+v))<.4){least=d;q={x:u,z:v}}}
   return q;
  };
  way=best?{open,nearest,wet,version:sites.version}:null;ways.set(key,way);if(ways.size>12)ways.delete(ways.keys().next().value);return way;
 }

 // --- The dump truck ---------------------------------------------------------
 sites.hauler=createHauler({world,gone:p=>!!actors.cut?.(p)||!!actors.gone?.(p),change:(x,z)=>changeAt(world(),x,z),wet:(x,z,up)=>waters.wet(x,z,up),draw:()=>{home.truckOut=!!sites.hauler?.out;show()},
  home:{get place(){return {x:home.x,z:home.z}},parked:()=>home.truck?null:{x:home.x+truckHome.x,z:home.z+truckHome.z,yaw:truckHome.yaw}},
  // What the map doesn't know of.
  extra(mid,reach){
   const list=left(mid.x,mid.z,reach*1.5+8).map(([car,p])=>({x:p.x,z:p.z,yaw:p.yaw,w:vehicleSizes[car.type][0]/2,d:vehicleSizes[car.type][1]/2}));
   if(hypot(home.x-mid.x,home.z-mid.z)<reach*1.5+20){const h=heapAt(home.heap.kg),m=home.machine?.pose;list.push({x:home.x,z:home.z,r:9.6},{x:home.x+h.x,z:home.z+h.z,r:max(.5,h.r)});if(m)list.push({x:m.x,z:m.z,r:2.9})}
   const at=pickup.pose&&pickup.place;if(at)list.push({...at,yaw:pickup.pose.yaw,w:1.1,d:2.9});
   for(const p of wood.piles)if(hypot(p.x-mid.x,p.z-mid.z)<reach*1.5+8)list.push({x:p.x,z:p.z,yaw:p.yaw,...PILE});
   const b=dozer.at;if(b&&!now?.job?.clearing&&hypot(b.x-mid.x,b.z-mid.z)<reach*1.5+8)list.push({x:b.x,z:b.z,r:2.9});
   return list;
  },
  // Its dirt is part of the land from then on, like any other.
  dump(heap,kg,last){
   const s=siteAt({x:heap.x,z:heap.z,marks:[]},[]);s.keepOpen=true;if(!s.loaded)return false;
   s.soil.dump(0,0,kg);if(last){s.keep();s.keepOpen=false;sites.version++}return true;
  }});
 // May the truck go from here to there? Everybody at the dig is looked at.
 function clearFor(a,b){
  const s=now;if(crawl&&hypot(crawl.pos.x-b.x,crawl.pos.z-b.z)<7)return false;
  const local=p=>vehicle('dumpTruck',{x:p.x-(s?.x??0),z:p.z-(s?.z??0),yaw:p.yaw},'truck');return !s||s.space.free(local(a),local(b));
 }
 // It is wanted wherever the excavator is digging for it.
 function haulage(dt){
  const {hauler}=sites,st=project?.stations[project.index],job=now?.job;
  if(st?.truck&&now&&!now.away&&job&&!job.done&&!job.stopped&&now.plan?.haul)hauler.serve(st,st.truck);
  else if(project)hauler.serve(null,null);else hauler.finish();
  if(job?.paused&&project)return false;
  let moving=false;for(let t=dt*(speeds[now?.speed??0]??1);t>1e-6;t-=.25)moving=hauler.tick(min(t,.25),{manned:hauler.manned,free:clearFor})||moving;
  return moving;
 }

 // What a station takes. Worked out again when its turn comes, because the
 // ones before it may have spilled onto it.
 function planAt(...job){return drain(planning(...job))}
 function* planning(st,stations,{bank=null,slopes=[],tools='shovels'}={},soil=null){
  const way=yield* finding(st);yield;if(!way)return {points:[],kg:0,error:'Nobody can walk in there'};
  const block=shutFor(st,stations),shut=(u,v)=>block(u,v)||!way.open(u,v);soil??=soilAt(st.x,st.z,shut);
  // Loaded straight into the dump truck, which stands where there is room for it.
  const t=tools==='digger'&&st.truck,turn=t&&t.yaw,truck=t?()=>({mode:'out',stop:{x:t.x-st.x,z:t.z-st.z,yaw:turn,turn:0},spot:{x:6.75*Math.sin(t.bed),z:6.75*Math.cos(t.bed)},trips:0,solo:true,fold:st.arc?.mid,minutes:t.minutes}):null;
  return planShape(soil,local(st),{bank:t?{x:99,z:0}:bank,tools,slopes,truck,busy:p=>shut(p.x,p.z)});
 }
 // The whole drawing: one plan, or the sum of several.
 function plan(stations,options){return drain(quoting(stations,options))}
 function* planned(st,stations,options){
  const had=!options.bank&&!options.slopes?.length&&made.get(st);
  return had&&had.tools===(options.tools??'shovels')&&had.version===sites.version?{...had.p}:yield* planning(st,stations,options);
 }
 function* quoting(stations,options){
  if(stations[0]?.clear)return yield* withClearing(stations,options);
  const plans=[];for(const st of stations)plans.push(yield* planned(st,stations,options));
  if(plans.length===1)return plans[0];
  const real=plans.filter(p=>p.crew),bad=plans.find(p=>p.error&&!/already/i.test(p.error));
  if(bad)return {points:[],kg:0,error:bad.error};
  if(!real.length)return plans[0];
  const sum=k=>real.reduce((n,p)=>n+p[k],0);
  const loads=real.reduce((n,p)=>n+(p.haul?.trips??0),0);
  return {...summary(real),...loads&&{loads},points:real.flatMap(p=>p.points),kg:sum('kg'),stations:real.length,
   crew:{name:real[0].crew.name,workers:max(...real.map(p=>p.crew.workers)),minutes:real.reduce((n,p)=>n+p.crew.minutes,0)}};
 }
 const summary=l=>({raise:l.every(p=>p.raise),level:max(...l.map(p=>p.level??0)),sloped:l.some(p=>p.sloped||p.cuts)||new Set(l.map(p=>!!p.raise)).size>1,even:true});

 // --- Trees in the way -------------------------------------------------------
 // The work is laid out as if no wild tree stood there. Then whatever really
 // is in the way of it comes down first: trees on the marks, on the piles,
 // within reach of the machine, and along its way in. The rest stay.
 function inWay(stations,more,path){
  const found=new Map(),add=(x,z,r)=>{for(const t of treesNear(x,z,r+2.5))if(hypot(t.x-x,t.z-z)<r+girth(t))found.set(t.x+','+t.z,t)};
  for(const st of stations){
   const b=st.marks.length&&box(st.marks);if(!b)continue;
   for(const t of treesNear(b.x,b.z,hypot(b.b-b.a,b.d-b.c)/2+5))if(st.marks.some(m=>hypot(m.x-t.x,m.z-t.z)<girth(t)+.65+more))found.set(t.x+','+t.z,t);
   for(const q of st.piles??[])add(q.x,q.z,q.r+.5+more);
   if(st.rig)add(st.x,st.z,8.3+more);
   // The dump truck's drives, and where it tips.
   for(const l of st.lanes??[])for(const q of l)add(q.x,q.z,LANE+more/4);
   for(const q of st.heaps??[])add(q.x,q.z,heapRadius(q.most)+1);
  }
  const rigs=stations.filter(s=>s.rig);
  for(const run of [path??[],rigs])for(let i=1;i<run.length;i++){const a=run[i-1],c=run[i],d=hypot(c.x-a.x,c.z-a.z);for(let k=0;k<=d;k+=1.5)add(a.x+(c.x-a.x)*k/(d||1),a.z+(c.z-a.z)*k/(d||1),2.7)}
  return [...found.values()];
 }
 // The way in for a machine from out of sight, past as few trees as it can.
 function* wayIn(to){
  const o=digger.at??home,a0=Math.atan2(o.x-to.x,o.z-to.z);let best=null,tried=0;
  for(let n=0;n<16&&tried<5;n++){
   const a=a0+(n%2?1:-1)*ceil(n/2)*Math.PI/8,from={x:to.x+24*Math.sin(a),z:to.z+24*Math.cos(a)},runs=digger.way(from,to,seen);yield;
   if(!runs)continue;tried++;const path=[from,...runs],count=inWay([],0,path).length+n*.3;
   if(!best||count<best.count)best={path,count};
  }
  return best?.path??null;
 }
 // Room for the logs: flat, clear of the work and of the machine's way.
 function stacksFor(stations,trees,path){
  const mid=box(trees),near=around(snap32(mid.x),snap32(mid.z),44),spots=[],lanes=[...path??[]],on=waysFor({x:mid.x,z:mid.z,marks:trees});if(!on)return [];
  const marks=stations.flatMap(s=>s.marks),ok=(x,z,hard)=>{
   const k=near.at(x,z);if(k<0||near.berth[k]<1.9||[[1.9,0],[-1.9,0],[0,1.9],[0,-1.9]].some(([u,v])=>!on.open(x+u-mid.x,z+v-mid.z))||waters.wet(x,z,0)||abs(changeAt(world(),x,z))>.15||hypot(land(x+1.3,z)-land(x-1.3,z),land(x,z+1.3)-land(x,z-1.3))>.8)return false;
   if(marks.some(m=>hypot(m.x-x,m.z-z)<2.9)||spots.some(s=>hypot(s.x-x,s.z-z)<5))return false;
   for(const s of stations){if((s.piles??[]).some(q=>hypot(q.x-x,q.z-z)<q.r+2.3)||s.rig&&hypot(s.x-x,s.z-z)<(hard?9.9:5))return false}
   for(let i=1;i<lanes.length;i++){const a=lanes[i-1],b=lanes[i],dx=b.x-a.x,dz=b.z-a.z,t=max(0,min(1,((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1)));if(hypot(a.x+dx*t-x,a.z+dz*t-z)<4.4)return false}
   return true;
  };
  const drives=stations.flatMap(s=>s.lanes??[]).flat(),tips=stations.flatMap(s=>s.heaps??[]);
  for(const hard of [true,false])for(let r=2;r<30&&spots.length<ceil(trees.length/STACK);r+=1)for(let i=0;i<24&&spots.length<ceil(trees.length/STACK);i++){const a=i*Math.PI/12,x=snap(mid.x+r*Math.sin(a)),z=snap(mid.z+r*Math.cos(a));if(ok(x,z,hard)&&!drives.some(q=>hypot(q.x-x,q.z-z)<4.4)&&!tips.some(q=>hypot(q.x-x,q.z-z)<heapRadius(q.most)+2.3))spots.push({x,z,yaw:0})}
  return spots;
 }
 // Put the clearing in front of the work, and check that the work then fits.
 function* opened(stations,options){
  const rig=stations.some(s=>s.rig),path=rig?yield* supposing(bare,wayIn(stations.find(s=>s.rig))):null;
  for(const more of [0,1.2,2.6,4.5]){
   const trees=inWay(stations,more,path);if(!trees.length){if(more)return null;continue}
   // One after the other, as it was laid out, so each pile leaves the rest room.
   const set=only(trees),laid=stations.map(s=>({...s,piles:undefined}));let good=true;
   for(const st of laid){
    const tools=st.rig?'digger':'shovels',p=yield* supposing(set,planning(st,laid,{tools}));yield;
    if(fails(p)){good=false;break}
    st.piles=pilesOf(st,p);made.set(st,{p,tools,version:sites.version});
   }
   if(!good)continue;
   const stacks=suppose(set,()=>stacksFor(laid,trees,path));if(!stacks.length)continue;
   // With both machines the bulldozer goes first. Without it the excavator
   // pushes them over with its arm. Where no machine is coming, people take axes.
   const by=!rig?'axes':dozer.able?'dozer':'arm',mid=box(trees);
   const clear={trees,by,stacks,rig,minutes:clearingMinutes(trees.length,by,2),...path&&{from:path[0]}};
   clear.adds=clear.minutes;
   return [{x:mid.x,z:mid.z,marks:[],clear},...laid];
  }
  return null;
 }
 // Stations for people on foot, and for machines where asked.
 function* surveying(cells,at,options){
  const pts=[...cells.values()].map(p=>({x:at.x+p.x,z:at.z+p.z}));if(!pts.length)return [];
  const b=box(pts),trees=treesNear(b.x,b.z,hypot(b.b-b.a,b.d-b.c)/2+9),under=trees.some(t=>pts.some(p=>hypot(p.x-t.x,p.z-t.z)<girth(t)+.55));
  let asis=null,fine=false;
  if(!under){
   asis=yield* laying(cells,at,options);
   fine=asis.every(s=>s.rig||!fails(made.get(s)?.p)&&!s.stuck);
   // With a machine that could do it, trees in its way are no reason to dig by
   // hand.
   if(!trees.length&&!sites.kept||fine&&!sites.kept)return asis;
  }
  if(options?.tools==='hands')return asis??(yield* laying(cells,at,options));
  const stations=yield* supposing(bare,laying(cells,at,options)),cleared=stations.length?yield* opened(stations,options):null;
  return cleared&&(!fine||cleared.some(s=>s.rig))?cleared:asis??(yield* laying(cells,at,options));
 }
 const fails=p=>!!p?.error&&!/already/i.test(p.error);
 const digsOf=stations=>stations.filter(s=>!s.clear);
 function* withClearing(stations,options){
  const [{clear}]=stations,rest=digsOf(stations),p=yield* supposing(only(clear.trees),quoting(rest,options));
  if(!p.crew)return p;
  return {...p,clearing:clear,crew:{...p.crew,minutes:p.crew.minutes+clear.adds}};
 }

 // --- Doing the work --------------------------------------------------------
 function near(x,z,r=100){return list.filter(s=>abs(s.x-x)<r&&abs(s.z-z)<r)}
 function siteAt(st,stations){
  const block=shutFor(st,stations),way=st.marks.length?waysFor(st):null,shut=way?(u,v)=>block(u,v)||!way.open(u,v):block,had=list.find(s=>s.x===st.x&&s.z===st.z&&s.rigged===!!st.rig);
  if(had){had.soil.shut=shut;return had}
  // One body of water for the whole drawing, so a ditch runs from end to end.
  const water=waters.body(stations.length?stations:[st],st)?.view??calm;
  const next=st.clear&&stations.find(o=>o.rig);
  const s=createWorksite(Promise.resolve(world().failed?null:true),{x:st.x,z:st.z,rig:!!st.rig,world:world(),water,wet:waters.wet,walls:st.clear?suppose(only(st.clear.trees),()=>around(st.x,st.z,34,true)):around(st.x,st.z,34,!!st.rig),
   ...st.clear&&{clearing:{wood,dozer,rover,wet:waters.wet,gate:()=>gate(st),closed:()=>keepOut(st,stations),get fetch(){return next&&st.clear.by!=='arm'?fetchOf(next):null}}},shut,open:(u,v)=>waysOf(st)?.open(u,v)??true,hauler:st.rig?sites.hauler:null,gate:()=>gate(st),closed:()=>spoken(st)});
  if(st.rig&&digger.at&&digger.at.x===st.x&&digger.at.z===st.z)s.away=false;
  s.managed=home.managed;s.saved=()=>{for(const o of list)if(o!==s&&abs(o.x-s.x)<20.5&&abs(o.z-s.z)<20.5)o.reread();sites.version++};list.push(s);s.loaded=false;s.ready.then(()=>{s.loaded=true;sites.version++;show()});live.unshift({get x(){return s.x},get z(){return s.z},get soil(){return s.soil},site:s});show();
  return s;
 }
 // The drive over for the excavator, in seconds still to go.
 function fetchOf(st){
  if(digger.at&&hypot(digger.at.x-st.x,digger.at.z-st.z)<45)return null;
  if(!st.fetch){const all=digger.seconds(st);st.fetch={left:all,get fresh(){return dozer.at&&!project?.stations[0].clear?0:min(all,dozer.drove??0)}}}
  return st.fetch;
 }
 // Where the bulldozer may not be left.
 function keepOut(st,stations){
  const list=spoken(st),path=st.clear.from&&[st.clear.from,...suppose(only(st.clear.trees),()=>{const to=stations.find(s=>s.rig);return to?digger.way(st.clear.from,to,seen)??[to]:[]})];
  for(const o of stations)for(const m of o.marks)if(!((round(m.x*4)+round(m.z*4))%5))list.push({x:m.x,z:m.z,r:1});
  for(const p of st.clear.stacks)list.push({x:p.x,z:p.z,r:3});
  if(path)for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],d=hypot(b.x-a.x,b.z-a.z);for(let k=0;k<=d;k+=1.5)list.push({x:a.x+(b.x-a.x)*k/(d||1),z:a.z+(b.z-a.z)*k/(d||1),r:2.4})}
  return list;
 }
 // Ground the pickup leaves free: the other spots of the drawing, their heaps,
 // and the way the excavator takes from one to the next.
 function spoken(st){
  const all=project?.stations.some(o=>o===st||o.x===st.x&&o.z===st.z)?project.stations:[],list=[];
  all.forEach((o,i)=>{
   if(hypot(o.x-st.x,o.z-st.z)>90)return;
   if(o.x!==st.x||o.z!==st.z)list.push({x:o.x,z:o.z,r:o.rig?9.3:5});
   for(const q of o.piles??[])list.push({x:q.x,z:q.z,r:q.r+.6});
   // The dump truck's drives, and its heaps.
   for(const l of o.lanes??[])for(const q of l)list.push({x:q.x,z:q.z,r:1});
   for(const q of o.heaps??[])list.push({x:q.x,z:q.z,r:heapRadius(q.most)});
   const a=all[i-1];if(o.rig&&a?.rig){const d=hypot(o.x-a.x,o.z-a.z);for(let k=0;k<d;k+=2)list.push({x:a.x+(o.x-a.x)*k/d,z:a.z+(o.z-a.z)*k/d,r:3.2})}
  });
  return list;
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
  const first=stations[0].clear,each=()=>{for(const st of stations)if(!st.clear){const q=drain(planned(st,stations,p.options));st.kg=q.kg;st.minutes=q.crew?.minutes??0}};
  if(first){stations[0].kg=0;stations[0].minutes=first.minutes;suppose(only(first.trees),each)}else each();
  p.kg=stations.reduce((n,s)=>n+s.kg,0);
  if(sites.busy){queue.push(p);save();return false}
  start(p);return true;
 }
 // Anyone at the last dig walks over. From further off they make a trip of it.
 function start(p){
  const from=now??home,to=p.stations[0],gap=hypot(from.x-to.x,from.z-to.z),close=gap<NEAR&&(!now||from.job?.done!==false);
  const people=now&&close?now.hand():[];
  const {heaps}=p.stations.find(s=>s.heaps)??{};if(heaps)sites.hauler.begin({heaps});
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
   if(st.clear){
    const plan=planClearing(st),live=st.clear.trees.filter(t=>!wood.has(t));if(!live.length){p.index++;continue}
    s.carried.push(...people.map(q=>({x:q.x-s.x,z:q.z-s.z,yaw:q.yaw})));if(st.clear.by==='arm'&&!rover.at&&digger.at&&hypot(digger.at.x-st.x,digger.at.z-st.z)<40)rover.set({...digger.at,yaw:TRACK_YAW});
    if(!dozer.at)dozer.drove=dozer.seconds(st);
    s.begin(plan);if(s.managed&&people.length)s.staff(people.length);s.setSpeed(speed);now=s;s.place=p.id;break;
   }
   const use={...p.options,...st.rig?{tools:'digger'}:p.options.tools==='digger'&&{tools:'shovels'}},one=digsOf(p.stations).length===1;
   // Its pile was picked with the others in mind. They may touch at the foot.
   if(st.piles?.length)st.close=true;
   let plan=planAt(st,p.stations,{...use,bank:one?p.bank:st.piles?.length&&st.marks[0].top<0?{x:st.piles[0].x-st.x,z:st.piles[0].z-st.z}:null},s.soil);
   // Where its pile was to go is taken. Any other spot will do, and after that
   // smaller pieces from more spots.
   if(p.stations.length>1&&fails(plan)){
    st.piles=null;const other=planAt(st,p.stations,{...use,bank:null},s.soil);
    if(!fails(other)&&other.crew)plan=other;
    else if(!st.rig){const l=drain(roomy([st]));if(l.length>1){p.stations.splice(p.index,1,...l);continue}}
   }
   if(plan.crew&&!plan.error){
    // Whoever is here already still has to go and get the excavator.
    if(st.rig&&s.away&&people.length)fetchOf(st);
    s.carried.push(...people.map(q=>({x:q.x-s.x,z:q.z-s.z,yaw:q.yaw})));
    plan.ft??=3;s.begin(plan);if(s.managed&&people.length)s.staff(people.length+(sites.hauler.manned?1:0));s.setSpeed(speed);now=s;s.place=p.id;break;
   }
   // The ground turned out different. People finish that part with shovels.
   if(st.rig&&plan.error&&!/already/i.test(plan.error)){p.stations.splice(p.index,1,...survey(new Map(st.marks.map((q,i)=>[i,q])),{x:0,z:0}));continue}
   if(plan.error&&!/already/i.test(plan.error))p.note=plan.error;
   p.index++;
  }
  if(p===project&&p.index>=p.stations.length){project=null;now??=null}
  busy=false;save();show();
 }
 // One station is done. Whoever is there walks over to the next.
 function follow(){
  if(!project||busy||!now?.job?.done)return;
  const s=now,p=project;if(!s.job.clearing)p.moved+=s.job.moved;if(s.job.note)p.note=s.job.note;
  // Before they leave they look it all over once. What slid back in, or what
  // the excavator couldn't get at, is finished with shovels.
  if(!s.job.stopped&&p.index+1>=p.stations.length&&digsOf(p.stations).length>1&&!p.again&&!/out of reach/.test(p.note??'')){
   p.again=true;const rest=p.stations.flatMap(o=>o.marks).filter(q=>{const h=changeAt(world(),q.x,q.z);return q.top<0?h>q.top+.15:h<q.top-.18});
   if(rest.length>12){p.note='';p.stations.push(...survey(new Map(rest.map((q,i)=>[i,q])),{x:0,z:0}))}
  }
  if(s.job.stopped||p.index+1>=p.stations.length){p.done=true;project=null;crew.last={plan:crew.plan,job:s.job,project:p};save();return}
  p.index++;const people=s.hand();open(people,s.speed);
 }
 function cancel(p){const i=queue.indexOf(p);if(i>=0){queue.splice(i,1);save()}}
 function save(){
  const w=world();if(w.failed)return;
  const strip=p=>({stations:p.stations.map(s=>({x:s.x,z:s.z,kg:s.kg,...s.minutes&&{minutes:s.minutes},...s.clear&&{clear:{...s.clear,trees:s.clear.trees.map(({type,x,z,scale,yaw,variant})=>({type,x,z,scale,yaw,variant}))}},...s.fetch&&{fetch:{left:s.fetch.left}},...s.rig&&{rig:true,...s.truck&&{truck:{...s.truck}},...s.arc&&{arc:{...s.arc}},...s.piles&&{piles:s.piles},...s.close&&{close:true},...s.cut&&{cut:s.cut}},marks:s.marks.map(({x,z,top})=>[x,z,top])})),options:p.options,bank:p.bank,index:p.index,...p.again&&{again:true},moved:p.moved,kg:p.kg});
  if(project||queue.length)w.set(KEY,{now:project&&strip(project),next:queue.map(strip)});else if(w.get(KEY))w.remove(KEY);
 }
 const ok=Number.isFinite,whole=p=>p&&Array.isArray(p.stations)&&p.stations.length&&p.stations.every(s=>ok(s.x)&&ok(s.z)&&Array.isArray(s.marks)&&s.marks.every(m=>m.length===3&&m.every(ok)))&&ok(p.index)&&ok(p.moved)&&ok(p.kg);
 const unpack=p=>({...p,token:{},id:p.stations[0].x+','+p.stations[0].z,stations:p.stations.map(s=>({...s,marks:s.marks.map(([x,z,top])=>({x,z,top}))}))});
 let awake=false;
 sites.ready=home.ready.then(async()=>{
  awake=true;
  try{
   await world().load([KEY]);await waters.restore();
   const pushed=await dozer.load();if(pushed)await load(pushed);
   const out=await digger.load();await sites.hauler.restore();home.truckOut=sites.hauler.out;if(out){home.away=true;await load(out);if(!await rover.load())await siteAt({...out,rig:true,marks:[]},[]).ready}
   const r=world().get(KEY);
   for(const q of r?.next??[])if(whole(q))queue.push(unpack(q));
   if(whole(r?.now)){project=unpack(r.now);await load(project.stations[project.index]??project.stations[0]);await open()}
  }catch(err){console.warn('The digs could not be restored',err)}
 });
 // Changed ground round a place, from the save.
 const asked=new Set();
 function load({x,z},r=60){
  if(!awake)return null;
  const x0=nodeAt(x-r),z0=nodeAt(z-r),keys=(ground=>[...ground,...wood.keys(ground)])(world().groundKeys(x0,z0,nodeAt(2*r))).filter(k=>!asked.has(k));
  if(!keys.length)return null;
  for(const k of keys)asked.add(k);
  return world().load(keys).then(()=>{wood.adopt(keys);sites.version++;waters.reread();return true}).catch(()=>false);
 }
 sites.version=0;sites.load=load;
 const visit=p=>{if(awake)waters.visit(p).then(found=>{if(found)sites.version++})};
 sites.visit=visit;
 function show(){actors.digs=list.filter(s=>s.loaded).map(s=>s.site);if(crawl)actors.digs.push(crawl.site);if(sites.hauler?.site.parts.length)actors.digs.push(sites.hauler.site)}
 function tick(dt,budget,view){
  // It comes home when somebody wants it there, and when it is not needed out.
  if(digger.at&&!now&&!project&&!due&&home.job&&!home.job.done&&needs(home.plan)){due=digger.seconds(home);depart()}
  if(due){due=max(0,due-dt*(speeds[home.speed]??1));if(!due){home.away=false}}
  // So does the truck.
  const {hauler}=sites;
  if(hauler.out&&!hauler.driving&&!project&&!owed&&home.job&&!home.job.done&&home.plan?.haul)owed=max(6,digger.seconds(home)/5);
  if(owed){owed=max(0,owed-dt*(speeds[home.speed]??1));if(!owed){home.heap.kg+=hauler.load;hauler.retire()}}
  if(dozer.at&&!now&&!project&&!back&&home.job&&!home.job.done&&needs(home.plan))back=dozer.seconds(home);
  if(back){back=max(0,back-dt*(speeds[home.speed]??1));if(!back)dozer.set(null)}
  let moving=home.tick(dt,budget)||due>0||back>0||owed>0;
  if(haulage(dt))moving=true;
  if(now?.rigged&&now.away){
   if(!crawl&&now.manned&&(hauler.idle||!project?.stations.some(s=>s.truck))&&fetched(now,dt))setOff(now,dt*(speeds[now.speed]??1));else if(!crawl&&now.manned)moving=true;
   if(crawl&&now.manned&&!now.job?.paused){moving=true;if(crawl.advance(dt*(speeds[now.speed]??1),past)){now.site.heading=crawl.yaw;crawl=null;arrive(now)}else if(!crawl.held)stood=0;else if((stood+=dt)>2){
    // It stays there, so look for a way round.
    stood=0;const way=digger.way(crawl.pos,{x:now.x,z:now.z},seen);if(way)crawl.take(way);
   }show()}
  }else if(crawl){crawl=null;show()}
  for(const s of list){if(view)s.watched=abs(s.x-view.cam.x)<view.w/view.cam.zoom&&abs(s.z-view.cam.z)<1.6*view.h/view.cam.zoom;if(s.tick(dt,budget))moving=true}
  if(waters.tick(dt,budget,b=>now&&abs(now.x-b.x)<=b.half&&abs(now.z-b.z)<=b.half?speeds[now.speed]??1:1))moving=true;
  follow();
  if(!sites.busy&&queue.length&&!busy){start(queue.shift());save()}
  // Ground nobody is working on needs no worksite of its own.
  for(const s of [...list])if(!busy&&s.empty&&(s!==now||!project)&&!(s.rigged&&!s.away)){
   if(s===now)now=null;
   s.keep();list.splice(list.indexOf(s),1);live.splice(live.findIndex(l=>l.site===s),1);sites.version++;show();
  }
  return moving;
 }
 // Somebody who was here already walks off to get it, and the drive takes time.
 function fetched(s,dt){
  const f=project?.stations[project.index]?.fetch;if(!f||f.left<=0)return true;if(s.job?.paused)return false;
  const t=dt*(speeds[s.speed]??1);if(s.stroll(gate(project.stations[project.index]),t))f.left-=t;return false;
 }
 const needs=p=>p?.crew&&!['Shovels','Hands'].includes(p.crew.name);
 // Somebody's car is in front of the excavator on its way over. It may always
 // back off from one it is already close to.
 const past=(a,b)=>[...actors.moved].every(([car,p])=>{
  const body=vehicle(car.type,{x:p.x,z:p.z,yaw:p.yaw},car),by=q=>Math.max(...body.map(s=>depth({x:q.x,z:q.z,r:2.15,lo:0,hi:3},s)));const d=by(b);return d<=0||d<by(a)-1e-9;
 });
 // The excavator leaves the dig where it stood.
 function depart(){
  const s=digger.at&&list.find(s=>s.rigged&&s.x===digger.at.x&&s.z===digger.at.z);digger.set(null);rover.clear();
  if(s){s.keep();s.away=true}
 }
 // Whoever was sent has driven it here.
 function arrive(s){depart();crew.left=null;home.away=true;digger.set(s);s.soil.pad();s.face(project?.stations[project.index]?.arc?.mid??0);s.away=false;s.keep();sites.version++}
 // It comes into sight from the side Iron Ridge is on, or from the last spot.
 function setOff(s,dt){
  const from=digger.at&&{...digger.at},to={x:s.x,z:s.z};s.board();
  if(off?.s===s&&rover.at)return leaveAs(s,off,dt);
  let runs=null,start=null;
  if(from&&hypot(from.x-to.x,from.z-to.z)<45){start=from;runs=digger.way(from,to,seen)}
  const o=from??home,a0=Math.atan2(o.x-to.x,o.z-to.z);
  for(let n=0;n<16&&!runs;n++){const a=a0+(n%2?1:-1)*ceil(n/2)*Math.PI/8;start={x:to.x+24*Math.sin(a),z:to.z+24*Math.cos(a)};runs=digger.way(start,to,seen)}
  leaveAs(s,off={s,start,runs:runs??[to]},dt);
 }
 // From among the trees it turns first, and lowers its arm.
 function leaveAs(s,{start,runs},dt){
  if(rover.at&&start.x===rover.at.x&&start.z===rover.at.z&&!rover.ready(Math.atan2(runs[0].x-start.x,runs[0].z-start.z),dt))return;
  off=null;home.away=true;depart();
  crawl=digger.crawler(start,runs,seen.change);show();
 }
 function rest(){home.rest();for(const s of list)s.rest();waters.save()}

 // --- The crew, wherever it is ----------------------------------------------
 const at=()=>now??home;
 // How far the whole job is: the clearing counts for its part of the time.
 const share=(p,j)=>{
  const time=p.stations.reduce((n,s)=>n+(s.minutes??0),0),part=time?p.stations.reduce((n,s)=>n+(s.clear?s.minutes??0:0),0)/time:0;
  return j.clearing?part*j.progress:min(1,part+(1-part)*(p.moved+j.moved)/max(1,p.kg));
 };
 // A job whose next station is still being got ready.
 const between=()=>!!project&&!now,idle={done:false,stopped:false,paused:false,note:'',workers:[],moved:0,progress:0};
 // The pickup is at one of the digs, or at none. Its riders wait out of sight
 // while the next spot is got ready.
 const everywhere=()=>[home,...list],holder=()=>everywhere().find(s=>s.pickup.phase)??home,far=s=>camp(s)>=NEAR;
 let coming=null;
 // The work has moved on, close by. The pickup belongs to the new spot now.
 function bring(){
  if(coming&&!between()){at().pickup.arrive(coming);coming=null}
  const s=holder();if(!now||s===now||s.pickup.phase!=='parked'||hypot(s.x-now.x,s.z-now.z)>=NEAR)return;
  const given=s.pickup.release();if(given)now.pickup.accept(given);
 }
 // The pickup's own ground has to be read from the save before anybody can say
 // whether it can get out.
 const read=s=>{s.lie=false;return Promise.all([s.ready,load(s,70)]).finally(()=>{s.lie=true;sites.version++})};
 const pickup={get trapped(){return holder().pickup.trapped},
  get place(){const s=holder(),p=s.pickup.pose;return {x:s.x+(p?.x??0),z:s.z+(p?.z??0)}},get here(){return holder().pickup.here},get pose(){return holder().pickup.pose},get phase(){return holder().pickup.phase},
  get save(){const s=holder(),saved=s.pickup.save;return saved&&s!==home?{...saved,at:{x:s.x,z:s.z,rig:s.rigged}}:saved},
  get moving(){return everywhere().some(s=>s.pickup.moving)},get people(){return at().pickup.people},
  arrive(ids){if(between())coming=ids;else at().pickup.arrive(ids)},
  // Does it stand at the dig that has the crew now, or has that dig a use for it?
  get ours(){const s=holder();return s===at()||!!project?.stations.some(o=>hypot(o.x-s.x,o.z-s.z)<NEAR)},get alone(){return holder().pickup.alone},
  // How long somebody walks to it from Camp, and how they get in once they are there.
  get trip(){const d=camp(holder());return d<NEAR?max(1,d/WALK):min(30,d/WALK)},
  fetch(id){const s=holder(),p=s.pickup.pose,d=p&&hypot(s.x-EDGE.x,s.z-EDGE.z),k=min(1,24/d),from=p&&waysFor({x:s.x,z:s.z,marks:[{x:s.x+p.x,z:s.z+p.z}]})?.nearest({x:(EDGE.x-s.x)*k,z:(EDGE.z-s.z)*k});s.pickup.enter(id,from?{x:from.x+s.x,z:from.z+s.z,yaw:0}:null)},
  enter(id){const s=at();let from=null;for(const o of everywhere())if(o!==s){const p=o.pickup.claim(id);if(p&&hypot(p.x-s.x,p.z-s.z)<NEAR)from=p}s.pickup.enter(id,from)},
  drop(id){for(const s of everywhere())s.pickup.drop(id)},
  recall(id,on){for(const s of everywhere())s.pickup.recall(id,on)},park:()=>home.pickup.park(),
  restore(r){const p=r?.at;if(p&&!(ok(p.x)&&ok(p.z)))throw Error('Damaged pickup');const s=p?siteAt({...p,marks:[]},[]):home;s.pickup.restore(r);read(s)},
  advance(dt,heard){bring();let on=false;for(const s of everywhere())if(s.pickup.advance(dt,heard,s.loaded===false||s.lie===false?null:sites.version+'.'+s.soil.revision))on=true;return on}};
 const crew=sites.crew={last:null,
  get away(){return !!now},get worksite(){return at()},get site(){return at().site},get soil(){return at().soil},
  // One plan from the first station to the last, so the list sees one job.
  get plan(){
   if(!now&&!project)return home.plan;
   const p=project??crew.last?.project;if(!p)return now.plan;
   const t=p.token;return Object.assign(t,{raise:now?.plan?.raise,level:now?.plan?.level,sloped:now?.plan?.sloped,cuts:now?.plan?.cuts,points:now?.plan?.points??[],to:now?.plan?.to,center:now?.plan?.center,kg:max(1,p.kg),crew:now?.plan?.crew??p.plan?.crew??{name:'Shovels',workers:2,minutes:1}});
  },
  get job(){
   // Between two spots, and while the excavator crawls over, the job goes on.
   if(between()||project&&now&&!now.job)return {...idle,moved:project.moved,progress:project.moved/max(1,project.kg)};
   if(!now)return home.job;const j=now.job;if(!j)return null;
   // Over and done: what the whole job came to, from the first spot to the last.
   const whole=!project&&crew.last?.job===j&&crew.last.project?.stations.length>1?crew.last.project:null;
   if(whole)return {done:j.done,stopped:j.stopped,paused:j.paused,note:whole.note||j.note,workers:j.workers,machine:j.machine,packers:j.packers,moved:whole.moved,progress:min(1,whole.moved/max(1,whole.kg))};
   if(!project)return j;
   const p=project;
   return {clearing:j.clearing&&j,get done(){return false},get stopped(){return j.stopped},get paused(){return j.paused},get note(){return j.note},workers:j.workers,machine:j.machine,packers:j.packers,
    get moved(){return j.clearing?p.moved:min(p.kg,p.moved+j.moved)},get progress(){return share(p,j)}};
  },
  get present(){return between()?0:at().present},get tied(){return between()?0:at().tied},get people(){return at().people},get held(){return at().held},get boarding(){return at().boarding},
  get minutesLeft(){
   if(between())return 0;if(!now)return home.minutesLeft;const p=project,left=now.minutesLeft;if(!p)return left;
   if(now.job?.clearing)return left+p.stations.slice(p.index+1).reduce((n,s)=>n+(s.minutes??0),0);
   const rest=p.stations.slice(p.index+1).reduce((n,s)=>n+(s.kg??0),0),rate=now.plan?.crew?.minutes/max(1,now.plan?.kg);return left+rest*(rate||0);
  },
  staff:n=>between()?0:at().staff(n),
  // The player is done looking at a job that is over.
  clear(){const s=at();if(!project&&s.job?.done)s.job=s.plan=null;if(!project)crew.last=null},leave:(id,ride)=>at().leave(id,ride&&at()===holder()),pickup,
  get speed(){return at().speed},setSpeed:n=>at().setSpeed(n),stop:()=>at().stop(),pause:()=>at().pause(),
  get saving(){return home.saving},get water(){return at().water},get space(){return at().space},
  // Seconds on foot from Camp. None when people simply walk over.
  get trip(){if(!now)return undefined;if(now.job?.driving&&!now.present)return clearer().seconds(now);if(now.rigged&&now.away)return digger.seconds(now);const d=camp(now);return d<NEAR?0:min(30,d/WALK)},
  // Whether the pickup can get there. Not known while it is being looked into,
  // and never for a dig people simply walk over to.
  get drives(){
   if(!now)return project?null:true;if(!far(now)||now.rigged&&now.away||now.job?.driving&&!now.present)return false;
   if(holder()===now)return true;const {reachable}=now.pickup;if(reachable===undefined)now.pickup.scout();return reachable??null;
  },
  // Is the excavator still being driven over?
  // How far on the excavator's drive is, in minutes still to go.
  left:null,get hurry(){return speeds[at().speed]??1},
  get driveLeft(){if(now?.job?.driving&&crew.left!==null)return min(1,crew.left/clearer().seconds(now))*clearer().minutes(now);if(!now?.rigged||!now.away||crew.left===null)return null;return min(1,crew.left/digger.seconds(now))*digger.minutes(now)},
  // Why the excavator isn't getting any nearer.
  get stuck(){return crawl?.held?'A car is in the excavator’s way':''},get rover(){return crawl?{...crawl.pos,r:2.15}:null},
  get fetching(){return due>0||!!now?.rigged&&now.away||!!now?.job?.driving},
  // Which machine is on its way over.
  get coming(){return now?.job?.driving&&now.job.by!=='arm'?'bulldozer':'excavator'},
  // Seconds back to Camp when it is within sight.
  get near(){return now&&camp(now)<NEAR?max(1,camp(now)/WALK):1},sites,
  get place(){return project?.id??now?.place??'ridge'},
  // Somebody leaves a dig that is over. True when they ride.
  desert(place,id,ride){const s=place==='pickup'?holder():place==='ridge'?home:list.find(s=>s.place===place);return s?s.leave(id,ride&&s===holder()):false},
  get managed(){return home.managed},set managed(v){home.managed=v;for(const s of list)s.managed=v}};
 return sites;
}
export const sites=createSites();
export const crew=sites.crew;
