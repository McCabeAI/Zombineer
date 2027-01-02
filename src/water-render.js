// Draws the water standing on a worksite, in the colours of the painted
// rivers. The surface is rebuilt only where there is water, and only when it
// or the soil has changed. Ripples and glints move in the shader.
import * as T from 'three';
const {min,max}=Math,FILM=.006;
const clamp=t=>max(0,min(1,t));

// The level of the water at every soil node, carried a little way into the
// banks so the shoreline falls where the surface meets the drawn soil.
function levels(water,out,mark,soil,lift){
 const {size:n,depth,ground}=water;
 let x0=n,x1=-1,z0=n,z1=-1;
 for(let i=0;i<n*n;i++)if(depth[i]>FILM){
  out[i]=ground[i]+depth[i];mark[i]=1;
  const x=i%n,z=i/n|0;if(x<x0)x0=x;if(x>x1)x1=x;if(z<z0)z0=z;if(z>z1)z1=z;
 }else{out[i]=ground[i];mark[i]=0}
 if(x1<0)return null;
 // A site's river runs right out to the edge of its window.
 const e=water.rest?0:1;
 x0=max(e,x0-2);z0=max(e,z0-2);x1=min(n-1-e,x1+2);z1=min(n-1-e,z1+2);
 for(let pass=1;pass<3;pass++)for(let z=z0;z<=z1;z++)for(let x=x0,i=x0+z*n;x<=x1;x++,i++)if(!mark[i]){
  let sum=0,count=0;
  for(let v=-n;v<=n;v+=n)for(let u=-1;u<2;u++){const m=mark[i+u+v];if(m&&m<=pass){sum+=out[i+u+v];count++}}
  // Ground that is lower than the water but still dry stays dry.
  // Measure from the soil as drawn, which rounds off crests and lips.
  if(count){out[i]=min(sum/count,soil(x,z)+lift[i]-.004);mark[i]=pass+1}
 }
 return {x0,x1,z0,z1};
}

