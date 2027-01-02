import {BLADE} from './blade.js';
import {LOOSE_DENSITY as loose,NATIVE_DENSITY as native} from './soil.js';

// How an operator works out what to do next with a bulldozer. Nothing here is
// remembered between passes: each one is planned from the ground as it is, so
// a job can be picked up after any interruption.
export const RAMP=.33; // rise over run that a loaded machine climbs easily
const full=4300,slice=.15,reach=1.6; // kg on the blade, metres per cut, half a pass
const body={front:2.9,back:2.6,half:1.95};
const area=.0625;

// Is this much ground, as a lane, clear of parked machines and on the pad?
export function laneClear(x,z,yaw,length,{blocks,pad}){
 const s=Math.sin(yaw),c=Math.cos(yaw);
 for(let d=-body.back;;d=Math.min(d+.5,length+body.front)){
  for(const l of [-body.half,0,body.half]){
   const px=x+l*c+d*s,pz=z-l*s+d*c;
   for(const b of blocks){
    const dx=px-b.x,dz=pz-b.z,bs=Math.sin(b.yaw),bc=Math.cos(b.yaw);
    if(Math.abs(dx*bc-dz*bs)<b.w/2+.15&&Math.abs(dx*bs+dz*bc)<b.d/2+.15)return false;
   }
  }
  const cx=x+d*s,cz=z+d*c;
  if(d>=0&&d<=length&&(cx<pad.west||cx>pad.east||cz<pad.north||cz>pad.south))return false;
  if(d>=length+body.front)return true;
 }
}

export const turning=(p,blocks)=>blocks.every(b=>{
 const dx=p.x-b.x,dz=p.z-b.z,s=Math.sin(b.yaw),c=Math.cos(b.yaw);
 return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-b.w/2),Math.max(0,Math.abs(dx*s+dz*c)-b.d/2))>3.3;
});
// Firm dirt on a node, above the original ground.
export const firm=(soil,p)=>soil.height(p.x,p.z)-soil.looseHeight(p.x,p.z);
export const missing=(soil,plan)=>plan.steep?plan.points.reduce((kg,p)=>kg+Math.max(0,(p.top-firm(soil,p))*native-soil.looseHeight(p.x,p.z)*loose)*area,0):
 plan.points.reduce((kg,p)=>kg+Math.max(0,(p.top??plan.level)-soil.height(p.x,p.z))*area*loose,0);

// Dirt goes up in thin layers, and the machine drives over each one before the
// next goes on. `plan.lift` is how high the layer being laid comes.
export const LIFT=.31,layer=top=>top/Math.ceil(top/LIFT-.01);
export const goal=(plan,p)=>Math.min(p.top??plan.level,plan.lift??99);
// Loose sides slip, so where they may slope the top is laid a little wide.
export const drawn=plan=>{
 if(plan.drawn)return plan.drawn;
 const marks=plan.points.filter(p=>!p.foot);
 if(plan.lift&&!plan.steep){
  const seen=new Set([...plan.points,...plan.cuts??[]].map(p=>p.x+','+p.z));
  for(const p of [...marks])for(const [u,v] of around){
   const x=p.x+u,z=p.z+v,k=x+','+z,r=Math.hypot(x,z);if(seen.has(k)||r<2.95||r>8.6)continue;
   seen.add(k);marks.push({x,z,top:p.top,extra:true});
  }
 }
 return plan.drawn=marks;
};
const around=[];for(let u=-.5;u<=.5;u+=.25)for(let v=-.5;v<=.5;v+=.25)if((u||v)&&Math.hypot(u,v)<=.3)around.push([u,v]);
export const lacking=(soil,plan)=>drawn(plan).reduce((kg,p)=>kg+Math.max(0,goal(plan,p)-soil.height(p.x,p.z))*area*loose,0);

// Soil that may be taken at a node of the source: a pile down to the original
// surface first, then the ground below it.
export const spare=(soil,p,floor)=>{
 const h=soil.height(p.x,p.z),pile=Math.min(soil.looseHeight(p.x,p.z),h-floor);
 return h<=floor?0:pile*area*loose+Math.max(0,h-floor-pile)*area*native;
};

