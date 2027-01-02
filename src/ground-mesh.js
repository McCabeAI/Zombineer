// The ground and the open water as you see them: one sheet of each, folded to
// the lie of the land. Corners always fall on the same world lattice, so
// nothing shimmers when the sheet is laid again further along. Heights are
// kept in small tiles and only worked out for ground that is new.
import * as T from 'three';
import {land,waterLevel,shore,ground} from './land.js';
import {form} from './ground-look.js';

const N=32,{floor,ceil,min,max,hypot,log2}=Math;
const tiles=new Map();
// Each tile holds height, water level and shore distance for 32 by 32 corners.
// It is filled a row at a time, and can be left part done when time is up.
function* tile(k,i,j,late){
 const id=((k+8)*65536+(i+32768))*65536+j+32768;let t=tiles.get(id);
 if(t)tiles.delete(id);
 else t={h:new Float32Array(N*N),sea:new Float32Array(N*N).fill(-1e4),rows:0};
 tiles.set(id,t);
 if(tiles.size>900)tiles.delete(tiles.keys().next().value);
 const r=2**k,{h,sea}=t;
 while(t.rows<N){
  const b=t.rows;
  for(let a=0;a<N;a++){
   const x=(i*N+a)*r,z=(j*N+b)*r;h[a+b*N]=land(x,z);
   if(shore(x,z).d<.6+1.5*r)sea[a+b*N]=waterLevel(x,z);
  }
  t.rows=b+1;
  if(late())yield;
 }
 return t;
}
export function groundSheet(){
 const geo=new T.BufferGeometry(),sea=new T.BufferGeometry();
 geo.boundingSphere=new T.Sphere(new T.Vector3(),1e7);sea.boundingSphere=geo.boundingSphere;
 let room=0,pos,uv,lie,lay4,wetPos,deep,index,wetIndex,normal;
 function grow(n){
  if(n<=room)return;room=ceil(n*1.25);
  pos=new T.BufferAttribute(new Float32Array(room*3),3);uv=new T.BufferAttribute(new Float32Array(room*2),2);
  lie=new T.BufferAttribute(new Float32Array(room*4),4);lay4=new T.BufferAttribute(new Float32Array(room*4),4);wetPos=new T.BufferAttribute(new Float32Array(room*3),3);deep=new T.BufferAttribute(new Float32Array(room),1);
  index=new T.BufferAttribute(new Uint32Array(room*6),1);wetIndex=new T.BufferAttribute(new Uint32Array(room*6),1);
  // Shadows are only drawn on ground that says which way it faces.
  normal=new T.BufferAttribute(new Int8Array(room*3),3,true);
  for(const g of [geo,sea])g.dispose();
  geo.setAttribute('position',pos);geo.setAttribute('normal',normal);geo.setAttribute('uv',uv);geo.setAttribute('lie',lie);geo.setAttribute('form',lay4);geo.setIndex(index);
  sea.setAttribute('position',wetPos);sea.setAttribute('deep',deep);sea.setIndex(wetIndex);
 }
 // Heights are stored against `datum`, which the mesh is lifted back by. The
 // work pauses whenever `late` says this frame has had enough. `area` is the
 // land the spacing of the corners is chosen for.
 function* lay(box,datum,late,area){
  const w=box.x1-box.x0,d=box.z1-box.z0,k=max(-3,min(3,ceil(log2(Math.sqrt(area/26000))))),r=2**k;
  const i0=floor(box.x0/r),j0=floor(box.z0/r),nx=ceil(box.x1/r)-i0+1,nz=ceil(box.z1/r)-j0+1;
  grow(nx*nz);
  const H=heights(nx,nz),S=levels(nx,nz);
  for(let b=floor(j0/N);b*N<j0+nz;b++)for(let a=floor(i0/N);a*N<i0+nx;a++){
   const t=yield* tile(k,a,b,late),x0=max(i0,a*N),x1=min(i0+nx,a*N+N);
   for(let z=max(j0,b*N);z<min(j0+nz,b*N+N);z++){
    const from=x0-a*N+(z-b*N)*N,to=x0-i0+(z-j0)*nx;
    H.set(t.h.subarray(from,from+x1-x0),to);S.set(t.sea.subarray(from,from+x1-x0),to);
   }
  }
  const P=pos.array,U=uv.array,L=lie.array,F=lay4.array,Q=normal.array,W=wetPos.array,D=deep.array,I=index.array,J=wetIndex.array;
  let o=0,q=0;
  for(let j=0,n=0;j<nz;j++){
   if(j&&late())yield;
   for(let i=0;i<nx;i++,n++){
   const x=(i0+i)*r-box.x0,z=(j0+j)*r-box.z0,h=H[n];
   P[3*n]=x;P[3*n+1]=h-datum;P[3*n+2]=z;U[2*n]=x/w;U[2*n+1]=1-z/d;
   const a=i?n-1:n,b=i<nx-1?n+1:n,c=j?n-nx:n,e=j<nz-1?n+nx:n;
   // Which way the ground tips here. The rest of its shape comes ready made.
   L[4*n]=(H[b]-H[a])/((b-a)*r);L[4*n+1]=(H[e]-H[c])/((e-c)/nx*r);L[4*n+2]=h;
   const u=127/Math.sqrt(1+L[4*n]**2+L[4*n+1]**2);Q[3*n]=-L[4*n]*u;Q[3*n+1]=u;Q[3*n+2]=-L[4*n+1]*u;
   W[3*n]=x;W[3*n+1]=S[n]-datum;W[3*n+2]=z;D[n]=S[n]-h;
   if(i===nx-1||j===nz-1)continue;
   const m=n+nx;
   if(Math.abs(H[n]-H[m+1])<Math.abs(H[n+1]-H[m])){I[o++]=n;I[o++]=m;I[o++]=m+1;I[o++]=n;I[o++]=m+1;I[o++]=n+1}
   else{I[o++]=n;I[o++]=m;I[o++]=n+1;I[o++]=n+1;I[o++]=m;I[o++]=m+1}
   const l=max(S[n],S[n+1],S[m],S[m+1]);
   if(l>-1e3&&(D[n]>0||S[n+1]>H[n+1]||S[m]>H[m]||S[m+1]>H[m+1])&&min(S[n],S[n+1],S[m],S[m+1])>-1e3){J[q++]=n;J[q++]=m;J[q++]=n+1;J[q++]=n+1;J[q++]=m;J[q++]=m+1}
   }
  }
  shape(k,i0,j0,nx,nz,L,F);
  geo.setDrawRange(0,o);sea.setDrawRange(0,q);
  for(const a of [pos,normal,uv,lie,lay4,wetPos,deep,index,wetIndex])a.needsUpdate=true;
  return q>0;
 }
 // Lips, hollows and shade are worked out once per tile, on a grid no finer
 // than two metres, and blended for closer sheets.
 // The sheet's own tile, if it has one, holds the corners at (a,b) times `n`.
 const shape=form((k,a,b,n)=>{
  const i=floor(a*n/N),j=floor(b*n/N),t=tiles.get(((k+8)*65536+(i+32768))*65536+j+32768);
  return t&&{h:t.h,at:a*n-i*N+(b*n-j*N)*N,row:N};
 });
 const pool={};
 const room2=(k,n)=>{if(!pool[k]||pool[k].length<n)pool[k]=new Float32Array(ceil(n*1.3));return pool[k]};
 const heights=(a,b)=>room2('h',a*b),levels=(a,b)=>room2('s',a*b);
 return {geo,sea,lay};
}

