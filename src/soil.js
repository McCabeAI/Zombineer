// Local metres, +Z toward the viewer. Provisional densities in kg/m³.
// Disturbed earth bulks up, so a cubic metre of fill weighs less than a cut.
export const BUCKET_KG=1500,REACH_MIN=3.2,REACH_MAX=7.25;
const size=81,step=.25,half=(size-1)/2,area=step*step;
const native=1650,loose=1300,maxDepth=2.25;
export {native as NATIVE_DENSITY,loose as LOOSE_DENSITY};
const offsets=[1,-1,size,-size,size+1,size-1,1-size,-size-1];
const slope=offsets.map((_,n)=>step*.7*(n<4?1:Math.SQRT2));
function reachable(x,z){
 const r=Math.hypot(x,z);
 return r>=REACH_MIN-1e-7&&r<=REACH_MAX+1e-7;
}
const index=(x,z)=>x+half+(z+half)*size;

// Keep the perimeter level and leave room for interpolation at the tracks.
const open=new Uint8Array(size*size);
for(let z=1-half;z<half;z++)for(let x=1-half;x<half;x++)
 if(step*Math.hypot(x,z)>2.2+step*Math.SQRT2)open[index(x,z)]=1;

function sample(field,x,z){
 const u=x/step,v=z/step,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
 if(i< -half||j< -half||i>=half||j>=half)return 0;
 const n=index(i,j);
 return (field[n]*(1-a)+field[n+1]*a)*(1-b)+(field[n+size]*(1-a)+field[n+size+1]*a)*b;
}

export function createSoil(saved=null){
 const cut=new Float64Array(size*size),fill=new Float64Array(size*size);
 const height=(x,z)=>sample(fill,x,z)-sample(cut,x,z);
 let revision=0,dugKg=0,looseKg=0;
 if(saved){
  cut.set(saved.cut);fill.set(saved.fill);revision=1;
  for(let n=0;n<cut.length;n++){dugKg+=cut[n]*area*native;looseKg+=fill[n]*area*loose}
 }

 // A marked node has an absolute target below the original ground. A
 // shallower target in a backfilled trench leaves part of the fill intact.
 function column(x,z,depth,limit){
  if(!Number.isFinite(x)||!Number.isFinite(z)||!Number.isFinite(depth)||
     depth<0||depth>maxDepth||!Number.isInteger(x/step)||!Number.isInteger(z/step)||!reachable(x,z))return 0;
  const n=index(x/step,z/step);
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
 function settle(){
  if(!looseKg)return;
  for(let pass=0;pass<120;pass++){
   let moved=false;
   for(let n=0;n<fill.length;n++)if(fill[n]>0){
    const y=fill[n]-cut[n];
    let dest=0,drop=.001;
    for(let k=0;k<8;k++){
     const m=n+offsets[k],excess=y-(fill[m]-cut[m])-slope[k];
     if(open[m]&&excess>drop){drop=excess;dest=m}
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

 function dump(x,z,kg){
  if(!reachable(x,z)||!(kg>0&&Number.isFinite(kg)))return 0;
  const i=Math.round(x/step),j=Math.round(z/step),n=index(i,j);
  // Start with a narrow stream, then let the material spill down the banks.
  fill[n]+=kg/(area*loose);
  looseKg+=kg;
  settle();revision++;
  return kg;
 }
 return {size,step,maxDepth,layers:{cut,fill},quoteCut,cutTo,height,depth:(x,z)=>Math.max(0,-height(x,z)),loose:pileKg,
  looseHeight:(x,z)=>sample(fill,x,z),scoop,dump,
  get revision(){return revision},get looseKg(){return looseKg},get dugKg(){return dugKg}};
}
