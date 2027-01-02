// Draws everything the crews have dug or piled, anywhere on the map, on the
// real lie of the land. The change is read tile by tile from the world, so the
// picture never depends on which job made it. Only ground that has changed is
// drawn here. The map's own sheet opens up over it, cell by cell.
import * as T from 'three';
import {NODE,TILE_NODES as N,tileKey} from './world-save.js';
import {live} from './lay.js';
import {land} from './land.js';

const {min,max,floor,ceil,hypot,abs,sqrt}=Math,PAD=6,W=N+1+2*PAD,CELLS=N*N,UNIT=10000,SIZE=81,HALF=40;
const clamp=t=>t<0?0:t>1?1:t,mix=(a,b,t)=>a+(b-a)*t,mod=(a,n)=>((a%n)+n)%n;
// How far bare earth shows round the work, in metres.
const APRON=.95;
// A steady number for every spot on the map.
const speck=(i,j,k)=>{let n=Math.imul(i,374761393)+Math.imul(j,668265263)+Math.imul(k,1274126177);n=Math.imul(n^n>>>13,1103515245);return ((n^n>>>16)>>>0)/4294967296-.5};

// One map square's worth, with the nodes round it.
function read(world,tx,tz,home,h,f){
 h.fill(0);f.fill(0);let any=false;
 const i0=tx*N-PAD,j0=tz*N-PAD;
 for(let b=floor(j0/N);b*N<j0+W;b++)for(let a=floor(i0/N);a*N<i0+W;a++){
  const t=world.get(tileKey(a,b));if(!t||t.length!==CELLS*2)continue;
  for(let j=max(j0,b*N);j<min(j0+W,b*N+N);j++)for(let i=max(i0,a*N),m=i-a*N+(j-b*N)*N,k=i-i0+(j-j0)*W;i<min(i0+W,a*N+N);i++,m++,k++){
   const loose=t[m+CELLS]/UNIT;f[k]=loose;h[k]=loose-(t[m]<<16>>16)/UNIT;if(h[k]||loose)any=true;
  }
 }
 const over=(s,put)=>{
  const x0=Math.round(s.x/NODE)-HALF,z0=Math.round(s.z/NODE)-HALF;
  for(let j=max(j0,z0);j<min(j0+W,z0+SIZE);j++)for(let i=max(i0,x0);i<min(i0+W,x0+SIZE);i++)put(i-i0+(j-j0)*W,i-x0+(j-z0)*SIZE);
 };
 for(let n=live.length-1;n>=0;n--){const {cut,fill}=live[n].soil.layers;over(live[n],(k,m)=>{f[k]=fill[m];h[k]=fill[m]-cut[m];if(h[k]||fill[m])any=true})}
 // Iron Ridge draws its own.
 if(home)over(home,k=>{h[k]=f[k]=0});
 return any;
}
// Metres to the nearest changed node, near enough.
function spread(h,f,out){
 const D=NODE,E=NODE*Math.SQRT2;
 for(let k=0;k<W*W;k++)out[k]=abs(h[k])>.002||f[k]>.002?0:9;
 for(let j=0,k=0;j<W;j++)for(let i=0;i<W;i++,k++){let d=out[k];if(!d)continue;if(i)d=min(d,out[k-1]+D);if(j){d=min(d,out[k-W]+D);if(i)d=min(d,out[k-W-1]+E);if(i<W-1)d=min(d,out[k-W+1]+E)}out[k]=d}
 for(let j=W-1,k=W*W-1;j>=0;j--)for(let i=W-1;i>=0;i--,k--){let d=out[k];if(!d)continue;if(i<W-1)d=min(d,out[k+1]+D);if(j<W-1){d=min(d,out[k+W]+D);if(i<W-1)d=min(d,out[k+W+1]+E);if(i)d=min(d,out[k+W-1]+E)}out[k]=d}
}
// Twice the detail through a smooth curve, so a ditch dug cell by cell has a
// clean lip. See soil-render.js.
function smooth(src,i0,j0,w,d,out,rows){
 const m=2*w-1,q=2*d-1,mid=(a,b,c,e)=>(a+23*(b+c)+e)/48;
 for(let j=-2;j<d+2;j++)for(let i=0;i<m;i++){
  const k=i0+(i>>1)+(j0+j)*W;
  rows[i+(j+2)*m]=i&1?mid(src[k-1],src[k],src[k+1],src[k+2]):(src[k-1]+4*src[k]+src[k+1])/6;
 }
 for(let j=0;j<q;j++)for(let i=0;i<m;i++){
  const k=i+((j>>1)+2)*m;
  out[i+j*m]=j&1?mid(rows[k-m],rows[k],rows[k+m],rows[k+2*m]):(rows[k-m]+4*rows[k]+rows[k+m])/6;
 }
}
const R=(2*N+1)**2,H=new Float32Array(R),F=new Float32Array(R),L=new Float32Array(R),A=new Float32Array(R),rows=new Float32Array((2*N+1)*(N+6)),far=new Float32Array(W*W);
const lies=new Map();
function lieOf(tx,tz){
 const id=tx+','+tz;let l=lies.get(id);if(l)return l;
 l=new Float32Array(W*W);const datum=land((tx+.5)*N*NODE,(tz+.5)*N*NODE);
 for(let j=0,k=0;j<W;j++)for(let i=0;i<W;i++,k++)l[k]=land((tx*N-PAD+i)*NODE,(tz*N-PAD+j)*NODE)-datum;
 l.datum=datum;lies.set(id,l);if(lies.size>40)lies.delete(lies.keys().next().value);return l;
}
function build(mesh,tx,tz,h,f,lie){
 // Only the part that has changed, and the bare earth round it.
 spread(h,f,far);
 let a=W,b=-1,c=W,d=-1;const reach=APRON+.3;
 for(let j=PAD;j<=PAD+N;j++)for(let i=PAD;i<=PAD+N;i++)if(far[i+j*W]<reach){a=min(a,i);b=max(b,i);c=min(c,j);d=max(d,j)}
 mesh.visible=b>=0;if(b<0)return;
 a=max(PAD,a-1);b=min(PAD+N,b+1);c=max(PAD,c-1);d=min(PAD+N,d+1);
 const w=b-a+1,q=d-c+1;if(w<2||q<2){mesh.visible=false;return}
 const m=2*w-1,n=2*q-1,count=m*n;
 smooth(h,a,c,w,q,H,rows);smooth(f,a,c,w,q,F,rows);smooth(far,a,c,w,q,A,rows);
 // At the rim the lie stays as it is, or a sharp bank would poke through.
 // Inside, the dig has worn it smooth.
 smooth(lie,a,c,w,q,L,rows);
 for(let j=0,k=0;j<n;j++)for(let i=0;i<m;i++,k++){const o=a+(i>>1)+(c+(j>>1))*W,e=i&1,t=j&1?W:0;L[k]=mix(L[k],(lie[o]+lie[o+e]+lie[o+t]+lie[o+e+t])/4,clamp(A[k]*3))}
 let g=mesh.geometry;
 if(!g.attributes.position||g.attributes.position.count<count){
  g.dispose();g=mesh.geometry=new T.BufferGeometry();const room=min(R,ceil(count*1.4));
  for(const [name,k] of [['position',3],['normal',3],['color',4]])g.setAttribute(name,new T.BufferAttribute(new Float32Array(room*k),k));
  g.setIndex(new T.BufferAttribute(new Uint32Array(room*6),1));g.boundingSphere=new T.Sphere(new T.Vector3(N*NODE/2,0,N*NODE/2),60);
 }
 const P=g.attributes.position.array,Q=g.attributes.normal.array,C=g.attributes.color.array,I=g.index.array,half=NODE/2;
 for(let j=0,k=0;j<n;j++)for(let i=0;i<m;i++,k++){
  const u=2*(tx*N-PAD+a)+i,v=2*(tz*N-PAD+c)+j,x=u*half,z=v*half,p=u>>1,o=v>>1;
  const fleck=(speck(p,o,1)+speck(p+(u&1),o+(v&1),1))/2,grain=(speck(p,o,2)+speck(p+(u&1),o+(v&1),2))/2;
  const y=H[k],loosely=F[k],edge=.16*Math.sin(2*x+z)+.1*Math.cos(3*z-x)+.5*fleck;
  const tone=1+.072*Math.sin(x*1.8+z)*Math.cos(z*1.3)+fleck*.215+grain*.095;
  let red=.495*tone,green=.288*tone,blue=.132*tone;
  const alpha=A[k]<.62?1:clamp((APRON+edge*.5-A[k])*4);
  const below=clamp(-y*7),loose=clamp(loosely*16),built=clamp((y-loosely)*9);
  const s=i>1?H[k-2]:y,e=i<m-2?H[k+2]:y,t=j>1?H[k-2*m]:y,r=j<n-2?H[k+2*m]:y;
  let graded=0;
  if((loose||built)&&i>1&&j>1&&i<m-2&&j<n-2)graded=.8*max(loose,built)*clamp((.3-hypot(s-e,t-r))*12)*clamp(1.4-44*abs(y-(s+e+t+r)/4));
  if(below){const strata=Math.sin((y+L[k])*13+edge*.8),k2=(.84+.21*strata+fleck*.22)*max(.16,1+y*.9);red=mix(red,.36*k2,below);green=mix(green,.151*k2,below);blue=mix(blue,.059*k2,below)}
  if(built){const k2=(.9+.13*Math.sin(y*42)+fleck*.14)*(.8+.2*clamp(y));red=mix(red,.43*k2,built);green=mix(green,.2*k2,built);blue=mix(blue,.083*k2,built)}
  if(loose){const k2=(.54+.63*clamp(y*1.15))*(1+fleck*.81+grain*.33);red=mix(red,.32*k2,loose);green=mix(green,.122*k2,loose);blue=mix(blue,.042*k2,loose)}
  if(graded){const k2=1.15*(1+fleck*.14+grain*.1);red=mix(red,.47*k2,graded);green=mix(green,.245*k2,graded);blue=mix(blue,.112*k2,graded)}
  const ls=i>1?L[k-2]:L[k],le=i<m-2?L[k+2]:L[k],lt=j>1?L[k-2*m]:L[k],lr=j<n-2?L[k+2*m]:L[k];
  const wide=(i>1)+(i<m-2),deep=(j>1)+(j<n-2);
  let nx=(s+ls-e-le)/(wide*NODE),nz=(t+lt-r-lr)/(deep*NODE),ny=1,len=hypot(nx,1,nz);nx/=len;nz/=len;ny/=len;
  const side=1-.5*clamp((y-loosely)*9)*clamp(1.6*(1-ny));
  if(y>0&&loose){const rough=.95*loose*(1-.85*graded);nx+=speck(p,o,3)*rough;nz+=speck(p,o,4)*rough;len=hypot(nx,ny,nz);nx/=len;ny/=len;nz/=len}
  P[3*k]=x-tx*N*NODE;P[3*k+1]=y+L[k]+(alpha<1?.012:.004);P[3*k+2]=z-tz*N*NODE;
  Q[3*k]=nx;Q[3*k+1]=ny;Q[3*k+2]=nz;C[4*k]=red*side;C[4*k+1]=green*side;C[4*k+2]=blue*side;C[4*k+3]=alpha;
 }
 let o=0;
 for(let j=0;j<n-1;j++)for(let i=0;i<m-1;i++){
  const p=i+j*m,q=p+m,r=q+1,s=p+1;if(!C[4*p+3]&&!C[4*q+3]&&!C[4*r+3]&&!C[4*s+3])continue;
  if(abs(P[3*p+1]-P[3*r+1])<abs(P[3*q+1]-P[3*s+1])-1e-6){I[o++]=p;I[o++]=q;I[o++]=r;I[o++]=p;I[o++]=r;I[o++]=s}
  else{I[o++]=p;I[o++]=q;I[o++]=s;I[o++]=q;I[o++]=r;I[o++]=s}
 }
 g.setDrawRange(0,o);for(const k in g.attributes)g.attributes[k].needsUpdate=true;g.index.needsUpdate=true;
}