// One indexed surface at twice the water's grid, like the soil itself. A wide
// window is drawn at its own grid, which is plenty.
export function waterPatch(fine=0){
 let seen,version,geo,out,mark,wet,flat;
 return (water,soilGeo,moved=false)=>{
  if(!moved&&seen===water&&version===water.version&&geo)return null;
  const n=water.size,sub=fine||(n>121?1:2),m=(n-1)*sub+1,step=water.step/sub,half=(n-1)*water.step/2;
  seen=water;version=water.version;
  if(!geo){
   geo=new T.BufferGeometry();out=new Float32Array(n*n);mark=new Uint8Array(n*n);wet=new Float32Array(n*n);flat=new Float32Array(n*n);
   const add=(name,k)=>{const a=new T.BufferAttribute(new Float32Array(m*m*k),k);a.setUsage(T.DynamicDrawUsage);geo.setAttribute(name,a)};
   add('position',3);add('flow',2);add('deep',1);add('wet',1);add('show',1);add('own',1);add('usual',1);
   geo.setIndex(new T.BufferAttribute(new Uint32Array((m-1)*(m-1)*6),1).setUsage(T.DynamicDrawUsage));
   geo.boundingSphere=new T.Sphere(new T.Vector3(),half*1.5);
  }
  // The soil is drawn in the middle of a wider piece of level map, at twice
  // the water's grid. A site with real relief keeps the shape of the land.
  const drawn=soilGeo?.attributes.position.array,sm=drawn?Math.round(Math.sqrt(drawn.length/3)):0,off=(2*n-1-sm)/2;
  const {lie,rest,relief}=water,lift=relief?flat:lie;
  // Without one, the ground the water runs on is rounded off the same way.
  const {ground}=water,dent=q=>ground[q]-lie[q],round=q=>q<n||q>=n*n-n||q%n===0||q%n===n-1?dent(q):(16*dent(q)+4*(dent(q-1)+dent(q+1)+dent(q-n)+dent(q+n))+dent(q-n-1)+dent(q-n+1)+dent(q+n-1)+dent(q+n+1))/36;
  const dirt=(i,j)=>!drawn?round((i>>1)+(j>>1)*n):i<off||j<off||i>=off+sm||j>=off+sm?0:drawn[3*(i-off+(j-off)*sm)+1];
  // Height of the drawn ground at a point of the fine grid.
  const soil=(i,j)=>{
   if(!relief)return dirt(i,j);
   const q=(i>>1)+(j>>1)*n,r=q+(i&1),s=(j&1)*n;
   return dirt(i,j)+(lie[q]+lie[r]+lie[q+s]+lie[r+s])/4;
  };
  const box=levels(water,out,mark,(x,z)=>soil(2*x,2*z)-(relief?lie[x+z*n]:0),lie),{position:p,flow,deep,wet:rim,show,own,usual}=geo.attributes;
  geo.setDrawRange(0,0);
  if(!box)return geo;
  // How much of the ground round each node is under water. Half means shore.
  for(let z=box.z0;z<=box.z1;z++)for(let x=box.x0,i=x+z*n;x<=box.x1;x++,i++){
   let c=0;
   for(let v=-1;v<2;v++)for(let u=-1;u<2;u++)if(mark[min(n-1,max(0,x+u))+min(n-1,max(0,z+v))*n]===1)c++;
   wet[i]=c/9;out[i]-=lift[i];
  }
  const a=sub*box.x0,b=sub*box.x1,c=sub*box.z0,d=sub*box.z1,{qx,qz,depth}=water,two=2/sub;
  for(let j=c;j<=d;j++)for(let i=a;i<=b;i++){
   const k=i+j*m,u=i/sub|0,v=j/sub|0,q=u+v*n,r=q+i%sub,s=q+j%sub*n,t=r+j%sub*n;
   let y=(out[q]+out[r]+out[s]+out[t])/4;const h=(depth[q]+depth[r]+depth[s]+depth[t])/4+.02;
   // A film running down a slope follows every bump of the drawn soil.
   if(mark[q]===1&&mark[r]===1&&mark[s]===1&&mark[t]===1)y=max(y,soil(two*i,two*j)+.7*(h-.02));
   p.array[3*k]=i*step-half;p.array[3*k+1]=y;p.array[3*k+2]=j*step-half;
   const left=u?1:0,back=v?n:0;
   flow.array[2*k]=(qx[q]+qx[r]+qx[s]+qx[t]+qx[q-left]+qx[r-left]+qx[s-left]+qx[t-left])/8/h;
   flow.array[2*k+1]=(qz[q]+qz[r]+qz[s]+qz[t]+qz[q-back]+qz[r-back]+qz[s-back]+qz[t-back])/8/h;
   deep.array[k]=mark[q]||mark[t]?y-soil(two*i,two*j):-.05;rim.array[k]=(wet[q]+wet[r]+wet[s]+wet[t])/4;
   // It fades out at the edge of its patch, except where the map's own water
   // carries on past it.
   const away=max(Math.abs(p.array[3*k]),Math.abs(p.array[3*k+2])),e=clamp((away-half+2)/1.8);
   own.array[k]=rest?((rest[q]>0)+(rest[r]>0)+(rest[s]>0)+(rest[t]>0))/4:0;
   usual.array[k]=rest&&rest[q]>.02&&water.restX?Math.hypot(water.restX[q],water.restZ[q])/rest[q]:0;
   show.array[k]=water.open||rest&&rest[q]>0?1:1-e*e*(3-2*e);
  }
  let o=0;const index=geo.index.array;
  for(let j=c;j<d;j++)for(let i=a;i<b;i++){
   const k=i+j*m;
   if(deep.array[k]<=0&&deep.array[k+1]<=0&&deep.array[k+m]<=0&&deep.array[k+m+1]<=0)continue;
   index[o++]=k;index[o++]=k+m;index[o++]=k+1;index[o++]=k+1;index[o++]=k+m;index[o++]=k+m+1;
  }
  geo.setDrawRange(0,o);geo.index.needsUpdate=true;
  for(const q of [p,flow,deep,rim,show,own,usual])q.needsUpdate=true;
  return geo;
 };
}

