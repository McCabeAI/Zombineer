import * as T from 'three';
import {TRACK_YAW} from './digger.js';
import {rng} from './valley.js';

// The flat map and its shadow receiver must both stop at the cut. Leave
// an opaque overlap outside the maximum possible reach of the teeth.
const opening=9.1;
export function groundOpening(ground,shade){
 const mask=new T.Vector3();
 for(const material of [ground,shade]){
  // The ground is already dressed by a shader change of its own. Keep it.
  const before=material.onBeforeCompile.bind(material);
  material.onBeforeCompile=(shader,renderer)=>{
   before(shader,renderer);
   shader.uniforms.opening={value:mask};
   shader.vertexShader='uniform vec3 opening;varying vec2 offsetXZ;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>','#include <begin_vertex>\n offsetXZ=(modelMatrix*vec4(transformed,1.)).xz-opening.xy;');
   shader.fragmentShader='uniform vec3 opening;varying vec2 offsetXZ;\n'+shader.fragmentShader.replace(
    '#include <logdepthbuf_fragment>','#include <logdepthbuf_fragment>\n if(dot(offsetXZ,offsetXZ)<opening.z) discard;');
  };
 }
 return site=>site?mask.set(site.x,site.z,opening*opening):mask.set(0,0,0);
}

const cos=Math.cos(TRACK_YAW),sin=Math.sin(TRACK_YAW);
const clamp=t=>Math.max(0,Math.min(1,t));
const mix=(a,b,t)=>a+(b-a)*t;

// Draw at twice the soil grid through a cubic B-spline, so a ditch dug cell
// by cell has a clean lip. The curve never leaves the range of the nodes
// around it, and flat or evenly sloping ground stays exactly where it is.
function smooth(read,n,out){
 const m=2*n-1,rows=new Float32Array(n*m),at=i=>i<0?0:i<n?i:n-1;
 const spline=(get,i)=>{
  const a=i>>1;
  return i&1?(get(at(a-1))+23*(get(a)+get(at(a+1)))+get(at(a+2)))/48:(get(at(a-1))+4*get(a)+get(at(a+1)))/6;
 };
 for(let j=0;j<n;j++){const row=i=>read(i+j*n);for(let i=0;i<m;i++)rows[i+j*m]=spline(row,i)}
 for(let i=0;i<m;i++){const col=j=>rows[i+j*m];for(let j=0;j<m;j++)out[i+j*m]=spline(col,j)}
 return out;
}

