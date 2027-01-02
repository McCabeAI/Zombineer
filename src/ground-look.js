// What makes a hill read as one from straight above it: sunlit and shaded
// sides, a bright lip and a dark toe on every bank, the shadow it throws, and
// bare earth or rock where it is too steep for anything to grow. Level ground
// is left exactly as it was painted.
import * as T from 'three';
import {land,ground} from './land.js';
import {rng} from './valley.js';

// Measured on a grid no finer than two metres, in tiles of 16 by 16 corners,
// so closer sheets blend between them and a pan only works out new ground.
const N=16,PAD=12,M=N+2*PAD,{floor,round,min,max}=Math;
// The same sun as the models, dropped low enough that a bank throws a shadow.
const TOWARD=[-.815,.58],RISE=.46,REACH=[2,4,7,11,16,23];

function cache(limit,make){
 const held=new Map();
 return (k,a,b)=>{
  const id=((k+8)*65536+(a+32768))*65536+b+32768;let t=held.get(id);
  if(t)return t;
  held.set(id,t=make(k,a,b));
  if(held.size>limit)held.delete(held.keys().next().value);
  return t;
 };
}
// Heights alone. `known` lends any the sheet has worked out already.
function heightTiles(known){
 return cache(1600,(k,a,b)=>{
  const r=2**k,h=new Float32Array(N*N),have=known(k,a,b,N);
  for(let z=0;z<N;z++)for(let x=0;x<N;x++)h[x+z*N]=have?have.h[have.at+x+z*have.row]:land((a*N+x)*r,(b*N+z)*r);
  return h;
 });
}
// Shape of the land round each corner of a tile: cast shadow, how far it dips
// below its near and far surroundings, and how rocky or sandy it is there.
const pad=new Float32Array(M*M);
function measure(heights,k,a,b){
 const r=2**k,h=pad,out=new Float32Array(N*N*5);
 for(let q=floor(-PAD/N);q*N<N+PAD;q++)for(let p=floor(-PAD/N);p*N<N+PAD;p++){
  const t=heights(k,a+p,b+q),x0=max(-PAD,p*N),x1=min(N+PAD,p*N+N);
  for(let z=max(-PAD,q*N);z<min(N+PAD,q*N+N);z++){
   const from=x0-p*N+(z-q*N)*N;
   h.set(t.subarray(from,from+x1-x0),x0+PAD+(z+PAD)*M);
  }
 }
 const near=max(1,round(3.5/r)),far=min(PAD,max(2,round(16/r)));
 const dip=(n,d)=>(h[n-d]+h[n+d]+h[n-d*M]+h[n+d*M]+.7*(h[n-d-d*M]+h[n+d-d*M]+h[n-d+d*M]+h[n+d+d*M]))/6.8-h[n];
 const steps=REACH.map(d=>{
  const u=TOWARD[0]*min(PAD-1,d/r),v=TOWARD[1]*min(PAD-1,d/r),i=floor(u),j=floor(v),s=u-i,t=v-j;
  return [i+j*M,(1-s)*(1-t),s*(1-t),(1-s)*t,s*t,d*RISE,.5+d*.07];
 });
 // The country changes over hundreds of metres: the tile's corners are enough.
 const c=[0,1,2,3].map(n=>ground((a+(n&1))*N*r,(b+(n>>1))*N*r));
 for(let z=0;z<N;z++)for(let x=0;x<N;x++){
  const n=(z+PAD)*M+x+PAD,o=(x+z*N)*5,y=h[n],s=x/N,t=z/N;
  let dark=0;
  for(const [at,p,q,u,v,rise,soft] of steps){
   const m=n+at,over=(h[m]*p+h[m+1]*q+h[m+M]*u+h[m+M+1]*v-y-rise)/soft;
   if(over>dark)dark=over;
  }
  out[o]=min(1,dark);out[o+1]=dip(n,near);out[o+2]=dip(n,far);
  out[o+3]=(c[0].rock*(1-s)+c[1].rock*s)*(1-t)+(c[2].rock*(1-s)+c[3].rock*s)*t;
  out[o+4]=(c[0].sand*(1-s)+c[1].sand*s)*(1-t)+(c[2].sand*(1-s)+c[3].sand*s)*t;
 }
 return out;
}

// Fills in a sheet of spacing 2^k and nx by nz corners starting at (i0,j0).
export function form(known){
 const heights=heightTiles(known),shapes=cache(1200,(k,a,b)=>measure(heights,k,a,b));
 let grid=new Float32Array(0);
 return (k,i0,j0,nx,nz,lie,more)=>{
  const level=max(1,k),step=2**(k-level);
  // The corners of the coarser grid that this sheet falls between.
  const p0=floor(i0*step),q0=floor(j0*step),w=floor((i0+nx-1)*step)-p0+2,d=floor((j0+nz-1)*step)-q0+2;
  if(grid.length<w*d*5)grid=new Float32Array(w*d*7);
  for(let b=floor(q0/N);b*N<q0+d;b++)for(let a=floor(p0/N);a*N<p0+w;a++){
   const t=shapes(level,a,b),x0=max(p0,a*N),x1=min(p0+w,a*N+N);
   for(let z=max(q0,b*N);z<min(q0+d,b*N+N);z++){
    const from=(x0-a*N+(z-b*N)*N)*5;
    grid.set(t.subarray(from,from+(x1-x0)*5),(x0-p0+(z-q0)*w)*5);
   }
  }
  for(let j=0,n=0;j<nz;j++){
   const z=(j0+j)*step,zi=floor(z),t=z-zi,row=(zi-q0)*w;
   for(let i=0;i<nx;i++,n++){
    const x=(i0+i)*step,xi=floor(x),s=x-xi,o=(row+xi-p0)*5,u=o+w*5;
    const a=(1-s)*(1-t),b=s*(1-t),c=(1-s)*t,e=s*t;
    lie[4*n+3]=grid[o]*a+grid[o+5]*b+grid[u]*c+grid[u+5]*e;
    for(let m=0;m<4;m++)more[4*n+m]=grid[o+1+m]*a+grid[o+6+m]*b+grid[u+1+m]*c+grid[u+6+m]*e;
   }
  }
 };
}

