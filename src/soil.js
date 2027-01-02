// Local metres, +Z toward the viewer. Provisional densities in kg/m³.
// Disturbed earth bulks up, so a cubic metre of fill weighs less than a cut.
export const BUCKET_KG=1500,REACH_MIN=3.2,REACH_MAX=7.25;
// Put dirt down for good. Further out than this piece of ground goes, it lands
// at the edge instead of nowhere.
export function lay(soil,x,z,kg){
 if(!(kg>0)||soil.dump(x,z,kg))return;
 const r=Math.hypot(x,z)||1,k=Math.min(REACH_MAX-.1,Math.max((soil.inner||0)+.1,r))/r;soil.dump(x*k,z*k,kg);
}
const size=81,step=.25,half=(size-1)/2,area=step*step;
const native=1650,loose=1300,maxDepth=2.25;
export {native as NATIVE_DENSITY,loose as LOOSE_DENSITY};
const offsets=[1,-1,size,-size,size+1,size-1,1-size,-size-1];
const slope=offsets.map((_,n)=>step*.7*(n<4?1:Math.SQRT2));
const index=(x,z)=>x+half+(z+half)*size;
// A road cuts the corner of the grid. Blades keep to the bare earth, and may
// only bring spilled dirt back in from outside it.
const bare=(i,j)=>Math.hypot(i,j)*step<=9.25;
// The flat map opens this far round the excavator. Cuts must stay inside it.
const diggable=n=>Math.hypot(n%size-half,Math.floor(n/size)-half)*step<=8.3;

// Is this spot bare earth that can carry a pile, in metres?
export const inGround=(x,z)=>Math.hypot(x,z)<=9.2&&Math.hypot(x,z)>=2.9;

// Keep the perimeter level and leave room for interpolation at the tracks.
// With no excavator standing in the middle, that is open ground too.
const [ringed,whole]=[2.2+step*Math.SQRT2,-1].map(least=>{
 const open=new Uint8Array(size*size);
 for(let z=1-half;z<half;z++)for(let x=1-half;x<half;x++)if(step*Math.hypot(x,z)>least)open[index(x,z)]=1;
 return open;
});

function sample(field,x,z){
 const u=x/step,v=z/step,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
 if(i< -half||j< -half||i>=half||j>=half)return 0;
 const n=index(i,j);
 return (field[n]*(1-a)+field[n+1]*a)*(1-b)+(field[n+size]*(1-a)+field[n+size+1]*a)*b;
}