// A single indexed surface for both views. Texture, track marks and the
// irregular edge stay fixed when dirt is disturbed elsewhere in the patch.
export function soilPatch(){
 let field,revision,geo,height,fill,fixed;
 function build(soil){
  const n=soil.size,m=2*n-1,span=(n-1)*soil.step;
  geo=new T.PlaneGeometry(span,span,m-1,m-1).rotateX(-Math.PI/2);
  geo.setAttribute('color',new T.BufferAttribute(new Float32Array(m*m*4),4));
  // Anything this patch can hold, so it never has to be measured again.
  geo.boundingSphere=new T.Sphere(new T.Vector3(),span);
  height=new Float32Array(m*m);fill=new Float32Array(m*m);
  // Grain sits on the soil grid and is blended between its nodes.
  const random=rng(7293),noise=[0,1,2,3].map(()=>new Float32Array(n*n));
  for(let i=0;i<n*n;i++)for(const a of noise)a[i]=random()-.5;
  const blend=(a,i,j)=>{
   const u=i>>1,v=j>>1,p=u+v*n,q=p+(i&1),d=(j&1)*n;
   return (a[p]+a[q]+a[p+d]+a[q+d])/4;
  };
  fixed=[];
  const p=geo.attributes.position;
  for(let j=0;j<m;j++)for(let i=0;i<m;i++){
   const x=p.getX(i+j*m),z=p.getZ(i+j*m),[fleck,grain,tx,tz]=noise.map(a=>blend(a,i,j)),r=Math.hypot(x,z);
   const edge=.22*Math.sin(2*x+z)+.14*Math.cos(3*z-x)+.49*fleck;
   const a=r<=opening+soil.step*Math.SQRT2?1:clamp((9.65+edge-r)*1.6);
   let tone=1+.072*Math.sin(x*1.8+z)*Math.cos(z*1.3)+fleck*.215+grain*.095;
   const across=Math.abs(x*cos-z*sin),along=x*sin+z*cos;
   if(along<0&&Math.abs(across-1.07)<.4)tone*=.75+.15*Math.cos(along*12+across);
   fixed.push({fleck,grain,tx,tz,edge,a,tone});
  }
 }
 return soil=>{
  if(field===soil&&revision===soil.revision)return null;
  field=soil;revision=soil.revision;
  if(!geo)build(soil);
  const n=soil.size,m=2*n-1,layers=soil.layers;
  smooth(i=>layers.fill[i]-layers.cut[i],n,height);smooth(i=>layers.fill[i],n,fill);
  const {position:p,color:c,normal}=geo.attributes;
  for(let j=0,k=0;j<m;j++)for(let i=0;i<m;i++,k++){
   const h=height[k],f=fixed[k];
   let red=.495*f.tone,green=.288*f.tone,blue=.132*f.tone,a=f.a;
   const below=clamp(-h*7),loose=clamp(fill[k]*16),built=clamp((h-fill[k])*9);
   // Dirt a blade has graded is an even slope, gentler than a heap's. The
   // tracks pack it, so it is smoother and paler, and it catches the light.
   let graded=0,wx=0,wz=0;
   if((loose||built)&&i>3&&j>3&&i<m-4&&j<m-4){
    const w=height[k-4],e=height[k+4],u=height[k-4*m],d=height[k+4*m];
    wx=w-e;wz=u-d;
    graded=Math.max(loose,built)*clamp((.52-Math.hypot(wx,wz))*8)*clamp(1.4-22*Math.abs(h-(w+e+u+d)/4));
   }
   if(below){
    const strata=Math.sin(h*13+f.edge*.8),tone=(.84+.21*strata+f.fleck*.22)*Math.max(.16,1+h*.9);
    red=mix(red,.36*tone,below);green=mix(green,.151*tone,below);blue=mix(blue,.059*tone,below);
   }
   // Packed earth shows the layers it was built in.
   if(built){
    const tone=(.9+.13*Math.sin(h*42)+f.fleck*.14)*(.8+.2*clamp(h));
    red=mix(red,.43*tone,built);green=mix(green,.2*tone,built);blue=mix(blue,.083*tone,built);
   }
   if(loose){
    // Loose, dark spoil. The toe of a sliding heap can cross the apron.
    const tone=(.54+.63*clamp(h*1.15))*(1+f.fleck*.81+f.grain*.33);
    red=mix(red,.32*tone,loose);green=mix(green,.122*tone,loose);blue=mix(blue,.042*tone,loose);
   }
   if(graded){
     // The slope itself stays in shade under a bright level top, and the
     // cleats leave faint bars across it.
     const rise=clamp(Math.hypot(wx,wz)*5-.2),pale=mix(1.3,.68+.2*h+.085*Math.sin(h*42),rise)*(1+f.fleck*.14+f.grain*.1);
     red=mix(red,.47*pale,graded);green=mix(green,.245*pale,graded);blue=mix(blue,.112*pale,graded);
   }
   if(h||fill[k])a=1;
   p.setY(k,h);c.setXYZW(k,red,green,blue,a);
   // Measure the slope across a whole soil cell each way. That evens out
   // the steps between cells, which would otherwise ripple along a wall.
   let nx=height[i>1?k-2:k]-height[i<m-2?k+2:k],nz=height[j>1?k-2*m:k]-height[j<m-2?k+2*m:k];
   const run=2*soil.step,len=Math.hypot(nx,run,nz);
   nx/=len;nz/=len;
   let ny=run/len;
   if(graded){
    nx=mix(nx,1.9*wx,graded);nz=mix(nz,1.9*wz,graded);
    // Keep it a true direction, or the light on a dug slope burns out white.
    const l=Math.hypot(nx,ny,nz);nx/=l;ny/=l;nz/=l;
   }
   // Its steep sides read darker than its top.
   const side=1-.5*clamp((h-fill[k])*9)*clamp(1.6*(1-ny));if(side<1)c.setXYZ(k,red*side,green*side,blue*side);
   // Broken clods catch more light than the compacted apron. Vary only the
   // surface normals so the visible mound and bucket always meet at grade.
   if(h>0){
    const rough=.95*loose*(1-.85*graded);nx+=f.tx*rough;nz+=f.tz*rough;
    const l=Math.hypot(nx,ny,nz);nx/=l;ny/=l;nz/=l;
   }
   normal.setXYZ(k,nx,ny,nz);
  }
  p.needsUpdate=c.needsUpdate=normal.needsUpdate=true;
  // Fold each square along its flatter diagonal, or a slanted wall comes
  // out pleated.
  const index=geo.index,o=index.array;let folded=false;
  for(let j=0,k=0;j<m-1;j++)for(let i=0;i<m-1;i++,k+=6){
   const a=i+j*m,b=a+m,c=b+1,d=a+1,cross=Math.abs(height[a]-height[c])<Math.abs(height[b]-height[d])-1e-6;
   const u=cross?c:d,v=cross?a:b;if(o[k+2]!==u||o[k+3]!==v){o[k+2]=u;o[k+3]=v;folded=true}
  }
  // Only send the phone what changed.
  if(folded)index.needsUpdate=true;
  return geo;
 };
}