// A borrow pit is a shallow bowl, so a machine can always drive out of it.
// One dug only by the excavator can have steeper sides.
// Each node carries the lowest level it may be cut to.
export function bowls({pits,ok},step=.25){
 const nodes=new Map();
 for(const {x,z,r,depth,side=RAMP} of pits)
  for(let j=Math.ceil((z-r)/step);j<=(z+r)/step;j++)for(let i=Math.ceil((x-r)/step);i<=(x+r)/step;i++){
   const p={x:i*step,z:j*step},d=r-Math.hypot(p.x-x,p.z-z),k=key(p.x,p.z);
   if(d<=0||!ok(p))continue;
   const far=Math.hypot(p.x,p.z),rim=depth>1.01?9:Math.max(.12,Math.min(.45*(8.4-far),.6*(far-2.95)));
   const low=-Math.min(depth,side*d,rim),was=nodes.get(k);
   if(!was)nodes.set(k,{...p,low});else was.low=Math.min(was.low,low);
  }
 return [...nodes.values()];
}
// Out of dirt: open the pits up a little, but not for ever.
export function widen(source){
 if(source.grown>=4)return false;
 source.grown++;
 for(const p of source.pits){p.r+=.3;p.depth=Math.max(p.depth,Math.min(1,p.depth+.08))}
 source.nodes=bowls(source);return true;
}

// The lowest the edge may go at a spot on the way to the drawn shape. Inside
// the pit that is its bowl, and close to the shape it is the ramp up to it.
function floorAt(level,pit,x,z,toShape){
 const ramp=level>0?level-RAMP*toShape:-9;
 const low=pit.get(key(x,z));
 return Math.max(low??0,ramp,low===undefined?Math.min(0,level):-9);
}
const key=(x,z)=>Math.round(x*4)+Math.round(z*4)*1000;
const coarse=[-1.5,-.75,0,.75,1.5];
const across=[-1.6,-1.2,-.8,-.4,0,.4,.8,1.2,1.6];

