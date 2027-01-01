import * as T from 'three';
import {TRACK_YAW} from './digger.js';
import {rng} from './valley.js';

// The flat map and its shadow receiver must both stop at the cut. Leave
// an opaque overlap outside the maximum possible reach of the teeth.
const opening=8.6;
export function groundOpening(ground,shade){
 const mask=new T.Vector3();
 for(const material of [ground,shade]){
  material.onBeforeCompile=shader=>{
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

// A single indexed surface for both views. Texture, track marks and the
// irregular edge stay fixed when dirt is disturbed elsewhere in the patch.
export function soilPatch(){
 let field,revision,geo;
 return soil=>{
  if(field===soil&&revision===soil.revision)return null;
  field=soil;revision=soil.revision;
  const n=soil.size-1,span=n*soil.step;
  if(!geo){
   geo=new T.PlaneGeometry(span,span,n,n).rotateX(-Math.PI/2);
   geo.setAttribute('color',new T.BufferAttribute(new Float32Array(soil.size**2*4),4));
  }
  const {position:p,color:c}=geo.attributes;
  const random=rng(7293);
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),h=soil.height(x,z),fill=soil.looseHeight(x,z);
   const fleck=random()-.5,grain=random()-.5,r=Math.hypot(x,z);
   const edge=.22*Math.sin(2*x+z)+.14*Math.cos(3*z-x)+.49*fleck;
   let a=r<=opening+soil.step*Math.SQRT2?1:clamp((9.65+edge-r)*1.6);
   let red=.495,green=.288,blue=.132;
   let tone=1+.072*Math.sin(x*1.8+z)*Math.cos(z*1.3)+fleck*.215+grain*.095;
   const across=Math.abs(x*cos-z*sin),along=x*sin+z*cos;
   if(along<0&&Math.abs(across-1.07)<.4)tone*=.75+.15*Math.cos(along*12+across);
   if(fill>0){
    // Loose, dark spoil. The toe of a sliding heap can cross the apron.
    a=1;red=.32;green=.122;blue=.042;
    tone=(.54+.63*clamp(h*1.15))*(1+fleck*.81+grain*.33);
   }else if(h<0){
    red=.36;green=.151;blue=.059;
    const strata=Math.sin(h*13+edge*.8);
    tone=(.84+.21*strata+fleck*.22)*Math.max(.16,1+h*.9);
   }
   p.setY(i,h);
   c.setXYZW(i,red*tone,green*tone,blue*tone,a);
  }
  p.needsUpdate=c.needsUpdate=true;
  geo.computeVertexNormals();geo.computeBoundingSphere();
  // Broken clods catch more light than the compacted apron. Vary only the
  // surface normals so the visible mound and bucket always meet at grade.
  const normal=geo.attributes.normal;
  for(let i=0;i<p.count;i++){
   const a=random()-.5,b=random()-.5;
   if(p.getY(i)<=0)continue;
   normal.setX(i,normal.getX(i)+a*.95);
   normal.setZ(i,normal.getZ(i)+b*.95);
  }
  geo.normalizeNormals();
  return geo;
 };
}
