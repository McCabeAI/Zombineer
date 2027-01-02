// Hills in the far view, which is painted flat. Sunlit sides go paler and warm
// and the sides turned away go dark, over whatever ground has been painted.
// Heights are kept in tiles and worked out a few at a time, so moving the map
// never waits for them. Until the fine ones are there, coarse ones stand in.
import {land,shore} from './land.js';

const SOFT=[1,2,1,2,4,2,1,2,1].map(n=>n/16);
const N=16,{floor,ceil,min,max,log2,exp}=Math,DRY=1e6,NONE=new Float32Array(N*N).fill(DRY);
export function createHillshade(sheet){
 const tiles=new Map(),board=sheet(1,1),c=board.getContext('2d');let wants=[],spare=[];
 const idOf=(k,i,j)=>((k+8)*65536+(i+32768))*65536+j+32768;
 function make(k,i,j){
  const r=2**k,h=new Float32Array(N*N);
  for(let b=0,n=0;b<N;b++)for(let a=0;a<N;a++,n++){const x=(i*N+a)*r,z=(j*N+b)*r;h[n]=land(x,z)+(shore(x,z).d<.5*r?DRY:0)}
  tiles.set(idOf(k,i,j),h);if(tiles.size>1400)tiles.delete(tiles.keys().next().value);return h;
 }
 // Three to six pixels from one height to the next.
 const levelFor=s=>max(1,min(7,ceil(log2(3.2/s))));
 const box=({x0,x1,z0,z1},k)=>{const r=2**k;return {k,r,i0:floor(x0/r)-1,j0:floor(z0/r)-1,nx:ceil(x1/r)-floor(x0/r)+3,nz:ceil(z1/r)-floor(z0/r)+3}};
 function missing({k,i0,j0,nx,nz}){
  const out=[];for(let j=floor(j0/N);j*N<j0+nz;j++)for(let i=floor(i0/N);i*N<i0+nx;i++)if(!tiles.has(idOf(k,i,j)))out.push([k,i,j]);
  return out;
 }
 // Lay the shade over the ground of a view. `g` draws in metres.
 function draw(g,v,ms=5){
  const strong=min(1,max(0,(v.s-.1)/.08));wants=[];spare=[];if(!strong)return;
  let b=box(v,levelFor(v.s));wants=missing(b);
  // Coarse heights reach past the edges, so they are there when the map moves.
  const over=.45*(v.x1-v.x0),deep=.3*(v.z1-v.z0);spare=missing(box({x0:v.x0-over,x1:v.x1+over,z0:v.z0-deep,z1:v.z1+deep},b.k+2));
  if(wants.length){b=box(v,b.k+2);const until=performance.now()+ms;for(const t of missing(b)){if(performance.now()>until)break;make(...t)}}
  const {k,r,i0,j0,nx,nz}=b,H=new Float32Array(nx*nz);
  for(let j=floor(j0/N);j*N<j0+nz;j++)for(let i=floor(i0/N);i*N<i0+nx;i++){
   const t=tiles.get(idOf(k,i,j))??NONE,x0=max(i0,i*N),x1=min(i0+nx,i*N+N);
   for(let z=max(j0,j*N);z<min(j0+nz,j*N+N);z++){const from=x0-i*N+(z-j*N)*N;H.set(t.subarray(from,from+x1-x0),x0-i0+(z-j0)*nx)}
  }
  // Banks a few feet high would turn into a tangle of thin lines from up here,
  // so each height is rounded off with the ones beside it.
  const R=H.slice();for(let z=1;z<nz-1;z++)for(let x=1;x<nx-1;x++){
   const n=x+z*nx,l=[n-nx-1,n-nx,n-nx+1,n-1,n,n+1,n+nx-1,n+nx,n+nx+1];let t=0;
   for(let i=0;i<9;i++)t+=H[l[i]]*SOFT[i];if(t<DRY/32)R[n]=t;
  }
  board.width=nx;board.height=nz;const image=c.createImageData(nx,nz),p=image.data,up=(1.9+.5*log2(r))/(2*r);
  for(let z=1;z<nz-1;z++)for(let x=1;x<nx-1;x++){
   const n=x+z*nx;if(R[n]>DRY/2)continue;
   const a=R[n-1],b=R[n+1],d=R[n-nx],e=R[n+nx];if(max(a,b,d,e)>DRY/2)continue;
   // The same sun as close up, high in the west-south-west. Gentle slopes are
   // steepened to show, and steep ones eased so that mountains keep their shape.
   // Crests catch the light and gullies stay dark.
   const steep=1/(1+.9*up*Math.hypot(b-a,e-d)),u=(b-a)*up*steep,w=(e-d)*up*steep,crest=(R[n]-(a+b+d+e)/4)*up*.8,
    sun=(.6*u+.74-.31*w)/Math.sqrt(1+u*u+w*w)/.74-1+crest/(1+1.6*Math.abs(crest));
   if(sun>0){p[4*n]=255;p[4*n+1]=246;p[4*n+2]=190;p[4*n+3]=255*strong*.55*(1-exp(-2.6*sun))}
   else{p[4*n]=18;p[4*n+1]=38;p[4*n+2]=58;p[4*n+3]=255*strong*.58*(1-exp(2.2*sun))}
  }
  c.putImageData(image,0,0);
  g.imageSmoothingEnabled=true;g.imageSmoothingQuality='low';
  g.drawImage(board,(i0-.5)*r,(j0-.5)*r,nx*r,nz*r);
 }
 return {draw,
  // Work out heights the last view still lacks. True once there are none left.
  tend(until){
   const due=wants.length>0;while(wants.length&&performance.now()<until)make(...wants.pop());
   while(!wants.length&&spare.length&&performance.now()<until){const t=spare.pop();if(!tiles.has(idOf(...t)))make(...t)}
   return due&&!wants.length;
  },
  get busy(){return wants.length>0||spare.length>0},
  // The same for a view that may come next.
  ahead(v,until){if(v.s<=.1)return true;for(const t of missing(box(v,levelFor(v.s)))){if(performance.now()>until)return false;make(...t)}return true}};
}
