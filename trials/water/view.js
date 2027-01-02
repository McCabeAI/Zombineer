// Draws one place: the ground, its water and the land around it. Heights and
// water go to the graphics chip as small pictures, and it does the shaping.
import * as T from 'three';
import {SIZE,STEP,SPAN,riverDepth} from './site.js';
const OUT=184,OFF=-60,TILT=.84,YAW=Math.PI/4;
const rng=n=>()=>{n=n+0x6d2b79f5|0;let x=Math.imul(n^n>>>15,n|1);x^=x+Math.imul(x^x>>>7,x|61);return ((x^x>>>14)>>>0)/4294967296};
const noise=`
float hash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float cloud(vec2 p){return noise(p)*.55+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.15;}`;
const common=`precision highp float;
uniform sampler2D land,wet;uniform float cell,offset;uniform int count;
ivec2 at(ivec2 p){return clamp(p,ivec2(0),ivec2(count-1));}
vec4 L(ivec2 p){return texelFetch(land,at(p),0);}
vec4 W(ivec2 p){return texelFetch(wet,at(p),0);}`;
const hole='if(offset<0.&&spot.x>0.&&spot.z>0.&&spot.x<'+(SPAN-STEP).toFixed(2)+'&&spot.z<'+(SPAN-STEP).toFixed(2)+')discard;';

const landVertex=common+`
in vec2 node;out vec3 spot,up;out vec4 info;out float water;
void main(){ivec2 p=ivec2(node);vec4 a=L(p);
 spot=vec3(offset+node.x*cell,a.x,offset+node.y*cell);
 up=normalize(vec3(L(p-ivec2(1,0)).x-L(p+ivec2(1,0)).x,2.*cell,L(p-ivec2(0,1)).x-L(p+ivec2(0,1)).x));
 info=a;water=W(p).x;
 gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);}`;
const landPixel=`precision highp float;in vec3 spot,up;in vec4 info;in float water;out vec4 color;uniform float offset;
${noise}
void main(){${hole}
 vec2 p=spot.xz;float n=cloud(p*.16),f=cloud(p*1.7),g=noise(p*6.);
 vec3 grass=mix(vec3(.54,.565,.22),vec3(.685,.695,.27),n*.75+f*.3);
 grass*=.93+.13*g;
 if(hash(floor(p*2.6))>.985)grass=mix(grass,vec3(.93,.84,.42),.55*step(length(fract(p*2.6)-.5),.28));
 grass=mix(grass,vec3(.74,.64,.33),.75*smoothstep(-.45,-1.25,spot.y-info.y)*(1.-info.z));
 vec3 bank=mix(vec3(.66,.52,.32),vec3(.80,.66,.44),f);
 float stones=smoothstep(.63,.70,noise(p*3.1+11.));bank=mix(bank,vec3(.60,.57,.50),stones*.75);
 vec3 c=mix(grass,bank,smoothstep(.28,.62,info.z+.22*(f-.5)));
 float cut=-info.y,heap=info.y;
 vec3 dirt=mix(vec3(.60,.41,.25),vec3(.76,.54,.34),f);
 dirt*=.90+.13*sin(spot.y*15.+f*4.)*smoothstep(.95,.6,up.y);
 vec3 loose=mix(vec3(.53,.37,.23),vec3(.72,.51,.32),noise(p*4.3)*.6+g*.4);
 c=mix(c,dirt,smoothstep(.03,.14,cut+.05*(f-.5)));
 c=mix(c,loose,smoothstep(.02,.10,heap+.04*(f-.5)));
 c*=mix(1.,.70,smoothstep(.0,.05,water));
 float sun=max(0.,dot(normalize(up),normalize(vec3(-.45,.8,.25))));
 c*=mix(vec3(.62,.64,.66),vec3(1.08,1.03,.93),smoothstep(.1,.86,sun));
 c*=1.-.42*info.w;
 color=vec4(c,1.);}`;