// Flat painted colour, a pale rim at the shore and short glints that drift
// with the current, as on the rivers of the map.
export function waterMaterial(){
 return new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},
  // Where finer water takes over: middle and half width.
  holes:{value:[0,1,2,3].map(()=>new T.Vector3())}},
  vertexShader:`attribute vec2 flow;attribute float deep,wet,show,own,usual;varying vec2 vFlow,vAt;varying float vDeep,vWet,vShow,vOwn,vUsual;
   void main(){vUsual=usual;vOwn=own;vShow=show;vFlow=flow;vDeep=deep;vWet=wet;vAt=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`precision highp float;uniform float time;uniform vec3 holes[4];varying vec2 vFlow,vAt;varying float vDeep,vWet,vShow,vOwn,vUsual;
   float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.13);}
   float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
   float strokes(vec2 p){vec2 q=p*vec2(1.7,6.5);return noise(q)*.65+noise(q*2.1+7.)*.35;}
   // Noise drawn out along the current, so moving water shows its way.
   float trails(vec2 p,vec2 d){p*=5.5;return (noise(p-d*1.5)+noise(p-d*.5)+noise(p+d*.5)+noise(p+d*1.5))*.25;}
   void main(){
    float shore=vDeep;
    if(shore<=0.)discard;
    for(int k=0;k<4;k++)if(all(lessThan(abs(vAt-holes[k].xy),vec2(holes[k].z))))discard;
    float speed=length(vFlow);vec2 way=vFlow/max(speed,.001),go=way*min(speed*1.3,.9);
    float a=fract(time*.4),b=fract(time*.4+.5),f=abs(2.*a-1.);
    vec2 pa=vAt-go*a*2.5+3.1*floor(time*.4),pb=vAt-go*b*2.5+5.7*floor(time*.4+.5);
    float n=mix(strokes(pa),strokes(pb),f),odd=mix(speed,abs(speed-vUsual),vOwn),moving=smoothstep(mix(.10,.8,vOwn),mix(.3,1.6,vOwn),odd);
    // A river running as it always has looks like the map's own. See openWater.
    float u=fract(time*.3),w=fract(time*.3+.5);
    n=mix(n,mix(strokes(vAt-vec2(.1,1.1)*u+3.1*floor(time*.3)),strokes(vAt-vec2(.1,1.1)*w+5.7*floor(time*.3+.5)),abs(2.*u-1.)),vOwn*(1.-moving));
    float s=moving>0.?mix(trails(pa,way),trails(pb,way),f):0.;
    vec3 pale=vec3(.337,.706,.729),body=vec3(.180,.569,.663),dark=vec3(.090,.380,.530);
    vec3 c=mix(pale,body,smoothstep(.04,.2,shore));c=mix(c,dark,smoothstep(.22,.95,shore)*.9);
    vec3 map=mix(mix(pale,body,smoothstep(.04,.35,shore)),vec3(.115,.460,.585),smoothstep(.5,3.2,shore)*.75);c=mix(c,map,vOwn);
    c*=.93+.16*n;
    c=mix(c,vec3(.604,.902,.886),smoothstep(.66,.74,n)*.5*(1.-moving));
    c=mix(c,vec3(.72,.95,.92),smoothstep(.56,.68,s)*moving*.75);
    // A pale line along the waterline, which creeps out as the water spreads.
    float wob=.05*noise(vAt*5.+time*.3);
    float grade=length(vec2(dFdx(shore),dFdy(shore)))/max(1e-5,length(vec2(dFdx(vAt.x),dFdy(vAt.y))));
    float bank=1.-smoothstep(.05+wob,.11+wob,shore/max(grade,.02));
    float edge=1.-smoothstep(.50+wob,.62+wob,vWet);
    c=mix(c,vec3(.702,.918,.867),max(bank,edge)*.75);
    float fast=smoothstep(.9,1.8,odd);c=mix(c,vec3(.86,.96,.94),fast*smoothstep(.42,.6,n)*.8);
    gl_FragColor=vec4(c,smoothstep(0.,.01,shore)*mix(.66,.95,smoothstep(.01,.13,shore))*vShow);
   }`});
}

// The software view draws soil and water as one surface.
export function floodedPatch(){
 const patch=waterPatch(2);let surface,merged;
 return (water,soilGeo)=>{
  surface=patch(water,soilGeo,true)??surface;
  const m=2*water.size-1,half=(water.size-1)*water.step/2,from=soilGeo.attributes,sm=Math.round(Math.sqrt(from.position.count)),off=(m-sm)/2;
  if(!merged){
   merged=new T.PlaneGeometry(2*half,2*half,m-1,m-1).rotateX(-Math.PI/2);
   merged.setAttribute('color',new T.BufferAttribute(new Float32Array(m*m*4),4));
  }
  const to=merged.attributes,c=to.color.array,pos=to.position.array,nor=to.normal.array;
  c.fill(0);for(let k=0;k<m*m;k++){pos[3*k+1]=0;nor[3*k]=nor[3*k+2]=0;nor[3*k+1]=1}
  for(let j=0;j<sm;j++){const a=j*sm,b=off+(j+off)*m;
   pos.set(from.position.array.subarray(3*a,3*(a+sm)),3*b);nor.set(from.normal.array.subarray(3*a,3*(a+sm)),3*b);c.set(from.color.array.subarray(4*a,4*(a+sm)),4*b)}
  const {position:p,deep,wet}=surface.attributes,drawn=surface.index.array,seen=new Uint8Array(m*m),{count}=surface.drawRange;
  for(let o=0;o<count;o++){
   const k=drawn[o],d=deep.array[k];
   if(seen[k]||d<=.003)continue;seen[k]=1;
   const x=p.array[3*k],z=p.array[3*k+2],away=water.rest&&surface.attributes.show.array[k]===1?1:clamp((half-.4-max(Math.abs(x),Math.abs(z)))/1.5);
   if(!away)continue;
   const edge=wet.array[k]<.58||min(deep.array[k-1],deep.array[k+1],deep.array[k-m],deep.array[k+m])<=.003,foam=edge?.55:0;
   const t=clamp((d-.03)/.15),e=clamp((d-.22)/.7)*.85,mix=(a,b,g,f)=>{const v=a+(b-a)*t;return (v+(g-v)*e)*(1-foam)+f*foam};
   const old=4*k,under=c[old+3],keep=under*(edge?.3:.36-.31*clamp(d/.13)),w=1-keep;
   c[old]=c[old]*keep+mix(.105,.035,.010,.5)*w;c[old+1]=c[old+1]*keep+mix(.47,.33,.14,.86)*w;c[old+2]=c[old+2]*keep+mix(.58,.47,.30,.9)*w;
   c[old+3]=max(under,away*clamp(.72+d*2));
   pos[3*k+1]=p.array[3*k+1];nor[3*k]=nor[3*k+2]=0;nor[3*k+1]=1;
  }
  return merged;
 };
}
