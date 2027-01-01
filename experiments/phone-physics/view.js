// Draws the test with Three.js in the same kind of angled, flat-perspective view as the game.
import * as T from './vendor/three.js';
import {STEP,N,HALF,DOZER,CAR} from './world.js';
const MAX=6000;

function merge(parts){
 const pos=[],nor=[],col=[],limb=[],shirt=[];
 for(const {g,color,swing=0,pivot=0,tint=0} of parts){
  const q=g.index?g.toNonIndexed():g,c=new T.Color(color),p=q.attributes.position,n=q.attributes.normal;
  for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(n.getX(i),n.getY(i),n.getZ(i));col.push(c.r,c.g,c.b);limb.push(swing,pivot);shirt.push(tint)}
 }
 const out=new T.BufferGeometry();
 for(const [name,list,size] of [['position',pos,3],['normal',nor,3],['color',col,3],['limb',limb,2],['shirt',shirt,1]])out.setAttribute(name,new T.Float32BufferAttribute(list,size));
 return out;
}
const box=(w,h,d,x,y,z)=>new T.BoxGeometry(w,h,d).translate(x,y,z);

function zombie(){
 const ball=(r,x,y,z)=>new T.SphereGeometry(r,8,6).translate(x,y,z);
 const limb=(r,l,x,y,z)=>new T.CapsuleGeometry(r,l,2,6).translate(x,y,z);
 return merge([
  {g:new T.CapsuleGeometry(.25,.3,3,8).translate(0,.85,0),color:'#ffffff',tint:1},
  {g:ball(.27,0,1.45,.04),color:'#a9b894'},{g:ball(.05,-.1,1.5,.28),color:'#f5eed5'},{g:ball(.05,.1,1.5,.28),color:'#f5eed5'},
  {g:limb(.08,.4,-.28,0,0).rotateX(-1.25).translate(0,1.02,.26),color:'#a9b894',swing:.25,pivot:1.05},
  {g:limb(.08,.4,.28,0,0).rotateX(-1.25).translate(0,1.02,.26),color:'#a9b894',swing:-.25,pivot:1.05},
  {g:limb(.11,.3,-.13,.3,0),color:'#4d5a63',swing:-.55,pivot:.6},{g:limb(.11,.3,.13,.3,0),color:'#4d5a63',swing:.55,pivot:.6}]);
}
export const ZOMBIE_TRIANGLES=zombie().attributes.position.count/3;