// A dry node next to water borrows its level, so the shore is where the two
// surfaces really cross and not a staircase of grid squares.
const waterVertex=common+`
in vec2 node;out vec3 spot;out vec2 flow;out float deep,lean;
void main(){ivec2 p=ivec2(node);float g=L(p).x;vec4 w=W(p);float y=g+w.x;vec2 v=w.yz;
 if(w.x<.012){float s=0.,k=0.;vec2 u=vec2(0);
  for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){ivec2 q=p+ivec2(a,b);vec4 o=W(q);if(o.x>.012){s+=L(q).x+o.x;u+=o.yz;k+=1.;}}
  if(k>0.){y=min(s/k,g+.012);v=u/k;}else y=g-.25;}
 spot=vec3(offset+node.x*cell,y,offset+node.y*cell);flow=v;deep=y-g;
 vec4 a=W(p+ivec2(1,0)),b=W(p-ivec2(1,0)),c=W(p+ivec2(0,1)),d=W(p-ivec2(0,1));
 lean=0.;
 if(min(min(a.x,b.x),min(c.x,d.x))>.03)lean=length(vec2(L(p+ivec2(1,0)).x+a.x-L(p-ivec2(1,0)).x-b.x,L(p+ivec2(0,1)).x+c.x-L(p-ivec2(0,1)).x-d.x))/(2.*cell);
 gl_Position=projectionMatrix*viewMatrix*vec4(spot,1.);}`;
const waterPixel=`precision highp float;in vec3 spot;in vec2 flow;in float deep,lean;out vec4 color;uniform float time,offset;
${noise}
float streak(vec2 p,vec2 v,float t){vec2 d=normalize(v+vec2(1e-4));mat2 m=mat2(d.x,-d.y,d.y,d.x);return cloud(m*(p-v*t)*vec2(.75,2.3));}
void main(){${hole}
 if(deep<.004)discard;
 float pace=length(flow);
 float a=fract(time*.4),b=fract(time*.4+.5);vec2 v=flow*1.1+vec2(.05,.03);
 float n=mix(streak(spot.xz,v,a*2.5),streak(spot.xz+5.,v,b*2.5),abs(a*2.-1.));
 vec3 c=mix(vec3(.44,.78,.74),vec3(.16,.62,.63),smoothstep(.05,.75,deep));
 c=mix(c,vec3(.07,.44,.49),smoothstep(.8,2.4,deep));
 float busy=smoothstep(.05,.9,pace);
 c+=(n-.5)*mix(.06,.24,busy);
 c=mix(c,vec3(.80,.95,.90),smoothstep(.60,.72,n)*.6*busy);
 float foam=smoothstep(.05,.22,lean)*smoothstep(.5,1.5,pace);
 c=mix(c,vec3(.95,.99,.95),foam*smoothstep(.36,.6,n+foam*.16)*.9);
 float shore=1.-smoothstep(.02,.10,deep);
 c=mix(c,vec3(.84,.95,.88),shore*.5*smoothstep(.3,.6,n));
 color=vec4(c,mix(.55,.93,smoothstep(.01,.35,deep)));}`;

function grid(n){
 const g=new T.BufferGeometry(),a=new Float32Array(n*n*2),ix=new Uint32Array((n-1)**2*6);
 for(let i=0;i<n*n;i++){a[2*i]=i%n;a[2*i+1]=i/n|0}
 for(let z=0,k=0;z<n-1;z++)for(let x=0;x<n-1;x++){const i=x+z*n;ix[k++]=i;ix[k++]=i+n;ix[k++]=i+1;ix[k++]=i+1;ix[k++]=i+n;ix[k++]=i+n+1}
 g.setAttribute('node',new T.BufferAttribute(a,2));g.setIndex(new T.BufferAttribute(ix,1));
 return g;
}
function sheet(n,cell,offset,order){
 const make=()=>{const t=new T.DataTexture(new Float32Array(n*n*4),n,n,T.RGBAFormat,T.FloatType);t.needsUpdate=true;return t};
 const land=make(),wet=make(),geo=grid(n);
 const uniforms={land:{value:land},wet:{value:wet},cell:{value:cell},offset:{value:offset},count:{value:n},time:{value:0}};
 const made=(vertexShader,fragmentShader,extra)=>{const m=new T.Mesh(geo,new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms,vertexShader,fragmentShader,...extra}));m.frustumCulled=false;return m};
 const ground=made(landVertex,landPixel,{}),water=made(waterVertex,waterPixel,{transparent:true,depthWrite:false});
 water.renderOrder=order;
 return {land,wet,uniforms,ground,water,n};
}

