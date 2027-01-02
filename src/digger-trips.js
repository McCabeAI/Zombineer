// The crew has one excavator. It can be driven anywhere it can stand, at the
// pace such a machine really makes, so it pays only where the job is big or
// Iron Ridge is near. Here is where it stands, how long the drive is, and
// where it could stand to do a piece of work.
import {REACH_MIN,REACH_MAX} from './soil.js';
import {land} from './land.js';
import {scenery} from './solids.js';
import {NODE} from './world-save.js';
import {createDigger} from './digger.js';

const {hypot,min,max,abs,ceil,floor,round}=Math,snap=v=>round(v/NODE)*NODE,KEY='work/digger';
// Three miles an hour on its tracks.
const PACE=3*1609.34/60,ROOM=7.9,CAB=2.9;
export function createTrips(home,world){
 // Null is at home, in its ring at Iron Ridge.
 let at=null;
 const trips={get at(){return at},minutes,seconds,rounds,way,set,load,crawler};
 return trips;
 function set(p){at=p?{x:p.x,z:p.z}:null;const w=world();if(!w.failed){if(at)w.set(KEY,{...at});else if(w.get(KEY))w.remove(KEY)}}
 async function load(){await world().load([KEY]);const r=world().get(KEY);if(r&&Number.isFinite(r.x)&&Number.isFinite(r.z))at={x:r.x,z:r.z};return at}
 function minutes(to){const from=at??home;return hypot(from.x-to.x,from.z-to.z)/PACE}
 // On the clock of a dig, which runs about four seconds to a minute.
 function seconds(to){return max(6,min(150,4*minutes(to)))}
 // The way the arm can swing with these marks in front of it, clear of trees
 // and walls. Null when something tall stands over the marks themselves.
 function swing(x,z,marks,tall){
  const near=tall.filter(s=>hypot(s.x-x,s.z-z)-s.r<ROOM);if(near.some(s=>hypot(s.x-x,s.z-z)-s.r<CAB))return null;
  let sx=0,sz=0;for(const p of marks){const r=hypot(p.x-x,p.z-z);sx+=(p.x-x)/r;sz+=(p.z-z)/r}
  const mid=Math.atan2(sx,sz),off=(u,v)=>{const a=Math.atan2(u-x,v-z)-mid;return Math.atan2(Math.sin(a),Math.cos(a))};
  let from=0,to=0;for(const p of marks){const a=off(p.x,p.z);from=min(from,a);to=max(to,a)}
  if(!near.length)return {mid,from:-4,to:4};
  let lo=-Math.PI/2,hi=Math.PI/2;
  for(const s of near){
   const d=hypot(s.x-x,s.z-z),a=off(s.x,s.z),w=Math.asin(min(1,(s.r+.95)/d));
   if(a+w>from&&a-w<to)return null;
   if(a>=to)hi=min(hi,a-w);else lo=max(lo,a+w);
   if(a+2*Math.PI-w<hi)hi=a+2*Math.PI-w;if(a-2*Math.PI+w>lo)lo=a-2*Math.PI+w;
  }
  return lo<=from&&hi>=to?{mid,from:lo,to:hi}:null;
 }
 // May it stand here? `seen` is everything the work has to do with the place.
 function stands(x,z,{walls,wet,change}){
  const near=walls(x,z),k=near.at(x,z);if(k<0||near.berth[k]<CAB||wet(x,z,0))return Infinity;
  for(let i=0;i<9;i++)if(abs(change(x+1.7*(i%3-1),z+1.7*((i/3|0)-1)))>.1)return Infinity;
  const tip=max(abs(land(x+1.3,z)-land(x-1.3,z)),abs(land(x,z+1.3)-land(x,z-1.3)));return tip>.42?Infinity:tip;
 }
 // A drawing cut into pieces the arm can cover, and where to stand for each.
 // It works away from ground it has dug, so it never has to cross it. Each
 // way round is tried until `fits` is happy with one.
 // A piece at a time, so that a phone never stalls on it.
 // `access` turns a strip into a count, for a spot to dig it from, of the places
 // next to it for a truck.
 function* rounds(marks,seen,fits,access=null){
  let a=Infinity,b=-Infinity,c=Infinity,d=-Infinity;
  for(const p of marks){a=min(a,p.x);b=max(b,p.x);c=min(c,p.z);d=max(d,p.z)}
  if(max(b-a,d-c)>40)return null;
  const tall=scenery({x:snap((a+b)/2),z:snap((c+d)/2),hidden:new Set()},62).filter(s=>s.hi>1.3).map(s=>({x:s.x+snap((a+b)/2),z:s.z+snap((c+d)/2),r:s.r??hypot(s.w,s.d)}));
  const known=new Map(),tip=(x,z)=>{const k=x+','+z;let t=known.get(k);if(t===undefined)known.set(k,t=stands(x,z,seen));return t};
  const wide=b-a>=d-c,ways=[[wide?0:1,1],[wide?0:1,-1],[wide?1:0,1],[wide?1:0,-1]];
  // Wide and shallow bites first, then narrow ones that reach further in.
  for(const [W,D] of [[6.2,2.8],[3.3,3.6]])for(const [axis,side] of ways){
   // `u` runs along the strips and `v` across them, towards the machine.
   const at=p=>axis?[p.z,side*p.x]:[p.x,side*p.z],U=axis?[c,d]:[a,b],V=(axis?[a,b]:[c,d]).map(v=>side*v).sort((p,q)=>p-q);
   const nu=max(1,ceil((U[1]-U[0]+.2)/W)),nv=max(1,ceil((V[1]-V[0]+.2)/D)),bits=new Map();
   for(const p of marks){const [u,v]=at(p),i=min(nu-1,floor((u-U[0])/(U[1]-U[0]||1)*nu)),j=min(nv-1,floor((v-V[0])/(V[1]-V[0]||1)*nv)),k=j*nu+(j%2?nu-1-i:i);if(!bits.has(k))bits.set(k,[]);bits.get(k).push(p)}
   const out=[],dug=[];let good=true;
   for(const k of [...bits.keys()].sort((p,q)=>p-q)){
    const own=bits.get(k);let u0=Infinity,u1=-Infinity,v0=Infinity,v1=-Infinity;
    for(const p of own){const [u,v]=at(p);u0=min(u0,u);u1=max(u1,u);v0=min(v0,v);v1=max(v1,v)}
    let best=null;const picks=[];
    for(let v=v1+1.5;v<=v1+6;v+=.5)for(let u=(u0+u1)/2-4.5;u<=(u0+u1)/2+4.5;u+=.5){
     const x=snap(axis?side*v:u),z=snap(axis?u:side*v);let least=Infinity,most=0;
     for(const p of own){const r=hypot(p.x-x,p.z-z);if(r<least)least=r;if(r>most)most=r}
     if(least<REACH_MIN+.1||most>REACH_MAX-.1||dug.some(p=>abs(p.x-x)<3&&abs(p.z-z)<3))continue;
     const t=tip(x,z);if(t===Infinity)continue;
     const score=abs((least+most)/2-5.2)+t*6+.1*abs(u-(u0+u1)/2);if(access){picks.push({x,z,score});continue}if(best&&score>=best.score)continue;
     const arc=swing(x,z,own,tall);if(arc)best={x,z,score,arc};
    }
    yield;
    if(picks.length){const count=access(own,dug);yield;let looked=0;for(const p of picks.sort((p,q)=>p.score-q.score)){const arc=swing(p.x,p.z,own,tall);if(!arc||looked++>40)continue;const n=count({...p,marks:own,arc}),score=p.score-.5*min(n,6);if(n&&(!best||score<best.score))best={...p,arc,score}}yield}
    if(!best){good=false;break}
    out.push({x:best.x,z:best.z,marks:own,rig:true,arc:best.arc});dug.push(...own);
   }
   if(good){const made=yield* fits(out);if(made)return made}
  }
  return null;
 }
 // The machine on the move, drawn like a dig of its own. Ground speed is that
 // of an excavator in a hurry, about three miles an hour.
 function crawler(from,runs,change){
  const rig=createDigger(0,0),parts=rig.parts,tracks=parts.find(p=>p.type==='digTracks'),near=parts.map(()=>({})),pos={x:from.x,z:from.z};
  let yaw=Math.atan2(runs[0].x-from.x,runs[0].z-from.z),i=0;
  const site={x:pos.x,z:pos.z,hidden:new Set(),open:true,parts:near};
  const place=()=>{
   rig.pose({yaw,radius:4.2,height:1.5,curl:.55,kg:0});tracks.yaw=yaw;
   const on=land(pos.x,pos.z)+change(pos.x,pos.z);parts.forEach((p,k)=>Object.assign(near[k],p,{x:p.x+pos.x,z:p.z+pos.z,on}));site.x=pos.x;site.z=pos.z;
  };
  place();
  return {site,pos,get yaw(){return yaw},
   // True when something is in front of it and it has stopped.
   held:false,
   // Another way from where it is now.
   take(next){runs=next;i=0},
   // True once it is there.
   advance(dt,clear=()=>true){
    let left=dt*1.4;this.held=false;
    while(left>1e-6&&i<runs.length){
     const to=runs[i],dx=to.x-pos.x,dz=to.z-pos.z,d=hypot(dx,dz);
     if(d<1e-6){i++;continue}
     // It turns on the spot before it goes on.
     const turn=Math.atan2(Math.sin(Math.atan2(dx,dz)-yaw),Math.cos(Math.atan2(dx,dz)-yaw)),most=left*.6;
     if(abs(turn)>.02){yaw+=max(-most,min(most,turn));left-=min(left,abs(turn)/.6);if(abs(turn)>most)break}
     yaw=Math.atan2(dx,dz);const go=min(d,left),near=min(d,.4);
     if(!clear(pos,{x:pos.x+dx/d*max(go,near),z:pos.z+dz/d*max(go,near)})){this.held=true;break}
     pos.x+=dx/d*go;pos.z+=dz/d*go;left-=go;if(go===d)i++;
    }
    place();return i>=runs.length;
   }};
 }
 // A way for it to crawl from one spot to another, over sound ground. In runs
 // of straight lines, or null.
 function way(from,to,seen){
  const S=.75,n=round(hypot(to.x-from.x,to.z-from.z)/S)+40,open=new Map(),key=(i,j)=>i*4096+j,at=(i,j)=>({x:from.x+i*S,z:from.z+j*S});
  const clear=(x,z)=>{const w=seen.walls(x,z),k=w.at(x,z);if(k<0||w.berth[k]<2.3||seen.wet(x,z,0))return false;for(let i=0;i<9;i++)if(abs(seen.change(x+1.3*(i%3-1),z+1.3*((i/3|0)-1)))>.25)return false;return true};
  const free=(i,j)=>{const k=key(i,j);let f=open.get(k);if(f===undefined){const p=at(i,j);open.set(k,f=hypot(p.x-from.x,p.z-from.z)<2||hypot(p.x-to.x,p.z-to.z)<2||clear(p.x,p.z))}return f};
  const gi=(to.x-from.x)/S,gj=(to.z-from.z)/S,cost=new Map([[key(0,0),0]]),back=new Map(),done=new Set(),buckets=[[[0,0]]];
  for(let b=0;b<buckets.length;b++)for(const [i,j] of buckets[b]??[]){
   const k=key(i,j);if(done.has(k))continue;done.add(k);
   if(hypot(i-gi,j-gj)<1.5){
    const path=[to];for(let p=[i,j];p;p=back.get(key(...p)))path.unshift(at(...p));
    // Straighten it where nothing is in the way.
    const sight=(p,q)=>{const m=ceil(hypot(p.x-q.x,p.z-q.z)/.5);for(let e=0;e<=m;e++){const x=p.x+(q.x-p.x)*e/m,z=p.z+(q.z-p.z)*e/m;if(hypot(x-from.x,z-from.z)>2&&hypot(x-to.x,z-to.z)>2&&!clear(x,z))return false}return true};
    const runs=[];let p=from;for(let e=0;e<path.length;){let m=path.length-1;while(m>e&&!sight(p,path[m]))m--;runs.push(p=path[m]);e=m+1}
    return runs;
   }
   if(done.size>6000)return null;
   for(let u=-1;u<2;u++)for(let v=-1;v<2;v++){
    if(!u&&!v||abs(i+u)>n||abs(j+v)>n||!free(i+u,j+v)||u&&v&&(!free(i+u,j)||!free(i,j+v)))continue;
    const d=cost.get(k)+hypot(u,v),m=key(i+u,j+v);
    if(d<(cost.get(m)??Infinity)-1e-9){cost.set(m,d);back.set(m,[i,j]);const e=max(b,round(4*(d+hypot(i+u-gi,j+v-gj))));(buckets[e]??=[]).push([i+u,j+v])}
   }
  }
  return null;
 }
}