// Opens a material's ground wherever `holes` marks it.
export function openings(materials){
 const map={value:null},at={value:new T.Vector4(0,0,1,0)};
 for(const material of materials){
  const before=material.onBeforeCompile.bind(material);
  material.onBeforeCompile=(shader,renderer)=>{
   before(shader,renderer);Object.assign(shader.uniforms,{holes:map,holesAt:at});
   shader.vertexShader='uniform vec4 holesAt;varying vec2 vHole;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vHole=((modelMatrix*vec4(transformed,1.)).xz-holesAt.xy)*holesAt.z;');
   shader.fragmentShader='uniform sampler2D holes;uniform vec4 holesAt;varying vec2 vHole;\n'+shader.fragmentShader.replace('#include <logdepthbuf_fragment>','#include <logdepthbuf_fragment>\n if(holesAt.w>0.&&vHole.x>0.&&vHole.y>0.&&vHole.x<1.&&vHole.y<1.&&texture2D(holes,vHole).r>.5)discard;');
  };
 }
 return {map,at};
}
const M=1024;
export function dugGround(scene,material,grounds){
 const hole=openings(grounds),bits=new Uint8Array(M*M),texture=new T.DataTexture(bits,M,M,T.RedFormat);
 texture.magFilter=texture.minFilter=T.NearestFilter;texture.needsUpdate=true;hole.map.value=texture;
 const patches=new Map(),h=new Float32Array(W*W),f=new Float32Array(W*W);
 let mat=null,view='',version=-1,stamps='',ox=0,oz=0,cell=NODE,seen=null;
 const dug={update,changed:()=>{version=-1},get any(){return patches.size>0},
  // Is the ground here dug up or buried?
  at(x,z){if(!patches.size)return false;const i=floor((x-ox)/cell+.5),j=floor((z-oz)/cell+.5);return i>=0&&j>=0&&i<M&&j<M&&bits[i+j*M]>0}};
 return dug;
 // Returns true when what is dug in view is not what it was.
 function update(world,box,now,home){
  const size=N*NODE,x0=floor(box.x0/size)-1,x1=floor(box.x1/size)+1,z0=floor(box.z0/size)-1,z1=floor(box.z1/size)+1,frame=[x0,x1,z0,z1].join();
  const stamp=live.map(s=>s.x+','+s.z+':'+s.soil.revision).join();
  if(seen===world&&frame===view&&version===now&&stamp===stamps)return false;
  const moved=frame!==view;seen=world;view=frame;version=now;stamps=stamp;let fresh=false;
  const wanted=new Set(),touches=(a,b)=>{for(let j=b-1;j<=b+1;j++)for(let i=a-1;i<=a+1;i++)if(i>=x0&&i<=x1&&j>=z0&&j<=z1)wanted.add(i+','+j)};
  for(let b=z0-1;b<=z1+1;b++)for(let a=x0-1;a<=x1+1;a++)if(world.get(tileKey(a,b)))touches(a,b);
  for(const s of live)if(s.soil.revision)for(let b=floor((s.z-10)/size);b<=floor((s.z+10)/size);b++)for(let a=floor((s.x-10)/size);a<=floor((s.x+10)/size);a++)touches(a,b);
  for(const [id,p] of patches)if(!wanted.has(id)){scene.remove(p.mesh);p.mesh.geometry.dispose();patches.delete(id);fresh=true}
  for(const id of wanted){
   const [tx,tz]=id.split(',').map(Number),any=read(world,tx,tz,home,h,f);let p=patches.get(id);
   if(!any){if(p){scene.remove(p.mesh);p.mesh.geometry.dispose();patches.delete(id);fresh=true}continue}
   if(p&&p.h.every((v,k)=>v===h[k])&&p.f.every((v,k)=>v===f[k]))continue;
   if(!p){
    if(!mat){mat=material.clone();
     // The near lip of a pit is seen from behind, and is lit like its top.
     mat.onBeforeCompile=(shader,renderer)=>{material.onBeforeCompile(shader,renderer);shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0','1.0').replaceAll('normal *= faceDirection;',''))};
     mat.customProgramCacheKey=()=>'dug';Object.assign(mat,{side:T.DoubleSide,transparent:true,alphaTest:.01,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2500})}
    const mesh=new T.Mesh(new T.BufferGeometry(),mat);mesh.receiveShadow=true;mesh.castShadow=false;mesh.renderOrder=-1;scene.add(mesh);
    patches.set(id,p={mesh,h:new Float32Array(W*W),f:new Float32Array(W*W),tx,tz});
   }
   p.h.set(h);p.f.set(f);fresh=true;const lie=lieOf(tx,tz);
   build(p.mesh,tx,tz,h,f,lie);p.mesh.position.set(tx*size,lie.datum,tz*size);
  }
  hole.at.value.w=patches.size?1:0;
  if(patches.size&&(fresh||moved)){
   // A window over the view, in cells of a quarter of a metre or coarser.
   const wide=max((x1-x0+1)*size,(z1-z0+1)*size);cell=NODE;while(cell*(M-8)<wide)cell*=2;
   const step=cell/NODE;ox=x0*size;oz=z0*size;bits.fill(0);
   for(const p of patches.values())for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    if(mod(i,step)||mod(j,step))continue;const k=i+PAD+(j+PAD)*W;
    // The smoothed lip reaches one node past the cut, so the turf opens there too.
    let open=false;for(let b=-W;b<=W&&!open;b+=W)for(let a=-1;a<2;a++)if(abs(p.h[k+a+b])>.004||p.f[k+a+b]>.004){open=true;break}
    if(open){const a=(p.tx*N+i)/step-ox/cell,b=(p.tz*N+j)/step-oz/cell;if(a>=0&&b>=0&&a<M&&b<M)bits[a+b*M]=255}
   }
   hole.at.value.set(ox-cell/2,oz-cell/2,1/(cell*M),1);texture.needsUpdate=true;
  }
  return fresh;
 }
}