export function nextPass(soil,plan,at,site,avoid=[]){
 const marks=drawn(plan),tops=new Map(marks.map(p=>[key(p.x,p.z),goal(plan,p)]));
 const need=marks.map(p=>({x:p.x,z:p.z,kg:Math.max(0,goal(plan,p)-soil.height(p.x,p.z)-.03)*area*loose})).filter(p=>p.kg>0);
 if(!need.length)return null;
 const pit=new Map(plan.source.nodes.map(p=>[key(p.x,p.z),p.low])),found=[];
 for(let k=0;k<32;k++){
  const yaw=k*Math.PI/16-Math.PI,s=Math.sin(yaw),c=Math.cos(yaw);
  // One ramp is enough. Keep coming from the side it is on.
  if(plan.side!==undefined&&(!plan.lift||plan.lift>(plan.one??9))&&Math.cos(yaw-plan.side)<(plan.lift?.6:.9))continue;
  const put=p=>({kg:p.kg,s:p.x*s+p.z*c,l:p.x*c-p.z*s}),N=need.map(put),M=marks.map(p=>({s:p.x*s+p.z*c,l:p.x*c-p.z*s,t:goal(plan,p)}));
  let min=Infinity,max=-Infinity;for(const p of N){min=Math.min(min,p.l);max=Math.max(max,p.l)}
  for(let o=min-.9;o<=max+.9;o+=.45){
   let want=0,last=-Infinity,m0=Infinity;
   for(const p of N)if(Math.abs(p.l-o)<reach){want+=p.kg;last=Math.max(last,p.s)}
   if(want<4)continue;
   for(const p of M)if(Math.abs(p.l-o)<reach)m0=Math.min(m0,p.s);
   let foot=0,count=0;for(const p of M)if(Math.abs(p.l-o)<reach&&p.s<m0+.5){foot+=p.t;count++}
   foot/=count;
   // Walk back from the shape, counting the dirt a pass from there would bring.
   let have=0,from=null,part=null,got=0;
   for(let d=m0-.3;d>m0-13;d-=.25){
    let row=0,wall=false;
    for(const l of coarse){
     const x=d*s+(o+l)*c,z=d*c-(o+l)*s,h=soil.height(x,z),low=floorAt(foot,pit,x,z,m0-d);
     if(h<=low+.02)continue;
     // Somebody's finished wall or pile isn't ours to take.
     if(h>low+.55&&!pit.has(key(x,z))){wall=true;break}
     row+=h>.06?(h-Math.max(0,low))*loose:Math.min(slice,h-low)*native;
    }
    if(wall)break;
    row*=.25*.72;
    if(row<2)continue;
    have+=row;from=d;
    if(have<=full){part=d;got=have}
   }
   if(from===null||have<60)continue;
   for(const [b,kg] of part===from?[[from,have]]:[[part,got],[from,have]]){
    if(b===null||kg<60)continue;
    const begin=b-.35,end=last+(plan.level<.05?1.1:.45),useful=Math.min(kg,full,want*1.25+150)*Math.exp(-Math.max(0,kg-full)/2500);
    const sx=begin*s+o*c-BLADE.face*s,sz=begin*c-o*s-BLADE.face*c,run=end-begin;
    const turn=Math.abs(Math.atan2(Math.sin(yaw-at.yaw),Math.cos(yaw-at.yaw)));
    const time=run/2+Math.hypot(sx-at.x,sz-at.z)/1.9+turn*1.1+3;
    found.push({score:useful/time,yaw,o,begin,end,m0,foot,have:kg,want,start:{x:sx,z:sz},length:run});
   }
  }
 }
 found.sort((a,b)=>b.score-a.score);
 for(const f of found.slice(0,200)){
  if(avoid.some(a=>Math.hypot(a.start.x-f.start.x,a.start.z-f.start.z)<.5&&Math.cos(a.yaw-f.yaw)>.97))continue;
  // Room to turn on the spot before setting off.
  if(!turning(f.start,site.blocks))continue;
  if(!laneClear(f.start.x,f.start.z,f.yaw,f.length,site)||!level(soil,f.start,f.yaw))continue;
  return guide(soil,tops,pit,f);
 }
 return null;
}
// A last run over the top with the blade at the finished height takes the high
// spots off and drops them in the low ones. The blade is level from side to
// side, so on a slope it only runs straight up or down.
// With `layer` it spreads what the excavator has just put down instead.
export function gradePass(soil,plan,at,site,avoid=[],layer=false){
 const marks=(layer?drawn(plan):plan.points.filter(p=>!p.foot)).map(p=>({x:p.x,z:p.z,top:layer?goal(plan,p):p.top??plan.level})),tops=new Map(marks.map(p=>[key(p.x,p.z),p.top])),found=[];
 const pit=new Map(plan.source.nodes.map(p=>[key(p.x,p.z),p.low]));
 for(let k=0;k<32;k++){
  const yaw=k*Math.PI/16-Math.PI,s=Math.sin(yaw),c=Math.cos(yaw),P=marks.map(p=>({s:p.x*s+p.z*c,l:p.x*c-p.z*s,t:p.top,h:soil.height(p.x,p.z)}));
  let min=Infinity,max=-Infinity;for(const p of P){min=Math.min(min,p.l);max=Math.max(max,p.l)}
  for(let o=min;o<=max;o+=.4){
   const rows=new Map();let m0=Infinity,last=-Infinity,over=0,tilt=0;
   for(const p of P)if(Math.abs(p.l-o)<1.75){m0=Math.min(m0,p.s);last=Math.max(last,p.s);over+=Math.max(0,p.h-p.t-.05)*area*loose;const r=Math.round(p.s*4),q=rows.get(r);if(q){q[0]=Math.min(q[0],p.t);q[1]=Math.max(q[1],p.t)}else rows.set(r,[p.t,p.t])}
   if(over<(layer?500:120))continue;
   for(const [a,b] of rows.values())tilt+=b-a;if(tilt/rows.size>.12)continue;
   let foot=0,n=0;for(const p of P)if(Math.abs(p.l-o)<1.75&&p.s<m0+.4){foot+=p.t;n++}
   const begin=m0-.6,end=last+.6,sx=begin*s+o*c-BLADE.face*s,sz=begin*c-o*s-BLADE.face*c;
   found.push({yaw,o,begin,end,m0,foot:foot/n,have:over,want:over,start:{x:sx,z:sz},length:end-begin,[layer?'spread':'grade']:true,score:over/((end-begin)/2+Math.hypot(sx-at.x,sz-at.z)/1.9+6)});
  }
 }
 found.sort((a,b)=>b.score-a.score);
 for(const f of found.slice(0,200)){
  if(avoid.some(a=>Math.hypot(a.start.x-f.start.x,a.start.z-f.start.z)<.6&&Math.cos(a.yaw-f.yaw)>.97))continue;
  if(!turning(f.start,site.blocks)||!laneClear(f.start.x,f.start.z,f.yaw,f.length,site)||!level(soil,f.start,f.yaw))continue;
  return guide(soil,tops,pit,f);
 }
 return null;
}
// Once the shape stands, the operator cleans up round it: what spilled off the
// blade is pushed along the foot of the work and back into the strip it came
// from, with the blade held at the original ground. That fills the strip
// again and leaves it graded.
function strewn(soil,plan){
 const keep=new Set(plan.points.filter(p=>(p.top??plan.level)>.05).map(p=>key(p.x,p.z))),was=new Map((plan.was??[]).map(p=>[key(p.x,p.z),p.top]));
 const near=plan.steep&&!plan.easy?null:plan.points,sides=near&&new Map();
 if(near){const n=Math.ceil(Math.max(0,plan.level)/RAMP/.25);for(const p of near)for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){const t=(p.top??plan.level)-RAMP*.25*Math.hypot(i,j),k=key(p.x+i*.25,p.z+j*.25);if(t>.1&&!(sides.get(k)>=t))sides.set(k,t)}}
 const extra=(x,z)=>{
  const h=soil.height(x,z);if(h<.05)return h;
  // Loose sides may run out as gently as the way up. The blade stays off them.
  let top=Math.max(0,was.get(key(Math.round(x*4)/4,Math.round(z*4)/4))??0);
  if(near){top=Math.max(top,sides.get(key(x,z))??0);if(top>.1)return h>top+.35?h-top:-99}
  return Math.max(0,h-top);
 };
 const grid=new Map();for(let x=-9.25;x<=9.25;x+=.25)for(let z=-9.25;z<=9.25;z+=.25)if(Math.hypot(x,z)<9.3)grid.set(key(x,z),keep.has(key(x,z))||was.get(key(x,z))>.05?-99:extra(x,z));
 return grid;
}
export const spilled=(soil,plan)=>{let kg=0;for(const h of strewn(soil,plan).values())if(h>.05)kg+=h*area*loose;return kg};
export function sweepPass(soil,plan,at,site,avoid=[]){
 const grid=strewn(soil,plan),found=[];
 for(let k=0;k<32;k++){
  const yaw=k*Math.PI/16-Math.PI,s=Math.sin(yaw),c=Math.cos(yaw);
  for(let o=-8;o<=8;o+=.4){
   let kg=0,hole=0,begin=null,best=null;
   for(let d=-9.5;d<=9.5;d+=.25){
    let row=0,low=0,wall=false;
    for(const l of across){
     const h=grid.get(key(d*s+(o+l)*c,d*c-(o+l)*s))??0;if(h===-99){wall=true;break}
     if(h>.04)row+=h*.1*loose;else if(h<-.05)low-=h*.1*loose;
    }
    if(wall){kg=hole=0;begin=null;continue}
    if(row>6){begin??=d;kg+=row}
    if(begin===null)continue;
    hole+=low;
    if(hole>=Math.min(kg,full)*.9&&kg>200&&(!best||Math.min(kg,full)/(d-begin+14)>best.rate))best={rate:Math.min(kg,full)/(d-begin+14),begin,end:d+.3,kg};
   }
   if(!best)continue;
   const b=best.begin-.5,sx=b*s+o*c-BLADE.face*s,sz=b*c-o*s-BLADE.face*c,turn=Math.abs(Math.atan2(Math.sin(yaw-at.yaw),Math.cos(yaw-at.yaw)));
   found.push({yaw,o,begin:b,end:best.end,m0:b,have:best.kg,want:best.kg,start:{x:sx,z:sz},length:best.end-b,sweep:true,
    score:Math.min(best.kg,full)/((best.end-b)/2+Math.hypot(sx-at.x,sz-at.z)/1.9+turn*1.1+3)});
  }
 }
 found.sort((a,b)=>b.score-a.score);
 for(const f of found.slice(0,200)){
  if(avoid.some(a=>Math.hypot(a.start.x-f.start.x,a.start.z-f.start.z)<.7&&Math.cos(a.yaw-f.yaw)>.97))continue;
  if(!turning(f.start,site.blocks)||!laneClear(f.start.x,f.start.z,f.yaw,f.length,site)||!level(soil,f.start,f.yaw))continue;
  return {...f,edge:()=>0,along:(x,z)=>x*Math.sin(f.yaw)+z*Math.cos(f.yaw)};
 }
 return null;
}
// Somewhere the machine can sit without falling in or perching on a heap.
export function level(soil,p,yaw,most=.45){
 const s=Math.sin(yaw),c=Math.cos(yaw);let low=9,high=-9;
 for(const d of [-2.2,-1.1,0,1.1,2.2])for(const l of [-1.06,1.06]){
  const h=soil.height(p.x+l*c+d*s,p.z-l*s+d*c);low=Math.min(low,h);high=Math.max(high,h);
 }
 return high-low<most*1.6;
}

