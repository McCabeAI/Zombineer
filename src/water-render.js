// Draws the water standing on a worksite, in the colours of the painted
// rivers. The surface is rebuilt only where there is water, and only when it
// or the soil has changed. Ripples and glints move in the shader.
import * as T from 'three';
const {min,max,hypot}=Math,FILM=.006;
const clamp=t=>max(0,min(1,t));

// The level of the water at every soil node, carried a little way into the
// banks so the shoreline falls where the surface meets the drawn soil.
function levels(water,out,mark,soil){
 const {size:n,depth,ground}=water;
 let x0=n,x1=-1,z0=n,z1=-1;
 for(let i=0;i<n*n;i++)if(depth[i]>FILM){
  out[i]=ground[i]+depth[i];mark[i]=1;
  const x=i%n,z=i/n|0;if(x<x0)x0=x;if(x>x1)x1=x;if(z<z0)z0=z;if(z>z1)z1=z;
 }else{out[i]=ground[i];mark[i]=0}
 if(x1<0)return null;
 x0=max(1,x0-2);z0=max(1,z0-2);x1=min(n-2,x1+2);z1=min(n-2,z1+2);
 for(let pass=1;pass<3;pass++)for(let z=z0;z<=z1;z++)for(let x=x0,i=x0+z*n;x<=x1;x++,i++)if(!mark[i]){
  let sum=0,count=0;
  for(let v=-n;v<=n;v+=n)for(let u=-1;u<2;u++){const m=mark[i+u+v];if(m&&m<=pass){sum+=out[i+u+v];count++}}
  // Ground that is lower than the water but still dry stays dry.
  // Measure from the soil as drawn, which rounds off crests and lips.
  if(count){out[i]=min(sum/count,soil[3*(2*x+2*z*(2*n-1))+1]-.004);mark[i]=pass+1}
 }
 return {x0,x1,z0,z1};
}

// One indexed surface at twice the soil grid, like the soil itself.
export function waterPatch(){
 let seen,version,geo,out,mark;
 return (water,soilGeo,moved=false)=>{
  if(!moved&&seen===water&&version===water.version&&geo)return null;
  const n=water.size,m=2*n-1,step=water.step/2,half=(n-1)*water.step/2;
  seen=water;version=water.version;
  if(!geo){
   geo=new T.BufferGeometry();out=new Float32Array(n*n);mark=new Uint8Array(n*n);
   const add=(name,k)=>{const a=new T.BufferAttribute(new Float32Array(m*m*k),k);a.setUsage(T.DynamicDrawUsage);geo.setAttribute(name,a)};
   add('position',3);add('flow',2);add('deep',1);
   geo.setIndex(new T.BufferAttribute(new Uint32Array((m-1)*(m-1)*6),1).setUsage(T.DynamicDrawUsage));
   geo.boundingSphere=new T.Sphere(new T.Vector3(),half*1.5);
  }
  const box=levels(water,out,mark,soilGeo.attributes.position.array),{position:p,flow,deep}=geo.attributes,soil=soilGeo.attributes.position.array;
  geo.setDrawRange(0,0);
  if(!box)return geo;
  const a=2*box.x0,b=2*box.x1,c=2*box.z0,d=2*box.z1,{qx,qz,depth}=water;
  for(let j=c;j<=d;j++)for(let i=a;i<=b;i++){
   const k=i+j*m,u=i>>1,v=j>>1,q=u+v*n,r=q+(i&1),s=q+(j&1)*n,t=r+(j&1)*n;
   const y=(out[q]+out[r]+out[s]+out[t])/4,h=(depth[q]+depth[r]+depth[s]+depth[t])/4+.02;
   p.array[3*k]=i*step-half;p.array[3*k+1]=y;p.array[3*k+2]=j*step-half;
   flow.array[2*k]=(qx[q]+qx[r]+qx[s]+qx[t]+qx[q-1]+qx[r-1]+qx[s-1]+qx[t-1])/8/h;
   flow.array[2*k+1]=(qz[q]+qz[r]+qz[s]+qz[t]+qz[q-n]+qz[r-n]+qz[s-n]+qz[t-n])/8/h;
   // Water fades where the bare earth does.
   deep.array[k]=mark[q]||mark[t]?y-soil[3*k+1]:-.05;
  }
  let o=0;const index=geo.index.array;
  for(let j=c;j<d;j++)for(let i=a;i<b;i++){
   const k=i+j*m;
   if(deep.array[k]<=0&&deep.array[k+1]<=0&&deep.array[k+m]<=0&&deep.array[k+m+1]<=0)continue;
   index[o++]=k;index[o++]=k+m;index[o++]=k+1;index[o++]=k+1;index[o++]=k+m;index[o++]=k+m+1;
  }
  geo.setDrawRange(0,o);geo.index.needsUpdate=true;
  for(const q of [p,flow,deep])q.needsUpdate=true;
  return geo;
 };
}