// Rivers, lakes and the sea, over the painted bed.
export function openWater(){
 return new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},at:{value:new T.Vector2()},
  // Where water on the move takes over: middle and half width, in the sheet.
  away:{value:[0,1,2,3].map(()=>new T.Vector3())}},
  vertexShader:`attribute float deep;uniform vec2 at;varying vec2 vAt;varying float vDeep;
   void main(){vDeep=deep;vAt=position.xz+at;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`precision highp float;uniform float time;uniform vec2 at;uniform vec3 away[4];varying vec2 vAt;varying float vDeep;
   float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
   float strokes(vec2 p){vec2 q=p*vec2(1.7,6.5);return noise(q)*.65+noise(q*2.1+7.)*.35;}
   void main(){
    if(vDeep<=0.)discard;
    for(int k=0;k<4;k++)if(all(lessThan(abs(vAt-at-away[k].xy),vec2(away[k].z))))discard;
    float px=length(vec2(dFdx(vAt.x),dFdy(vAt.y))),fine=1.-smoothstep(.06,.3,px);
    float a=fract(time*.3),b=fract(time*.3+.5);
    float n=mix(strokes(vAt-vec2(.1,1.1)*a+3.1*floor(time*.3)),strokes(vAt-vec2(.1,1.1)*b+5.7*floor(time*.3+.5)),abs(2.*a-1.));
    n=mix(.5,n,fine);
    vec3 pale=vec3(.337,.706,.729),body=vec3(.180,.569,.663),dark=vec3(.115,.460,.585);
    vec3 c=mix(pale,body,smoothstep(.04,.35,vDeep));c=mix(c,dark,smoothstep(.5,3.2,vDeep)*.75);
    // From higher up the ripples are too fine to see, so broader ones take over.
    float far=smoothstep(.05,.2,px)*(1.-smoothstep(.45,.9,px)),s=mix(.5,strokes(vAt*.19-vec2(.02,.22)*time),far);
    c*=.93+.14*s;c=mix(c,vec3(.45,.80,.82),smoothstep(.58,.74,s)*.3);
    c*=.95+.12*n;c=mix(c,vec3(.604,.902,.886),smoothstep(.66,.74,n)*.5);
    float grade=length(vec2(dFdx(vDeep),dFdy(vDeep)))/max(1e-5,px),wob=.06*noise(vAt*4.+time*.3);
    c=mix(c,vec3(.72,.93,.87),(1.-smoothstep(.07+wob,.16+wob,vDeep/max(grade,.03)))*.8);
    gl_FragColor=vec4(c,mix(.55,.93,smoothstep(.02,.5,vDeep)));
   }`});
}