export function createView(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
 const scene=new T.Scene();scene.background=new T.Color('#6f9a54');
 const camera=new T.OrthographicCamera(-15,15,15,-15,1,300);
 scene.add(new T.HemisphereLight('#fff4dc','#5d7350',2.1));
 const sun=new T.DirectionalLight('#fff1cf',2.2);sun.position.set(-20,30,12);scene.add(sun);
 const focus=new T.Vector3(1.5,0,-2);let across=29;
 function resize(){
  const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight;
  // Same sharpness cap as the game.
  renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2450000/(w*h))));renderer.setSize(w,h,false);
  aim();
 }
 function aim(){
  const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight,half=w<h?across/2:across*.8*w/h/2;
  camera.left=-half;camera.right=half;camera.top=half*h/w;camera.bottom=-half*h/w;
  camera.position.set(focus.x,focus.y+70,focus.z+62);camera.lookAt(focus);camera.updateProjectionMatrix();
 }
 // Ground
 const ground=new T.BufferGeometry(),M=N+1,gp=new Float32Array(M*M*3),gc=new Float32Array(M*M*3),index=new Uint32Array(N*N*6);
 for(let j=0,k=0;j<N;j++)for(let i=0;i<N;i++){const a=j*M+i;index.set([a,a+M,a+1,a+1,a+M,a+M+1],k);k+=6}
 ground.setIndex(new T.BufferAttribute(index,1));
 ground.setAttribute('position',new T.BufferAttribute(gp,3));ground.setAttribute('color',new T.BufferAttribute(gc,3));
 const land=new T.Mesh(ground,new T.MeshLambertMaterial({vertexColors:true}));land.frustumCulled=false;scene.add(land);
 const grass=new T.Color('#86b061'),dirt=new T.Color('#b58a55'),deep=new T.Color('#7d5a38'),mix=new T.Color();
 function setGround(heights){
  for(let n=0;n<M*M;n++){
   const y=heights[n];gp[n*3]=(n%M)*STEP-HALF;gp[n*3+1]=y;gp[n*3+2]=(n/M|0)*STEP-HALF;
   mix.copy(Math.abs(y)<.03?grass:y>0?dirt:deep);if(Math.abs(y)<.03&&((n%M>>4)+(n/M>>4))%2)mix.multiplyScalar(.965);
   gc[n*3]=mix.r;gc[n*3+1]=mix.g;gc[n*3+2]=mix.b;
  }
  ground.attributes.position.needsUpdate=ground.attributes.color.needsUpdate=true;ground.computeVertexNormals();
 }
 // Some standing scenery, so the phone is not drawing an empty field.
 {const tree=merge([{g:new T.CylinderGeometry(.18,.25,1.4,6).translate(0,.7,0),color:'#76563a'},{g:new T.IcosahedronGeometry(1.25,1).translate(0,2.3,0),color:'#4f8246'},{g:new T.IcosahedronGeometry(.85,1).translate(.3,3.3,.1),color:'#639a50'}]);
  const trees=new T.InstancedMesh(tree,new T.MeshLambertMaterial({vertexColors:true}),170),m=new T.Matrix4();
  for(let n=0;n<170;n++){const side=n%4,t=(n/170)*64-32,o=33+(n*7%5)*1.3;const x=side<2?(side?o:-o):t,z=side<2?t:(side===2?o:-o);m.makeScale(1,.9+(n%5)*.08,1).setPosition(x,0,z);trees.setMatrixAt(n,m)}
  trees.frustumCulled=false;scene.add(trees);}
 // Machines and cars
 const yellow='#edb233',dark='#42494b';
 const dozerShape=merge([...DOZER.map((p,i)=>({g:box(...p.half.map(v=>v*2),...p.at),color:i<2?dark:i===4?'#9fb0b5':i===3?'#4c6f80':yellow})),
  {g:box(1.7,.16,1.4,0,2.32,-.8),color:yellow},{g:box(.5,.35,3.9,-1.1,.3,0),color:'#2f3537'},{g:box(.5,.35,3.9,1.1,.3,0),color:'#2f3537'},{g:new T.CylinderGeometry(.1,.1,.8,8).translate(.4,2.2,1),color:dark}]);
 const carShape=c=>merge([{g:box(1.8,.65,4.4,0,-.18,0),color:c},{g:box(1.6,.5,2.2,0,.35,-.2),color:'#5d7c86'},{g:box(1.5,.08,1.9,0,.56,-.2),color:c},
  ...[[-.75,-1.4],[.75,-1.4],[-.75,1.4],[.75,1.4]].map(([x,z])=>({g:new T.CylinderGeometry(.33,.33,.3,10).rotateZ(Math.PI/2).translate(x,-.27,z),color:'#2b2f30'}))]);
 const paint=new T.MeshLambertMaterial({vertexColors:true}),cars=['#b5533c','#5f8f9b','#d9c9a0','#7d8a5a','#a8763e'].map(carShape),models=new Map();
 // Crowd: one draw call, legs and arms swung by the graphics chip.
 const phase=new T.InstancedBufferAttribute(new Float32Array(MAX),1),clock={value:0};
 const body=zombie();body.setAttribute('phase',phase);
 const cloth=new T.MeshLambertMaterial({vertexColors:true});
 cloth.onBeforeCompile=s=>{
  s.uniforms.clock=clock;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 limb;attribute float shirt,phase;uniform float clock;')
   .replace('#include <color_vertex>','vColor=color*mix(vec3(1.),instanceColor,shirt);')
   .replace('#include <begin_vertex>','float sw=limb.x*sin(clock*5.+phase),sc=cos(sw),ss=sin(sw);vec3 transformed=position;transformed.y-=limb.y;transformed.yz=vec2(transformed.y*sc-transformed.z*ss,transformed.y*ss+transformed.z*sc);transformed.y+=limb.y;transformed.x+=.05*sin(clock*2.5+phase)*position.y;');
 };
 const crowd=new T.InstancedMesh(body,cloth,MAX),shirts=['#b5533c','#d8a93e','#5c7f92','#6b7a45','#cfc3a2','#5a6b70'].map(c=>new T.Color(c));
 for(let n=0;n<MAX;n++)crowd.setColorAt(n,shirts[n*7%6]);
 crowd.frustumCulled=false;crowd.count=0;scene.add(crowd);
 const mat=crowd.instanceMatrix.array;
 crowd.instanceMatrix.setUsage(T.DynamicDrawUsage);
 function place(n,x,y,z,yaw){
  const c=Math.cos(yaw),s=Math.sin(yaw),o=n*16;
  mat[o]=c;mat[o+2]=-s;mat[o+5]=1;mat[o+8]=s;mat[o+10]=c;mat[o+12]=x;mat[o+13]=y;mat[o+14]=z;mat[o+15]=1;
 }
 addEventListener('resize',resize);resize();
 return {setGround,
  look(x,z,width){focus.set(x,0,z);if(width)across=width;aim()},
  clear(){for(const m of models.values())scene.remove(m);models.clear();crowd.count=0},
  draw(world,light,time){
   clock.value=time;let n=0;const seen=new Set();
   for(const b of world.bodies){
    if(b.kind==='walker'){place(n,b.x,b.y-.9,b.z,b.yaw);phase.array[n++]=b.phase;continue}
    let m=models.get(b);
    if(!m){m=new T.Mesh(b.kind==='dozer'?dozerShape:cars[models.size%cars.length],paint);models.set(b,m);scene.add(m)}
    m.position.set(b.x,b.y,b.z);m.quaternion.set(b.qx,b.qy,b.qz,b.qw);seen.add(b);
   }
   for(const [b,m] of models)if(!seen.has(b)){scene.remove(m);models.delete(b)}
   if(light)for(let i=0;i<light.count;i++){place(n,light.x[i],light.y[i],light.z[i],light.yaw[i]);phase.array[n++]=light.phase[i]}
   if(n!==crowd.count||n){crowd.count=n;crowd.instanceMatrix.clearUpdateRanges();crowd.instanceMatrix.addUpdateRange(0,n*16);crowd.instanceMatrix.needsUpdate=true;phase.needsUpdate=true}
   renderer.render(scene,camera);
  },
  pick(px,py){
   const v=new T.Vector3(px/canvas.clientWidth*2-1,1-py/canvas.clientHeight*2,0),d=new T.Vector3(0,0,-1).transformDirection(camera.matrixWorld);
   v.unproject(camera);const t=-v.y/d.y;return {x:v.x+d.x*t,z:v.z+d.z*t};
  }};
}
