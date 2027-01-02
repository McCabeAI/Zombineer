// Digs and moved water on the flat map that very wide views are painted on.
// Each map square that somebody has changed is a small picture, kept until the
// ground there changes again.
import {NODE,TILE_NODES as N} from './world-save.js';
import {nodeIn,live} from './lay.js';
import {sites} from './sites.js';

const {floor,ceil,min,max,abs}=Math,SPAN=N*NODE,M=32,STEP=N/M,PAD=2,clamp=t=>t<0?0:t>1?1:t;
export function createDugMap(sheet){
 const tiles=new Map(),waters=new Map();let seen=-1;
 // What to compare, so that a square is painted again only when it changed.
 const mark=(world,a,b)=>{
  let r=world.get('ground/'+a+','+b);
  for(const s of live)if(s.x>a*SPAN-11&&s.x<a*SPAN+SPAN+11&&s.z>b*SPAN-11&&s.z<b*SPAN+SPAN+11)r=(r?1:2)+':'+s.x+','+s.z+':'+s.soil.revision;
  return r;
 };
 function paint(world,a,b){
  const W=M+2*PAD,h=new Float32Array(W*W),{home}=sites;let any=false;
  for(let j=0,k=0;j<W;j++)for(let i=0;i<W;i++,k++){
   const u=a*N+(i-PAD)*STEP,v=b*N+(j-PAD)*STEP,[c,f]=nodeIn(world,u,v);
   if(abs(u*NODE-home.x)<10.3&&abs(v*NODE-home.z)<10.3)continue;
   h[k]=f-c;if(abs(h[k])>.02)any=true;
  }
  if(!any)return null;
  const c=sheet(M,M),g=c.getContext('2d'),image=g.createImageData(M,M),p=image.data;
  for(let j=0;j<M;j++)for(let i=0;i<M;i++){
   const k=i+PAD+(j+PAD)*W,n=4*(i+j*M);let near=abs(h[k])>.02?1:0;
   if(!near)for(const d of [1,-1,W,-W])if(abs(h[k+d])>.02)near=.55;
   if(!near)continue;
   // The same sun as the hills. Holes are darker, heaps are redder.
   const sun=(h[k-1]-h[k+1])*-.55+(h[k-W]-h[k+W])*.3,light=clamp(.84-sun*.5+(h[k]<0?max(-.3,h[k]*.16):0));
   const loose=clamp(h[k]*2);
   p[n]=(176+6*loose)*light;p[n+1]=(132-20*loose)*light;p[n+2]=(88-22*loose)*light;p[n+3]=235*near;
  }
  g.putImageData(image,0,0);return c;
 }
 function water(b){
  const w=b.view.size?b.view:b.water,{size:n,depth,rest}=w;let t=waters.get(b);
  if(t&&t.version===w.version)return t.c;
  if(!t){t={c:sheet(n,n)};waters.set(b,t)}
  t.version=w.version;
  const g=t.c.getContext('2d'),image=g.createImageData(n,n),p=image.data;
  for(let k=0,q=0;k<n*n;k++,q+=4){
   if(rest[k]<=.02&&depth[k]>.03){p[q]=50;p[q+1]=142;p[q+2]=170;p[q+3]=255*clamp(.55+depth[k])}
   else if(rest[k]>.05&&depth[k]<.03){p[q]=150;p[q+1]=118;p[q+2]=82;p[q+3]=235}
  }
  g.putImageData(image,0,0);return t.c;
 }
 const all=()=>[...sites.waters.fars,...sites.waters.list.filter(b=>b.water.touched)];
 return {
  // Has anything that can be seen from up here changed?
  get version(){return sites.version+all().reduce((n,b)=>n+(b.view.size?b.view.version:0),0)+live.reduce((n,s)=>n+(s.soil?.revision??0),0)},
  // `g` draws in metres on the ground.
  draw(g,{s,x0,x1,z0,z1}){
   if(s<.5)return;const {world}=sites.home;if(!world)return;
   g.imageSmoothingEnabled=true;
   for(let b=floor(z0/SPAN);b*SPAN<z1;b++)for(let a=floor(x0/SPAN);a*SPAN<x1;a++){
    const id=a+','+b,m=mark(world,a,b);if(m===undefined)continue;
    let t=tiles.get(id);if(!t||t.m!==m){t={m,c:paint(world,a,b)};tiles.set(id,t);if(tiles.size>400)tiles.delete(tiles.keys().next().value)}
    if(t.c)g.drawImage(t.c,a*SPAN-NODE,b*SPAN-NODE,SPAN,SPAN);
   }
   const now=all();for(const b of waters.keys())if(!now.includes(b))waters.delete(b);
   for(const b of now)if(b.x+b.half>x0&&b.x-b.half<x1&&b.z+b.half>z0&&b.z-b.half<z1){const c=water(b),q=b.half*2*c.width/(c.width-1);g.drawImage(c,b.x-q/2,b.z-q/2,q,q)}
  }};
}
