// Water nobody is looking at. Run a short stretch in full detail, measure how
// fast every column is rising or falling, then skip ahead at that rate. The
// skip ends before any column has changed much, so a filling pond is followed
// all the way to the point where it spills. Once nothing is changing the area
// goes to sleep: what flows in flows out in known shares, at no cost at all.
const BURST=8,RISE=.1,WORTH=120,TAIL=60,BLOCK=16;

export function createAway(water){
 const {nx,nz,depth,area}=water,wide=Math.ceil(nx/BLOCK),before=new Float32Array(depth.length);
 const tally=new Uint32Array(256),blocks=new Float64Array(wide*Math.ceil(nz/BLOCK));
 let rest=null,calm=0,last=0,most=0,watch=0,seen=null;
 const join=(a,b)=>a?a.map((v,i)=>v+b[i]):b;

 // Compare with the snapshot taken span seconds ago. o is m³ out since then.
 function judge(span,o,inflow){
  // Ripples cancel out within a block. A pond that is filling does not.
  // Ignore the quickest 1% of wet columns, where a front is passing by.
  tally.fill(0);blocks.fill(0);
  let wet=0,over=0,change=0;
  for(let i=0;i<depth.length;i++){
   if(depth[i]<.005&&before[i]<.005)continue;
   const c=depth[i]-before[i];
   wet++;blocks[(i%nx>>4)+(i/nx>>4)*wide]+=c;
   tally[Math.min(255,Math.abs(c)*2000|0)]++;
  }
  most=255;
  while(most>0&&(over+=tally[most])<wet*.01)most--;
  most=(most+1)/2000/span;
  for(const c of blocks)change+=Math.abs(c);
  change*=area/span;
  // Resting: under 2% of the river is going into or out of storage.
  calm=change<Math.max(.002,.02*inflow)?calm+1:0;
  const sum=o.reduce((a,v)=>a+v,0)/span;
  if(calm>1)rest={inflow,out:o.map(v=>sum>1e-9?v/span*(inflow/sum):0)};
  const steady=Math.abs(change-last)<.15*change;
  last=change;
  return steady&&!calm;
 }
 return {
  wake(){rest=null;calm=last=watch=0;seen=null},
  get asleep(){return !!rest},
  // A generator, so the caller can spread the work over many frames.
  // Returns m³ out of each exit over the whole time.
  *pass(seconds,inflow){
   let left=seconds,total=null;
   if(rest&&Math.abs(rest.inflow-inflow)>Math.max(.15,.1*rest.inflow))this.wake();
   while(left>1e-6){
    if(rest){total=join(total,rest.out.map(v=>v*left));break}
    if(left<=BURST*1.5){
     // Short turns add up, so an area left alone still gets to sleep.
     if(!watch){before.set(depth);seen=null}
     water.run(left);
     const o=water.takeOut();
     total=join(total,o);seen=join(seen,o);watch+=left;
     if(watch>=BURST/2){judge(watch,seen,inflow);watch=0}
     break;
    }
    watch=0;
    for(let k=0;k<BURST/2;k++){water.run(1);yield 1-left/seconds}
    total=join(total,water.takeOut());
    before.set(depth);
    water.run(BURST/2);left-=BURST;
    const o=water.takeOut(),span=BURST/2;
    total=join(total,o);yield 1-left/seconds;
    // A skip stirs up ripples that take a minute to die down. Only a slow,
    // steady rise is worth it, and quick changes are worked out in full.
    const worth=judge(span,o,inflow),skip=Math.min(left-TAIL,RISE/most);
    if(!worth||skip<WORTH)continue;
    let stored=0;
    for(let i=0;i<depth.length;i++){
     const c=(depth[i]-before[i])*skip/span,was=depth[i];
     depth[i]=Math.max(0,was+Math.max(-RISE,Math.min(RISE,c)));
     stored+=depth[i]-was;
    }
    // Whatever came in and wasn't stored went out.
    const gone=Math.max(0,inflow*skip-stored*area),sum=o.reduce((a,v)=>a+v,0);
    total=join(total,o.map(v=>sum>1e-9?v/sum*gone:gone/o.length));
    left-=skip;last=0;water.disturbed();
   }
   return total??[];
  }
 };
}
export function finish(job){let r;do r=job.next();while(!r.done);return r.value}