// The height to hold the edge at along a pass: shave the source, carry level,
// then climb to the finished height. The climb is built from the load itself.
function guide(soil,tops,pit,f){
 const s=Math.sin(f.yaw),c=Math.cos(f.yaw),step=.25,n=Math.ceil((f.end-f.begin)/step)+4,line=[];
 for(let i=0;i<n;i++){
  const d=f.begin+i*step;
  if(d>=f.m0){
   let t=0,k=0;for(const l of across){const h=tops.get(key(Math.round((d*s+(f.o+l)*c)*4)/4,Math.round((d*c-(f.o+l)*s)*4)/4));if(h!==undefined){t+=h;k++}}
   line.push(k?t/k:line.at(-1)??f.foot);continue;
  }
  // The blade is one straight edge, so neither corner may leave a step the
  // tracks can't climb backing out.
  let h=0,low=0,most=-9;
  for(const l of across){const x=d*s+(f.o+l)*c,z=d*c-(f.o+l)*s;h+=soil.height(x,z)/9;const v=floorAt(f.foot,pit,x,z,f.m0-d);low+=v/9;most=Math.max(most,v)}
  low=Math.max(low,most-.28);
  line.push(Math.max(low,h>.06?0:h-slice));
 }
 const edge=(x,z)=>{
  const u=Math.max(0,Math.min(n-1.001,(x*s+z*c-f.begin)/step)),i=Math.floor(u);
  return line[i]+(line[i+1]-line[i])*(u-i);
 };
 return {...f,edge,along:(x,z)=>x*s+z*c};
}