// Flat painted colour, a pale rim at the shore and short glints that drift
// with the current, as on the rivers of the map.
export function waterMaterial(){
 return new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0}},
  vertexShader:`attribute vec2 flow;attribute float deep;varying vec2 vFlow,vAt;varying float vDeep;
   void main(){vFlow=flow;vDeep=deep;vAt=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`precision highp float;uniform float time;varying vec2 vFlow,vAt;varying float vDeep;
   float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
   // Short strokes lying across the view, carried along for a while and then
   // laid down afresh so the pattern never stretches.
   float strokes(vec2 p){vec2 q=p*vec2(1.7,6.5);return noise(q)*.65+noise(q*2.1+7.)*.35;}
   void main(){
    float r=length(vAt),shore=vDeep;
    if(shore<=0.)discard;
    float speed=length(vFlow);vec2 go=vFlow*min(1.,.8/max(speed,.01));
    float a=fract(time*.4),b=fract(time*.4+.5);
    float n=mix(strokes(vAt-go*a*2.5+3.1*floor(time*.4)),strokes(vAt-go*b*2.5+5.7*floor(time*.4+.5)),abs(2.*a-1.));
    vec3 pale=vec3(.337,.706,.729),body=vec3(.180,.569,.663),dark=vec3(.106,.424,.561);
    vec3 c=mix(pale,body,smoothstep(.02,.16,shore));c=mix(c,dark,smoothstep(.3,1.3,shore)*.8);
    c*=.93+.16*n;
    c=mix(c,vec3(.604,.902,.886),smoothstep(.66,.74,n)*.5);
    // Distance to the waterline in metres, from how fast the depth runs out.
    // A thin sheet on level ground has no waterline, so it gets no rim.
    float grade=length(vec2(dFdx(shore),dFdy(shore)))/max(1e-5,length(vec2(dFdx(vAt.x),dFdy(vAt.y))));
    float away=shore/max(grade,.02),wob=.05*noise(vAt*5.+time*.3);
    c=mix(c,vec3(.702,.918,.867),(1.-smoothstep(.05+wob,.11+wob,away))*.75);
    // Half an inch of water shows the wet dirt under it.
    float thin=1.-smoothstep(.02,.12,shore);c=mix(c,vec3(.35,.50,.49),thin*.5);
    float fast=smoothstep(.9,1.8,speed);c=mix(c,vec3(.86,.96,.94),fast*smoothstep(.42,.6,n)*.8);
    gl_FragColor=vec4(c,smoothstep(0.,.014,shore)*mix(.5,.95,smoothstep(.015,.16,shore))*(1.-smoothstep(8.9,9.6,r)));
   }`});
}

// The software view draws soil and water as one surface.
export function floodedPatch(){
 const patch=waterPatch();let surface,merged;
 return (water,soilGeo)=>{
  surface=patch(water,soilGeo,true)??surface;
  merged??=soilGeo.clone();
  const from=soilGeo.attributes,to=merged.attributes;
  for(const k of ['position','color','normal'])to[k].array.set(from[k].array);
  merged.index.array.set(soilGeo.index.array);
  const {position:p,deep}=surface.attributes,{index,drawRange}=surface,seen=new Uint8Array(deep.count);
  const m=Math.sqrt(deep.count)|0;
  for(let o=0;o<drawRange.count;o++){
   const k=index.array[o],d=deep.array[k];
   if(seen[k]||d<=.003)continue;seen[k]=1;
   const x=p.array[3*k],z=p.array[3*k+2],away=clamp((9.5-hypot(x,z))*1.6),t=clamp(d/.16),e=clamp((d-.3)/1),edge=min(deep.array[k-1],deep.array[k+1],deep.array[k-m],deep.array[k+m])<=.003,foam=edge?.55:0;
   if(!away)continue;
   const mix=(a,b,c,f)=>{const v=a+(b-a)*t;return (v+(c-v)*e*.8)*(1-foam)+f*foam};
   const keep=(edge?.3:.62-.57*clamp(d/.14))+.95*(1-away),old=4*k,c=to.color.array;
   c[old]=c[old]*min(1,keep)+mix(.105,.035,.013,.5)*max(0,1-keep);
   c[old+1]=c[old+1]*min(1,keep)+mix(.47,.33,.17,.86)*max(0,1-keep);
   c[old+2]=c[old+2]*min(1,keep)+mix(.58,.47,.34,.9)*max(0,1-keep);c[old+3]=1;
   to.position.array[3*k+1]=p.array[3*k+1];
   to.normal.array[3*k]=0;to.normal.array[3*k+1]=1;to.normal.array[3*k+2]=0;
  }
  return merged;
 };
}