// `inner` is how near the middle can be dug: nothing stands there when it is
// zero. `beyond` gives the height past the edge. `lie` is the natural height at each node, for dirt that comes to rest
// on a hillside. Heights here are always measured from the natural ground.
export function createSoil(saved=null,{inner=REACH_MIN,lie=null,beyond=null}={}){
 const open=inner?ringed:whole;
 // Says where nothing may be dug or piled, because something stands there.
 const shutter={shut:null};
 const reachable=(x,z)=>{const r=Math.hypot(x,z);return r>=inner-1e-7&&r<=REACH_MAX+1e-7};
 const cut=new Float64Array(size*size),fill=new Float64Array(size*size);
 const far=(x,z)=>Math.abs(x)>=half*step||Math.abs(z)>=half*step;
 const height=(x,z)=>beyond&&far(x,z)?beyond(x,z):sample(fill,x,z)-sample(cut,x,z);
 let revision=0,dugKg=0,looseKg=0;
 if(saved){
  cut.set(saved.cut);fill.set(saved.fill);revision=1;
  for(let n=0;n<cut.length;n++){dugKg+=cut[n]*area*native;looseKg+=fill[n]*area*loose}
 }

 // A marked node has an absolute target, usually below the original ground.
 // A negative depth trims a pile down to that height above it. A
 // shallower target in a backfilled trench leaves part of the fill intact.
 function column(x,z,depth,limit){
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(depth)||
     depth<-maxDepth*2||depth>maxDepth||!Number.isInteger(x/step)||!Number.isInteger(z/step)||Math.hypot(x,z)>8.6)return 0;
  const n=index(x/step,z/step);
  // The sides of the bucket reach a little past the rings, but only to clear
  // what lies on top of the ground there.
  if(!reachable(x,z)&&!(depth<=0&&open[n]))return 0;
  const keep=Math.max(0,cut[n]-depth);
  const top=Math.max(0,fill[n]-keep)*area*loose;
  const base=Math.max(0,depth-cut[n])*area*native;
  const available=top+base;
  if(limit===undefined||!available)return available;

  // Take loose soil first. Set completed layers exactly to grade so a
  // second pass over the same cells never collects rounding residue.
  const kg=Math.min(limit,available);
  const skim=Math.min(top,kg),dig=kg-skim;
  if(skim){
   fill[n]=skim===top?keep:fill[n]-skim/(area*loose);
   looseKg=Math.max(0,looseKg-skim);
  }
  if(dig){
   cut[n]=kg===available?depth:cut[n]+dig/(area*native);
   dugKg+=dig;
  }
  // The next dump settles the whole batch, independent of node order.
  revision++;
  return kg;
 }
 function quoteCut(x,z,depth){return column(x,z,depth)}
 function cutTo(x,z,depth,limitKg){
  return Number.isFinite(limitKg)&&limitKg>0?column(x,z,depth,limitKg):0;
 }

 // Raise one node to a level with loose soil. Returns the weight it took.
 function fillTo(x,z,level,limitKg=Infinity){
  if(![x,z,level].every(Number.isFinite)||!(limitKg>0)||Math.abs(x)>=half*step||Math.abs(z)>=half*step)return 0;
  const n=index(Math.round(x/step),Math.round(z/step));
  if(!open[n])return 0;
  const kg=Math.min(limitKg,(level-fill[n]+cut[n])*area*loose);
  if(!(kg>0))return 0;
  fill[n]+=kg/(area*loose);looseKg+=kg;revision++;return kg;
 }

 // Tamp the loose soil on a node down to firm earth, no higher than `top`.
 // Firm earth is denser, so it sinks, and it stands up on its own. Above the
 // original ground it is stored as a cut of less than nothing.
 function pack(x,z,top){
  const n=index(Math.round(x/step),Math.round(z/step));
  const h=Math.min(fill[n],Math.max(0,top+cut[n])*native/loose),kg=h*area*loose;
  if(!open[n]||!(kg>0))return 0;
  fill[n]=Math.max(0,fill[n]-h);cut[n]-=kg/(area*native);looseKg-=kg;dugKg-=kg;revision++;return kg;
 }
 // A tap near the toe of a heap selects its connected mass. A bucket can
 // only take material near the teeth, even if two heaps have run together.
 function pile(x,z){
  let nearest=-1,best=.75**2;
  for(let j=Math.round(z/step)-3;j<=Math.round(z/step)+3;j++)
   for(let i=Math.round(x/step)-3;i<=Math.round(x/step)+3;i++){
    if(Math.abs(i)>=half||Math.abs(j)>=half)continue;
    const n=index(i,j),r2=(i*step-x)**2+(j*step-z)**2;
    if(fill[n]>0&&r2<=best){best=r2;nearest=n}
   }
  const cells=new Set();
  if(nearest>=0)cells.add(nearest);
  for(const n of cells)for(const d of offsets)if(fill[n+d]>0)cells.add(n+d);
  return cells;
 }
 function pileKg(x,z){
  if(!(Math.abs(x)<half*step&&Math.abs(z)<half*step))return 0;
  let h=0;
  for(const n of pile(x,z))h+=fill[n];
  return h*area*loose;
 }

 // Relax each unstable column down its steepest face. Transfer the same
 // thickness to its neighbour, leaving the underlying cut untouched.
 // A blade holds soil back, so nothing slides into the nodes it covers.
 // Level a place for a machine to stand in the middle. What comes off the high
 // side is trodden down on the low side, so nothing is gained or lost.
 function pad(r=1.9,edge=.8){
  if(!lie)return;
  const n0=Math.ceil((r+edge)/step),want=[];let sum=0,all=0;
  for(let j=-n0;j<=n0;j++)for(let i=-n0;i<=n0;i++){
   const w=Math.min(1,(r+edge-Math.hypot(i,j)*step)/edge);if(w<=0)continue;
   const n=index(i,j),d=(lie[n]-lie[index(0,0)]-fill[n])*w;want.push([n,d,w]);sum+=d;all+=w;
  }
  for(const [n,d,w] of want)cut[n]+=d-sum*w/all;
  revision++;
 }
 function settle(i0=-half,i1=half,j0=-half,j1=half,held=null){
  if(!looseKg)return;
  for(let pass=0;pass<120;pass++){
   let moved=false;
   for(let j=j0;j<=j1;j++)for(let n=index(i0,j),end=index(i1,j);n<=end;n++)if(fill[n]>0){
    const y=fill[n]-cut[n]+(lie?lie[n]:0);
    let dest=0,drop=.001;
    for(let k=0;k<8;k++){
     const m=n+offsets[k],excess=y-(fill[m]-cut[m])-(lie?lie[m]:0)-slope[k];
     if(open[m]&&excess>drop&&!held?.has(m)){drop=excess;dest=m}
    }
    if(!dest)continue;
    const slide=Math.min(fill[n],drop/2);
    fill[n]-=slide;fill[dest]+=slide;moved=true;
   }
   if(!moved)break;
  }
 }

 function scoop(x,z,looseOnly=false){
  if(!reachable(x,z))return 0;
  const heap=pile(x,z),moving=heap.size>0;
  if(looseOnly&&!moving)return 0;
  const density=moving?loose:native,limit=Math.min(BUCKET_KG,density);
  let remaining=limit/(area*density),taken=0;
  const candidates=[];
  const reach=moving?2.65:1.26;
  for(let j=Math.ceil((z-reach)/step);j<=(z+reach)/step;j++)
   for(let i=Math.ceil((x-reach)/step);i<=(x+reach)/step;i++){
    const n=index(i,j),r2=(i*step-x)**2+(j*step-z)**2;
    if(!open[n]||r2>=reach**2||moving&&!heap.has(n))continue;
    const weight=1-r2/reach**2;
    const available=moving?fill[n]:maxDepth*Math.min(1,weight*1.65)-cut[n];
    if(available>0)candidates.push({n,available,weight:moving?Math.sqrt(fill[n])*(.65+.35*weight):weight**2});
   }
  // Allocate by bucket profile, redistributing any part that hit the
  // bottom or ran out of loose soil. Never top up a partial pile with turf.
  while(remaining>1e-10){
   let sum=0;
   for(const c of candidates)if(c.available)sum+=c.weight;
   if(!sum)break;
   const portion=remaining/sum;
   for(const c of candidates)if(c.available){
    const take=portion*c.weight;
    const h=c.available-take<1e-12?c.available:take;
    if(moving)fill[c.n]-=h;
    else cut[c.n]+=h;
    taken+=h;remaining-=h;c.available-=h;
   }
  }
  if(!taken)return 0;
  const kg=remaining<1e-10?limit:taken*area*density;
  if(moving)looseKg=looseKg-kg<1e-9?0:looseKg-kg;
  else dugKg+=kg;
  settle();revision++;
  return kg;
 }

 // Nodes in a strip across a machine facing yaw: within reach either side of
 // x,z and from back to front along the way it points.
 function strip(x,z,yaw,reach,back,front,use){
  const s=Math.sin(yaw),c=Math.cos(yaw),r=Math.hypot(reach,Math.max(-back,front));
  for(let j=Math.max(1-half,Math.ceil((z-r)/step));j<=Math.min(half-1,(z+r)/step);j++)
   for(let i=Math.max(1-half,Math.ceil((x-r)/step));i<=Math.min(half-1,(x+r)/step);i++){
    const dx=i*step-x,dz=j*step-z,v=dx*s+dz*c;
    if(v>=back&&v<=front&&Math.abs(dx*c-dz*s)<=reach&&open[index(i,j)]&&(bare(i,j)||fill[index(i,j)]>0))use(index(i,j),v,i,j);
   }
 }
 // A blade whose face is at x,z clears everything above edge and leaves it
 // on the ground just ahead. Returns the weight moved.
 function shove(x,z,yaw,edge){
  const held=new Set(),work=[],s=Math.sin(yaw),c=Math.cos(yaw);
  strip(x,z,yaw,1.78,-.55,.12,(n,v,i,j)=>{held.add(n);if(fill[n]-cut[n]>edge+1e-4)work.push({n,v,i,j})});
  let kg=0;
  for(const {n,v,i,j} of work){
   const d=(.4-v)/step,u=i+s*d,w=j+c*d,a=Math.floor(u),b=Math.floor(w),to=[];
   let sum=0;
   for(const [p,q,k] of [[a,b,(a+1-u)*(b+1-w)],[a+1,b,(u-a)*(b+1-w)],[a,b+1,(a+1-u)*(w-b)],[a+1,b+1,(u-a)*(w-b)]]){
    if(k<1e-6||Math.abs(p)>=half||Math.abs(q)>=half||!bare(p,q)&&Math.hypot(p,q)>=Math.hypot(i,j))continue;
    const m=index(p,q);if(open[m]&&!held.has(m)){to.push([m,k]);sum+=k}
   }
   // At the edge of the worksite there is nowhere to put it, so it stays.
   if(!sum)continue;
   const over=fill[n]-cut[n]-edge,top=Math.min(fill[n],over),base=diggable(n)?Math.min(over-top,Math.max(0,maxDepth-cut[n])):0;
   if(!top&&!base)continue;
   fill[n]-=top;cut[n]+=base;
   const dug=base*area*native,weight=top*area*loose+dug;
   dugKg+=dug;looseKg+=dug;kg+=weight;
   for(const [m,k] of to)fill[m]+=weight/(area*loose)*k/sum;
  }
  if(!kg)return 0;
  const reach=16,i=Math.round((x+1.2*s)/step),j=Math.round((z+1.2*c)/step),fit=v=>Math.max(-half,Math.min(half,v));
  settle(fit(i-reach),fit(i+reach),fit(j-reach),fit(j+reach),held);revision++;
  return kg;
 }
 // Firm earth on a node breaks up under a sharp load. It weighs the same.
 function crumble(n,h){
  const d=diggable(n)&&open[n]?Math.min(h,maxDepth-cut[n]):0;if(!(d>0))return 0;
  const kg=d*area*native;cut[n]+=d;fill[n]+=kg/(area*loose);dugKg+=kg;looseKg+=kg;revision++;return kg;
 }
 // Something heavy is lying in loose dirt. `under` maps each node beneath it
 // to the highest the dirt there may stand. The rest is squeezed out to the
 // nearest open ground, ahead of it first when it is being pushed along.
 function squeeze(under,vx=0,vz=0){
  const speed=Math.hypot(vx,vz),held=new Set();let kg=0,i0=half,i1=-half,j0=half,j1=-half;
  for(const [n,top] of under)if(fill[n]-cut[n]>top-.06)held.add(n);
  for(const [n,top] of under){
   const over=Math.min(fill[n],fill[n]-cut[n]-top);if(!(over>.002))continue;
   const i=n%size-half,j=Math.floor(n/size)-half;let to=-1,least=Infinity;
   for(let k=0;k<16;k++){
    const s=Math.sin(k*Math.PI/8),c=Math.cos(k*Math.PI/8),cost=speed>.03?1.25-.6*(s*vx+c*vz)/speed:1;
    for(let d=1;d<36&&d*cost<least;d++){
     const a=Math.round(i+s*d),b=Math.round(j+c*d);if(Math.abs(a)>=half||Math.abs(b)>=half)break;
     const m=index(a,b);if(held.has(m))continue;
     if(open[m]){least=d*cost;to=m}
     break;
    }
   }
   if(to<0)continue;
   fill[n]-=over;fill[to]+=over;kg+=over*area*loose;
   for(const m of [n,to]){const a=m%size-half,b=Math.floor(m/size)-half;i0=Math.min(i0,a);i1=Math.max(i1,a);j0=Math.min(j0,b);j1=Math.max(j1,b)}
  }
  if(!kg)return 0;
  const fit=v=>Math.max(-half,Math.min(half,v));
  settle(fit(i0-5),fit(i1+5),fit(j0-5),fit(j1+5),held);revision++;
  return kg;
 }
 // What the blade is leaning on: loose weight, and metres of firm earth.
 function ahead(x,z,yaw,edge){
  let kg=0,firm=0,count=0;
  strip(x,z,yaw,1.78,.12,2.6,(n,v)=>{
   kg+=Math.max(0,Math.min(fill[n],fill[n]-cut[n]-edge))*area*loose;
   if(v<.5){count++;if(cut[n]<maxDepth&&diggable(n))firm+=Math.max(0,-cut[n]-edge)}
  });
  return {kg,firm:count?firm/count:0};
 }

 function dump(x,z,kg){
  if(!reachable(x,z)||!(kg>0&&Number.isFinite(kg)))return 0;
  const i=Math.round(x/step),j=Math.round(z/step),n=index(i,j);
  // Start with a narrow stream, then let the material spill down the banks.
  fill[n]+=kg/(area*loose);
  looseKg+=kg;
  settle();revision++;
  return kg;
 }
 return {size,step,maxDepth,inner,lie,lieAt:(x,z)=>lie?sample(lie,x,z):0,copy:(layers={cut,fill})=>Object.assign(createSoil(layers,{inner,lie,beyond}),shutter),get shut(){return shutter.shut},set shut(f){shutter.shut=f},layers:{cut,fill},quoteCut,cutTo,fillTo,pack,pad,settle:()=>{settle();revision++},height,depth:(x,z)=>Math.max(0,-height(x,z)),loose:pileKg,
  looseHeight:(x,z)=>sample(fill,x,z),scoop,dump,shove,crumble,squeeze,ahead,
  touch(){revision++},get revision(){return revision},get looseKg(){return looseKg},get dugKg(){return dugKg}};
}
