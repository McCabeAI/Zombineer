// Shallow water on the same 0.25 m node grid as the dirt. Each node is a
// column of water standing on the ground, and each pair of neighbours has a
// flux between them that gravity speeds up and the bed slows down. This is
// the local-inertia form of the shallow water equations (Bates 2010, with
// the de Almeida 2012 averaging). Water is only ever moved, so none is lost.
//
// Metres, seconds and m³/s. Index is x + z * nx, like a ground tile.
// Grass holds back the last eighth of an inch, so a spill stops spreading.
const G=9.81,BLOCK=8,DRY=.003,STIR=.0015;
export const ROUGH=.045;

// held(dt), if given, runs after every step, for edges that feed or drain.
export function createWater({nx,nz,step=.25,ground,exits=[],rough=ROUGH,held=null,slip=false,lull=false}){
 const n=nx*nz,area=step*step;
 const depth=new Float32Array(n),qx=new Float32Array(n),qz=new Float32Array(n);
 const next=new Float32Array(n),keep=new Float32Array(n);
 // qx[i] crosses from node i to i+1. qz[i] crosses from node i to i+nx.
 const bx=Math.ceil(nx/BLOCK),bz=Math.ceil(nz/BLOCK);
 const awake=new Uint8Array(bx*bz);
 // With lull, water that keeps the same flow and level is left to run as it is.
 // Its blocks hold their flow: `rim` ones, beside worked ones, still add up what
 // crosses them each step, and `calm` ones all at once every eighth step. So
 // none is lost, and a river costs only where something is going on.
 const lively=new Uint8Array(bx*bz),held0=new Uint8Array(bx*bz);
 const wasD=lull?new Float32Array(n):null,wasX=lull?new Float32Array(n):null,wasZ=lull?new Float32Array(n):null;
 let pinned=new Set(),rim=[],calm=[],since=0,rounds=0;
 let blocks=[],on=0,ticks=0,deepest=1,inlets=[],time=0;
 const edge=[];
 exits.forEach((exit,id)=>{for(const i of exit.nodes)edge.push({i,id,run:Math.sqrt(exit.slope??.003)/rough})});
 const out=new Float64Array(exits.length);

 // Bed drag needs h^(7/3). A table is several times faster than the power.
 const drag=new Float32Array(4097);
 for(let k=1;k<=4096;k++)drag[k]=G*rough*rough/((k+.5)/1024)**(7/3);
 const friction=h=>h>.06?drag[Math.min(4096,h*1024|0)]:G*rough*rough/(h*h*Math.cbrt(h));

 // Only blocks with water in them, and their neighbours, are worked on.
 const each=(b,fn)=>{
  const x0=b%bx*BLOCK,z0=(b/bx|0)*BLOCK,x1=Math.min(nx,x0+BLOCK),z1=Math.min(nz,z0+BLOCK);
  for(let z=z0;z<z1;z++)for(let x=x0,i=x0+z*nx;x<x1;x++,i++)fn(i,x,z);
 };
 // None of these touch the edge of the window.
 function pour(list,k){
  for(const b of list){
   const x0=b%bx*BLOCK,z0=(b/bx|0)*BLOCK;
   for(let z=z0;z<z0+BLOCK;z++)for(let i=x0+z*nx,e=i+BLOCK;i<e;i++){const d=depth[i]+k*(qx[i-1]-qx[i]+qz[i-nx]-qz[i]);depth[i]=d>0?d:0}
  }
 }
 // What has crossed the calm blocks since they were last added up.
 function addUp(){
  if(!since)return;
  const k=since;since=0;
  pour(calm,k);
 }
 // Which blocks have anything going on: a level that moves by a hair, or a
 // flow that changes. Everything beside them is worked out too.
 function listen(){
  const turn=rounds++%4===0;
  for(let b=0;b<awake.length;b++){
   if(!awake[b]){lively[b]=1;continue}
   if(turn&&!held0[b]||lively[b]===2){}else if(lively[b])continue;
   let stir=lively[b]===2;
   const x0=b%bx*BLOCK,z0=(b/bx|0)*BLOCK,x1=Math.min(nx,x0+BLOCK),z1=Math.min(nz,z0+BLOCK);
   for(let z=z0;z<z1&&!stir;z++)for(let i=x0+z*nx,e=x1+z*nx;i<e;i++)
    if(Math.abs(depth[i]-wasD[i])>STIR||Math.abs(qx[i]-wasX[i])>STIR*20||Math.abs(qz[i]-wasZ[i])>STIR*20
     // Shallow water that is running out could be empty before the next look.
     ||depth[i]<.1&&depth[i]+2.2*(qx[i-1]-qx[i]+(z?qz[i-nx]:0)-qz[i])<0){stir=true;break}
   lively[b]=stir?1:0;
  }
  return turn;
 }
 function wake(){
  if(lull)addUp();
  const wet=new Uint8Array(bx*bz);
  deepest=.05;
  for(let b=0;b<wet.length;b++){
   const x0=b%bx*BLOCK,z0=(b/bx|0)*BLOCK,x1=Math.min(nx,x0+BLOCK),z1=Math.min(nz,z0+BLOCK);
   for(let z=z0;z<z1;z++)for(let i=x0+z*nx,e=x1+z*nx;i<e;i++){
    const d=depth[i];
    if(d>DRY){wet[b]=1;if(d>deepest)deepest=d}
   }
  }
  for(const b of pinned)wet[b]=1;
  for(const p of inlets)wet[(p.i%nx>>3)+(p.i/nx>>3)*bx]=1;
  const was=awake.slice();
  awake.fill(0);
  for(let b=0;b<wet.length;b++)if(wet[b]){
   const x=b%bx,z=b/bx|0;
   for(let w=Math.max(0,z-1);w<=Math.min(bz-1,z+1);w++)for(let u=Math.max(0,x-1);u<=Math.min(bx-1,x+1);u++)awake[u+w*bx]=1;
  }
  blocks=[];on=0;
  if(lull){
   for(let b=0;b<awake.length;b++)if(awake[b]&&!was[b])lively[b]=1;
   const turn=listen(),now=new Uint8Array(bx*bz);
   for(let b=0;b<awake.length;b++)if(awake[b]){
    const x=b%bx,z=b/bx|0;
    // The edge of the window feeds and drains, so it is always worked out.
    if(!x||!z||x===bx-1||z===bz-1||pinned.has(b))now[b]=1;
    if(lively[b])for(let w=Math.max(0,z-1);w<=Math.min(bz-1,z+1);w++)for(let u=Math.max(0,x-1);u<=Math.min(bx-1,x+1);u++)now[u+w*bx]=1;
   }
   rim=[];calm=[];deepest=.05;
   for(let b=0;b<awake.length;b++){
    const hold=awake[b]&&!now[b]?1:0,x=b%bx,z=b/bx|0;
    if(hold){
     if(!held0[b])each(b,i=>{wasD[i]=depth[i];wasX[i]=qx[i];wasZ[i]=qz[i];keep[i]=1});
     (now[b-1]||now[b+1]||now[b-bx]||now[b+bx]?rim:calm).push(b);
    }else if(awake[b]){
     if(turn||held0[b])each(b,i=>{wasD[i]=depth[i];wasX[i]=qx[i];wasZ[i]=qz[i]});
     if(wet[b])each(b,i=>{if(depth[i]>deepest)deepest=depth[i]});
    }
    held0[b]=hold;
   }
  }
  for(let b=0;b<awake.length;b++){
   if(held0[b])continue;
   const x0=b%bx*BLOCK,z0=(b/bx|0)*BLOCK,x1=Math.min(nx,x0+BLOCK),z1=Math.min(nz,z0+BLOCK);
   if(awake[b]){
    on++;
    const last=blocks.at(-1);
    if(last&&last.z0===z0&&last.x1===x0)last.x1=x1;else blocks.push({x0,z0,x1,z1});
   }
   else if(was[b])for(let z=z0;z<z1;z++){const a=x0+z*nx,e=x1+z*nx;qx.fill(0,a,e);qz.fill(0,a,e)}
  }
 }
 // Two-way gravity waves stay calm only below half of the usual limit. Any
 // longer step makes deep pits boil.
 const stable=()=>Math.min(1/30,.45*step/Math.sqrt(G*deepest*1.15));

 function face(a,b,q,before,after,dt){
  const ga=ground[a],gb=ground[b],ya=ga+depth[a],yb=gb+depth[b];
  const h=(ya>yb?ya:yb)-(ga>gb?ga:gb);
  if(h<=DRY)return 0;
  const mean=.8*q+.1*(before+after);
  let v=(mean-G*h*dt*(yb-ya)/step)/(1+dt*(q<0?-q:q)*friction(h));
  if(v*v<=G*h*h*h)return v;
  const top=h*Math.sqrt(G*h);
  return v>0?top:-top;
 }
 function tick(dt){
  if(ticks++%8===0)wake();
  const r=dt/step;
  // A still neighbour is usually a bank. With slip, a bank doesn't drag on the
  // water running past it, so a river keeps the pace its bed gives it. Two
  // loops, so that water without it loses no speed to the choice.
  if(slip)for(const {x0,z0,x1,z1} of blocks)for(let z=z0;z<z1;z++)for(let x=x0,i=x0+z*nx;x<x1;x++,i++){
   const a=qx[i],b=qz[i];
   next[i]=x<nx-1&&(depth[i]>DRY||depth[i+1]>DRY)?face(i,i+1,a,x&&qx[i-1]||a,qx[i+1]||a,dt):0;
   keep[i]=z<nz-1&&(depth[i]>DRY||depth[i+nx]>DRY)?face(i,i+nx,b,z&&qz[i-nx]||b,qz[i+nx]||b,dt):0;
  }
  else for(const {x0,z0,x1,z1} of blocks)for(let z=z0;z<z1;z++)for(let x=x0,i=x0+z*nx;x<x1;x++,i++){
   next[i]=x<nx-1&&(depth[i]>DRY||depth[i+1]>DRY)?face(i,i+1,qx[i],x?qx[i-1]:0,qx[i+1],dt):0;
   keep[i]=z<nz-1&&(depth[i]>DRY||depth[i+nx]>DRY)?face(i,i+nx,qz[i],z?qz[i-nx]:0,qz[i+nx],dt):0;
  }
  // Nothing is changed on the way into water that holds its flow.
  if(rim.length)for(const b of rim){
   const x=b%bx*BLOCK,z=(b/bx|0)*BLOCK;
   if(x)for(let j=z,e=Math.min(nz,z+BLOCK);j<e;j++)next[x-1+j*nx]=qx[x-1+j*nx];
   if(z)for(let i=x+(z-1)*nx,e=Math.min(nx,x+BLOCK)+(z-1)*nx;i<e;i++)keep[i]=qz[i];
  }
  for(const {x0,z0,x1,z1} of blocks)for(let z=z0;z<z1;z++){
   const a=x0+z*nx,e=x1+z*nx;
   qx.set(next.subarray(a,e),a);qz.set(keep.subarray(a,e),a);
  }
  if(rim.length)for(const b of rim){const x=b%bx*BLOCK,z=(b/bx|0)*BLOCK;if(z&&held0[b-bx])for(let i=x+(z-1)*nx,e=Math.min(nx,x+BLOCK)+(z-1)*nx;i<e;i++)keep[i]=1}
  // A column can't give away more than it holds.
  for(const {x0,z0,x1,z1} of blocks)for(let z=z0;z<z1;z++)for(let x=x0,i=x0+z*nx;x<x1;x++,i++){
   const give=(qx[i]>0?qx[i]:0)+(qz[i]>0?qz[i]:0)-(x&&qx[i-1]<0?qx[i-1]:0)-(z&&qz[i-nx]<0?qz[i-nx]:0);
   const d=depth[i];
   keep[i]=give*r>d?d/(give*r):1;
  }
  for(const {x0,z0,x1,z1} of blocks)for(let z=z0;z<z1;z++)for(let x=x0,i=x0+z*nx;x<x1;x++,i++){
   const a=qx[i],b=qz[i];
   if(a)qx[i]=a*keep[a>0?i:i+1];
   if(b)qz[i]=b*keep[b>0?i:i+nx];
  }
  for(const {x0,z0,x1,z1} of blocks)for(let z=z0;z<z1;z++)for(let x=x0,i=x0+z*nx;x<x1;x++,i++){
   const d=depth[i]+r*((x?qx[i-1]:0)-qx[i]+(z?qz[i-nx]:0)-qz[i]);
   depth[i]=d>0?d:0;
  }
  pour(rim,r);since+=r;
  for(const p of inlets)depth[p.i]+=p.rate*dt/area;
  for(const e of edge){
   if(exits[e.id].shut)continue;
   const d=depth[e.i];
   if(d<=DRY)continue;
   const lost=Math.min(d,d*Math.cbrt(d*d)*e.run*r);
   depth[e.i]-=lost;out[e.id]+=lost*area;
  }
  if(held)held(dt);
  time+=dt;
 }
 // Cover exactly this many seconds in stable steps. Returns steps taken.
 function run(seconds){
  let left=seconds,steps=0;
  while(left>1e-9){
   const limit=stable(),dt=left<=limit?left:left<2*limit?left/2:limit;
   tick(dt);left-=dt;steps++;
  }
  return steps;
 }
 // Share a flow among inlet nodes, more where the channel is deeper.
 function inflow(nodes,weights,total){
  let sum=0;for(const w of weights)sum+=w;
  inlets=sum?nodes.map((i,k)=>({i,rate:total*weights[k]/sum})):[];
 }
 function volume(){if(lull)addUp();let v=0;for(let i=0;i<n;i++)v+=depth[i];return v*area}
 function takeOut(){const o=Array.from(out);out.fill(0);return o}
 return {nx,nz,step,area,depth,qx,qz,ground,exits,run,inflow,volume,takeOut,
  // Call after dirt moves. Water stays on its column and finds its own way.
  disturbed(){ticks=0;if(lull){addUp();lively.fill(1)}},
  // The same when dirt moved at one node only, so the rest may stay calm.
  stir(i){ticks=0;lively[(i%nx>>3)+(i/nx>>3)*bx]=2},
  // Nodes that other water runs into are always worked out.
  pin(nodes){pinned=new Set(nodes.map(i=>(i%nx>>3)+(i/nx>>3)*bx));ticks=0},
  still(){qx.fill(0);qz.fill(0);ticks=0},
  get time(){return time},get awake(){return on/(bx*bz)}};
}