// Soft blotches to ragged the edges of the grass and grain the rock.
function blotches(){
 const n=128,data=new Uint8Array(n*n*4),random=rng(4421);
 for(let i=0;i<data.length;i++)data[i]=random()*256;
 const t=new T.DataTexture(data,n,n);
 t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
 t.generateMipmaps=true;t.needsUpdate=true;
 return t;
}
export function dress(material){
 const speckle={value:blotches()};
 material.onBeforeCompile=shader=>{
  shader.uniforms.speckle=speckle;
  shader.vertexShader='attribute vec4 lie;attribute vec4 form;varying vec4 vLie;varying vec4 vForm;varying vec2 vLand;\n'+
   shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    vLie=lie;vForm=form;vLand=(modelMatrix*vec4(transformed,1.)).xz;`);
  shader.fragmentShader='uniform sampler2D speckle;varying vec4 vLie;varying vec4 vForm;varying vec2 vLand;\n'+
   shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   {
    // Patches of about 5 m and half a metre.
    float broad=texture2D(speckle,vLand/610.).r-.5,fine=texture2D(speckle,vLand/71.+.37).g-.5;
    vec2 g=vLie.xy;float slope=length(g),h=vLie.z;
    float rock=smoothstep(.15,.5,vForm.z),sand=smoothstep(.25,.65,vForm.w);
    // Earth shows where it is too steep for grass, with a ragged edge.
    float edge=slope+broad*.22+fine*.24+clamp(-vForm.x*.12,-.05,.1);
    float bare=smoothstep(.46,.56,edge-.07*rock);
    if(bare>0.){
     vec3 soil=mix(mix(vec3(.36,.165,.055),vec3(.31,.27,.205),rock),vec3(.56,.2,.07),sand);
     // Layers of old ground, faded out once they are finer than a pixel.
     float layer=h*mix(1.25,1.,rock)+broad*1.6+fine*.35,thin=1.-smoothstep(.15,.45,fwidth(layer));
     float band=(sin(layer*3.1)*.6+sin(layer*7.3+1.7)*.4)*thin;
     // Stones and clods, so it reads as earth and not as a stripe of paint.
     // Measured across the face and up it, so nothing smears down a slope.
     float grit=texture2D(speckle,vec2(vLand.x+vLand.y*.6,h*1.5)/96.+.61).a-.5;
     soil*=1.+band*mix(.06,.24,smoothstep(.5,.85,slope))*(1.-.45*rock)+broad*.3+grit*.3;
     soil=mix(soil,soil*1.5+.03,smoothstep(.22,.34,grit)*.5);
     diffuseColor.rgb=mix(diffuseColor.rgb,soil,bare*.94);
    }
    // A dark seam under the grass, and a pale one along its ragged edge.
    float seam=smoothstep(.41,.47,edge)*(1.-smoothstep(.49,.54,edge));
    diffuseColor.rgb*=1.+seam*.22;
    // Lit faces warm and shaded ones cool, steepened for the high camera.
    float steep=1.7+1.9*sand;
    vec3 n=normalize(vec3(-g.x*steep,1.,-g.y*steep));
    float sun=dot(n,vec3(-.6,.74,.31))/.74-1.;
    float lit=1.-exp(-max(sun,0.)*2.6),shade=1.-exp(min(sun,0.)*2.1);
    // Bright lips, dark toes, light crowns and deep hollows.
    float lip=smoothstep(.08,1.,-vForm.x),toe=smoothstep(.08,1.1,vForm.x);
    float crown=smoothstep(.1,2.8,-vForm.y),hollow=smoothstep(.1,2.8,vForm.y);
    float thrown=vLie.w*(1.-.55*shade);
    diffuseColor.rgb*=1.+lit*vec3(.5,.42,.2)*(1.-.6*vLie.w)+lip*vec3(.42,.38,.17)+crown*vec3(.2,.17,.06);
    diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.34,.47,.66),vec3(.52,.36,.42),sand),shade*.86);
    diffuseColor.rgb*=mix(vec3(1.),vec3(.46,.56,.74),max(thrown,toe*.75));
    diffuseColor.rgb*=mix(vec3(1.),vec3(.74,.8,.86),hollow*.8);
    // Tufts of longer grass stand along each lip.
    float tuft=smoothstep(.1,.2,texture2D(speckle,vLand/54.+.11).b-.5)*smoothstep(.25,.7,lip)*(1.-bare)*(1.-sand);
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.3,1.24,.7),tuft*(1.-rock));
   }`);
 };
}