export function createView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 renderer.setClearColor('#8f9434');
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,600);
 scene.add(new T.HemisphereLight('#fff6dc','#77803a',2.1));
 const sun=new T.DirectionalLight('#fff0cf',2.5);sun.position.set(-45,80,25);scene.add(sun);
 const near=sheet(SIZE,STEP,0,2),far=sheet(OUT,1,OFF,1);
 scene.add(far.ground,near.ground,far.water,near.water);
 const focus=new T.Vector3(30,0,31),back=new T.Vector3(Math.cos(YAW)*Math.cos(TILT),Math.sin(TILT),Math.sin(YAW)*Math.cos(TILT));
 let zoom=12,w=1,h=1,site=null,props=null,wheel=null,drawn=-1,outerFlow='';

 function size(){
  w=canvas.clientWidth||innerWidth;h=canvas.clientHeight||innerHeight;
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));renderer.setSize(w,h,false);aim();
 }
 function aim(){
  focus.x=Math.max(2,Math.min(62,focus.x));focus.z=Math.max(2,Math.min(62,focus.z));
  zoom=Math.max(5,Math.min(60,zoom));
  camera.left=-w/2/zoom;camera.right=w/2/zoom;camera.top=h/2/zoom;camera.bottom=-h/2/zoom;
  camera.position.copy(focus).addScaledVector(back,200);camera.lookAt(focus);camera.updateProjectionMatrix();camera.updateMatrixWorld();
 }
 const ray=new T.Raycaster();
 // Walk the sight line down to the dirt, so a finger lands where it looks.
 function pick(x,y,level=null){
  ray.setFromCamera(new T.Vector2(x/w*2-1,1-y/h*2),camera);
  const {origin:o,direction:d}=ray.ray;
  const at=k=>[o.x+d.x*k,o.y+d.y*k,o.z+d.z*k];
  if(level!==null||!site)return at((o.y-(level??0))/-d.y);
  let k=(o.y-5)/-d.y;
  for(let n=0;n<160;n++,k+=.08){
   const p=at(k),i=Math.round(p[0]/STEP),j=Math.round(p[2]/STEP);
   const g=i>=0&&j>=0&&i<SIZE&&j<SIZE?site.ground[i+j*SIZE]:0;
   if(p[1]<=g)return p;
  }
  return at(o.y/-d.y);
 }
 function pan(ax,ay,bx,by){const a=pick(ax,ay,0),b=pick(bx,by,0);focus.x+=a[0]-b[0];focus.z+=a[2]-b[2];aim()}
 function pinch(x,y,k){const a=pick(x,y,0);zoom*=k;aim();const b=pick(x,y,0);focus.x+=a[0]-b[0];focus.z+=a[2]-b[2];aim()}
 function screen(x,y,z){const v=new T.Vector3(x,y,z).project(camera);return [(v.x+1)*w/2,(1-v.y)*h/2]}

 function paintLand(){
  const a=near.land.image.data,{ground,original,cut,fill,plan}=site,n=SIZE,R=5;
  // Low spots between high ones get less sky. Two quick passes of averaging.
  const row=new Float32Array(n*n),soft=new Float32Array(n*n);
  for(let z=0;z<n;z++){let s=0;for(let x=-R;x<=R;x++)s+=ground[Math.max(0,x)+z*n];
   for(let x=0;x<n;x++){row[x+z*n]=s/(2*R+1);s+=ground[Math.min(n-1,x+R+1)+z*n]-ground[Math.max(0,x-R)+z*n]}}
  for(let x=0;x<n;x++){let s=0;for(let z=-R;z<=R;z++)s+=row[x+Math.max(0,z)*n];
   for(let z=0;z<n;z++){soft[x+z*n]=s/(2*R+1);s+=row[x+Math.min(n-1,z+R+1)*n]-row[x+Math.max(0,z-R)*n]}}
  for(let i=0,k=0;i<n*n;i++,k+=4){
   a[k]=ground[i];a[k+1]=fill[i]>.004?fill[i]:-cut[i];
   if(drawn<0)a[k+2]=plan.bed(i%n*STEP,(i/n|0)*STEP);
   a[k+3]=Math.max(0,Math.min(.8,(soft[i]-ground[i])*1.15));
  }
  near.land.needsUpdate=true;drawn=site.revision;
 }
 function paintWater(){
  const a=near.wet.image.data,{depth,qx,qz}=site.water,n=SIZE;
  for(let i=0,k=0;i<depth.length;i++,k+=4){
   const d=depth[i];a[k]=d;
   if(d>.012){const m=.5/Math.max(d,.05);a[k+1]=(qx[i]+(i%n?qx[i-1]:0))*m;a[k+2]=(qz[i]+(i>=n?qz[i-n]:0))*m}
   else a[k+1]=a[k+2]=0;
  }
  near.wet.needsUpdate=true;
 }
 // Beyond the worked area the river is a simple ribbon at the right flow.
 function paintOuter(flow){
  const key=site.id+flow.map(v=>v.toFixed(1)).join();
  if(key===outerFlow)return;
  outerFlow=key;
  const {plan}=site,a=far.wet.image.data,g=far.land.image.data;
  const deep=flow.map(q=>q>.02?riverDepth(plan,q):0);
  const low=x=>x<32?deep[1]:deep[2]*.85;
  for(let i=0,k=0;i<OUT*OUT;i++,k+=4){
   const x=OFF+i%OUT,z=OFF+(i/OUT|0),c=plan.river(z);
   let d=0,v=0;
   if(Math.abs(x-c)<plan.half+3){const y=z<0?deep[0]:deep[1];d=y?plan.height(c,z)+y-g[k]:0;v=y?.9:0}
   else if(z>=SPAN-2&&x>32&&x<68&&deep[2]){d=plan.height(55+1.4*Math.sin(z*.2),z)+low(x)-g[k];v=.9}
   a[k]=Math.max(0,d);a[k+1]=v*(plan.river(z+1)-plan.river(z-1))/2;a[k+2]=v;
  }
  far.wet.needsUpdate=true;
 }

 function plant(){
  if(props)scene.remove(props);
  props=new T.Group();wheel=null;
  const r=rng(site.id==='bend'?41:87),{plan}=site,balls=[],cones=[],trunks=[],stones=[];
  for(let n=0;n<2600;n++){
   const x=OFF+4+r()*(OUT-8),z=OFF+4+r()*(OUT-8),near=Math.abs(x-plan.river(z));
   const y=plan.height(x,z),inside=x>-1&&z>-1&&x<65&&z<65;
   const clear=inside?(x>6&&x<58&&z>7):x>55&&x<90&&z>55&&Math.hypot((x-58)/12,1)<1.6;
   if(near<plan.half+2.6){if(near>plan.half+.3&&r()<.55)stones.push([x,y,z,.25+r()*.5]);continue}
   if(clear||y<-.9){if(inside&&r()<.03&&y>-.6)stones.push([x,y,z,.18+r()*.22]);continue}
   if(r()>.42)continue;
   const s=.8+r()*.65;
   if(r()<.36)cones.push([x,y,z,s]);else balls.push([x,y,z,s]);
   trunks.push([x,y,z,s]);
  }
  const m=new T.Matrix4(),q=new T.Quaternion(),c=new T.Color();
  const many=(geo,list,put,tint)=>{
   const mesh=new T.InstancedMesh(geo,new T.MeshLambertMaterial(),list.length);mesh.frustumCulled=false;
   list.forEach((p,i)=>{mesh.setMatrixAt(i,put(p,i));mesh.setColorAt(i,tint(c,i))});props.add(mesh);
  };
  const at=(x,y,z,a,b=a,d=a)=>m.compose(new T.Vector3(x,y,z),q.identity(),new T.Vector3(a,b,d));
  const ball=new T.SphereGeometry(1,10,8),leaf=['#8a9a31','#a3ab35','#74892f','#98a53c','#5f8547'];
  const lumps=balls.flatMap(([x,y,z,s],i)=>[[x,y+2.5*s,z,1.5*s,i],[x+.95*s,y+2*s,z+.4*s,1.05*s,i],[x-.8*s,y+1.95*s,z+.75*s,1.1*s,i],[x+.1*s,y+3.5*s,z-.2*s,1.02*s,i]]);
  many(ball,lumps,p=>at(p[0],p[1],p[2],p[3],p[3]*.92),(c,i)=>c.set(leaf[lumps[i][4]%5]).multiplyScalar(1+.07*(i%4)));
  const tiers=cones.flatMap(([x,y,z,s],i)=>[0,1,2].map(k=>[x,y+(1.5+k*1.15)*s,z,(1.5-k*.37)*s,i]));
  many(new T.ConeGeometry(1,1.35,9),tiers,p=>at(p[0],p[1],p[2],p[3],p[3]*1.15),(c,i)=>c.set(tiers[i][4]%2?'#4b6a45':'#3c5a42').multiplyScalar(1+.09*(i%3)));
  many(new T.CylinderGeometry(.2,.28,1.9,7),trunks,p=>at(p[0],p[1]+.8*p[3],p[2],p[3]),c=>c.set('#7a5233'));
  const spots=new T.InstancedMesh(new T.CircleGeometry(1,14).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#2c3a12',transparent:true,opacity:.27,depthWrite:false}),trunks.length);
  spots.frustumCulled=false;trunks.forEach(([x,y,z,s],i)=>spots.setMatrixAt(i,at(x+.7*s,y+.09,z-.3*s,1.9*s,1,1.6*s)));props.add(spots);
  many(new T.DodecahedronGeometry(1,0),stones,(p,i)=>m.compose(new T.Vector3(p[0],p[1]+p[3]*.2,p[2]),new T.Quaternion().setFromEuler(new T.Euler(i,i*2.1,i*.7)),new T.Vector3(p[3]*1.2,p[3]*.8,p[3])),(c,i)=>c.set(i%2?'#a39a8a':'#8d8779'));
  if(site.id==='ford')mill();
  scene.add(props);
 }
 function mill(){
  const z=30,x=site.plan.river(z)+4.3,g=new T.Group();
  const paint=c=>new T.MeshLambertMaterial({color:c}),wood=paint('#98653a'),dark=paint('#6d4527'),brass=paint('#d9a53c'),metal=paint('#67908a'),cream=paint('#e6c48d'),stone=paint('#a69a84');
  const add=(to,geo,mat,px,py,pz)=>{const o=new T.Mesh(geo,mat);o.position.set(px,py,pz);to.add(o);return o};
  add(g,new T.BoxGeometry(5,.6,5.4),stone,5.4,.35,0);add(g,new T.BoxGeometry(4.4,2.4,4.8),cream,5.4,1.8,0);
  add(g,new T.CylinderGeometry(2.45,2.45,5.3,18,1,false,-Math.PI/2,Math.PI).rotateX(-Math.PI/2),metal,5.4,2.95,0);
  for(const s of [-2.65,0,2.65])add(g,new T.TorusGeometry(2.45,.17,7,18,Math.PI),brass,5.4,2.95,s)
  add(g,new T.BoxGeometry(.15,1.5,1.1),paint('#51747b'),3.15,1.35,1.2);
  add(g,new T.CylinderGeometry(.36,.42,1.7,10),stone,6.4,5.7,-1.2);
  wheel=new T.Group();const pivot=new T.Group();pivot.position.set(-1.7,.75,0);pivot.rotation.y=Math.PI/2;
  for(const s of [-.65,.65])add(wheel,new T.TorusGeometry(1.95,.16,7,24),wood,0,0,s);
  for(let k=0;k<10;k++){const a=k*Math.PI/5;
   const p=add(wheel,new T.BoxGeometry(.75,.11,1.5),dark,Math.cos(a)*1.9,Math.sin(a)*1.9,0);p.rotation.z=a;
   if(k<5)for(const s of [-.65,.65]){const b=add(wheel,new T.BoxGeometry(3.8,.14,.12),wood,0,0,s);b.rotation.z=a}}
  add(wheel,new T.CylinderGeometry(.34,.34,1.9,12).rotateX(Math.PI/2),brass,0,0,0);
  pivot.add(wheel);g.add(pivot);
  add(g,new T.CylinderGeometry(.16,.16,4.4,10).rotateZ(Math.PI/2),metal,.9,.75,0);add(g,new T.BoxGeometry(.4,1.5,.5),dark,1.5,.1,0);
  g.rotation.y=0;g.position.set(x,0,z);props.add(g);
 }
 return {
  size,pan,pinch,pick,screen,focus,
  get zoom(){return zoom},
  look(x,z,k){focus.set(x,0,z);zoom=k;aim()},
  show(next){
   site=next;drawn=-1;outerFlow='';
   const a=far.land.image.data;
   for(let i=0,k=0;i<OUT*OUT;i++,k+=4){const x=OFF+i%OUT,z=OFF+(i/OUT|0);a[k]=site.plan.height(x,z);a[k+1]=0;a[k+2]=site.plan.bed(x,z);a[k+3]=0}
   far.land.needsUpdate=true;plant();
  },
  // flow: in from upstream, out down the river, out down the hollow
  draw(seconds,flow,moving){
   if(!site)return;
   if(drawn!==site.revision)paintLand();
   paintWater();paintOuter(flow);
   near.uniforms.time.value+=seconds;far.uniforms.time.value=near.uniforms.time.value;
   if(wheel&&moving){
    const i=Math.round((site.plan.river(30)+2.6)/STEP)+Math.round(30/STEP)*SIZE,w=site.water;
    if(w.depth[i]>.25)wheel.rotation.z-=w.qz[i]/w.depth[i]*seconds*.55;
   }
   renderer.render(scene,camera);
  }
 };
}
