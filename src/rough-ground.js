// Dug and piled ground as something to drive on. A window of it is kept round
// whoever asks, in metres above or below the natural lie, so a wheel can feel
// it many times a second. Nothing here knows which job moved the dirt.
import {NODE,TILE_NODES,tileKey,nodeAt} from './world-save.js';
import {live,changeAt} from './lay.js';

const N=112,CELLS=TILE_NODES**2,UNIT=10000,SIZE=81,HALF=40,{floor,ceil,min,max,abs}=Math;

export function roughGround(world,version=()=>0){
 const h=new Float32Array(N*N),loose=new Float32Array(N*N);
 let x0=NaN,z0=NaN,any=false,stamp='',from=null;
 const marks=()=>{let s=version()+'';for(const l of live)s+=','+l.soil.revision+':'+l.x+':'+l.z;return s};
 // Read again when somebody has moved dirt or the window has to follow.
 function look(x,z){
  const now=marks(),w=world(),i=nodeAt(x)-x0,j=nodeAt(z)-z0;
  if(now===stamp&&w===from&&i>=36&&j>=36&&i<N-36&&j<N-36)return;
  stamp=now;from=w;x0=nodeAt(x)-N/2;z0=nodeAt(z)-N/2;any=false;h.fill(0);loose.fill(0);
  for(let b=floor(z0/TILE_NODES);b*TILE_NODES<z0+N;b++)for(let a=floor(x0/TILE_NODES);a*TILE_NODES<x0+N;a++){
   const t=w.get(tileKey(a,b));if(t?.length!==CELLS*2)continue;
   const A=a*TILE_NODES,B=b*TILE_NODES;
   for(let v=max(z0,B);v<min(z0+N,B+TILE_NODES);v++)for(let u=max(x0,A);u<min(x0+N,A+TILE_NODES);u++){
    const m=u-A+(v-B)*TILE_NODES,f=t[m+CELLS]/UNIT,c=(t[m]<<16>>16)/UNIT,k=u-x0+(v-z0)*N;
    if(f||c)any=true;h[k]=f-c;loose[k]=f;
   }
  }
  // Live digs know better than the save. The first in the list wins.
  for(let n=live.length-1;n>=0;n--){
   const {soil}=live[n],{cut,fill}=soil.layers,a=nodeAt(live[n].x)-HALF,b=nodeAt(live[n].z)-HALF;
   for(let v=max(z0,b);v<min(z0+N,b+SIZE);v++)for(let u=max(x0,a);u<min(x0+N,a+SIZE);u++){
    const m=u-a+(v-b)*SIZE,k=u-x0+(v-z0)*N;h[k]=fill[m]-cut[m];loose[k]=fill[m];if(h[k]||fill[m])any=true;
   }
  }
 }
 function at(x,z){
  const u=x/NODE-x0,v=z/NODE-z0,i=floor(u),j=floor(v);
  if(!(i>=0&&j>=0&&i<N-1&&j<N-1))return changeAt(world(),x,z);
  if(!any)return 0;
  const a=u-i,b=v-j,k=i+j*N;
  return (h[k]*(1-a)+h[k+1]*a)*(1-b)+(h[k+N]*(1-a)+h[k+N+1]*a)*b;
 }
 const soft=(x,z)=>{const i=nodeAt(x)-x0,j=nodeAt(z)-z0;return i>=0&&j>=0&&i<N&&j<N?loose[i+j*N]:0};
 // Has anything been dug or piled within `r` of here?
 function touched(x,z,r){
  look(x,z);if(!any)return false;
  const i0=max(0,floor((x-r)/NODE)-x0),i1=min(N-1,ceil((x+r)/NODE)-x0),j0=max(0,floor((z-r)/NODE)-z0),j1=min(N-1,ceil((z+r)/NODE)-z0);
  for(let j=j0;j<=j1;j++)for(let k=i0+j*N;k<=i1+j*N;k++)if(abs(h[k])>.004)return true;
  return false;
 }
 // Every square metre that has changed inside a box, with how much the ground
 // steps within reach of a wheel there.
 function changed({west,east,north,south}){
  const w=world(),size=TILE_NODES*NODE,tiles=new Set(),out=[];
  for(let b=floor(north/size);b<=floor(south/size);b++)for(let a=floor(west/size);a<=floor(east/size);a++)if(w.get(tileKey(a,b)))tiles.add(a+','+b);
  for(const s of live)if(s.soil.revision!==0)for(let b=floor((s.z-10)/size);b<=floor((s.z+10)/size);b++)for(let a=floor((s.x-10)/size);a<=floor((s.x+10)/size);a++)tiles.add(a+','+b);
  for(const id of tiles){
   const [a,b]=id.split(',').map(Number);look((a+.5)*size,(b+.5)*size);if(!any)continue;
   for(let z=ceil(b*size);z<(b+1)*size;z++)for(let x=ceil(a*size);x<(a+1)*size;x++){
    if(x<west||x>east||z<north||z>south)continue;
    const i0=nodeAt(x-1)-x0,j0=nodeAt(z-1)-z0;let step=0,some=false;
    for(let j=j0;j<=j0+8;j++)for(let i=i0;i<=i0+8;i++){const k=i+j*N,c=h[k];if(abs(c)>.004)some=true;step=max(step,abs(h[k+1]-c),abs(h[k+N]-c))}
    if(some)out.push({x,z,step:step/NODE});
   }
  }
  return out;
 }
 return {at,soft,touched,changed,look};
}