// A way round holes, heaps and parked machines, as straight runs.
export function route(soil,from,to,{blocks,pad}){
 const step=.5,w=Math.round((pad.east-pad.west)/step)+1,h=Math.round((pad.south-pad.north)/step)+1;
 const ok=new Int8Array(w*h);
 const free=(x,z)=>{
  for(const b of blocks){
   const dx=x-b.x,dz=z-b.z,bs=Math.sin(b.yaw),bc=Math.cos(b.yaw);
   if(Math.abs(dx*bc-dz*bs)<b.w/2+2.6&&Math.abs(dx*bs+dz*bc)<b.d/2+2.6)return false;
  }
  let low=9,high=-9;
  for(const dx of [-1.4,0,1.4])for(const dz of [-1.4,0,1.4]){const y=soil.height(x+dx,z+dz);low=Math.min(low,y);high=Math.max(high,y)}
  return high-low<.75;
 };
 const open=(i,j)=>{
  if(i<0||j<0||i>=w||j>=h)return false;
  const n=i+j*w;if(!ok[n])ok[n]=free(pad.west+i*step,pad.north+j*step)?1:-1;
  return ok[n]>0;
 };
 const cell=p=>[Math.round((p.x-pad.west)/step),Math.round((p.z-pad.north)/step)];
 const sight=(a,b)=>{const n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.4);for(let i=1;i<n;i++){const [u,v]=cell({x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n});if(!open(u,v))return false}return true};
 if(sight(from,to))return [to];
 const [si,sj]=cell(from),[ti,tj]=cell(to),cost=new Float64Array(w*h).fill(Infinity),back=new Int32Array(w*h).fill(-1);
 const queue=[[0,si+sj*w]];cost[si+sj*w]=0;
 while(queue.length){
  let k=0;for(let i=1;i<queue.length;i++)if(queue[i][0]<queue[k][0])k=i;
  const n=queue[k][1];queue[k]=queue.at(-1);queue.pop();
  const i=n%w,j=(n-i)/w;
  if(i===ti&&j===tj)break;
  for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
   const p=i+a,q=j+b,m=p+q*w;
   // It may start or finish hemmed in, so the ends are always allowed.
   if(!(p===ti&&q===tj)&&!open(p,q)&&Math.hypot(p-si,q-sj)>3)continue;
   if(p<0||q<0||p>=w||q>=h)continue;
   const d=cost[n]+Math.hypot(a,b);
   if(d<cost[m]-1e-9){cost[m]=d;back[m]=n;queue.push([d+Math.hypot(p-ti,q-tj),m])}
  }
 }
 const end=ti+tj*w;if(back[end]<0)return null;
 const path=[];for(let n=end;n>=0;n=back[n])path.unshift({x:pad.west+n%w*step,z:pad.north+Math.floor(n/w)*step});
 path[path.length-1]=to;
 const runs=[];let a=from;
 for(let i=0;i<path.length;){let j=path.length-1;while(j>i&&!sight(a,path[j]))j--;runs.push(a=path[j]);i=j+1}
 return runs;
}
