import {vehicleShadows} from './fleet.js';
import {actors,driver,eachActor,simulatedWild,digInView} from './driver.js';
import {diggerModels} from './digger.js';
import {crewModels,crewShadow} from './crew-art.js';
import {soilPatch,groundOpening} from './soil-render.js';
import {waterPatch,waterMaterial} from './water-render.js';
import {ridgeWaterModels} from './ridge-water.js';
import * as T from 'three';
import {createKit} from './kit.js';
import {bladeModel} from './dozer-model.js';
import {materials} from './surface.js';
import {ChunkCache,TILE,rng} from './valley.js';
import {channel,bank} from './region.js';
import {regionChunk} from './wilds.js';
import {shadows} from './landmarks.js';
import {scenery} from './scenery.js';
import {drawn} from './models.js';
import {modelStore} from './model-store.js';
import {turbineParts,turbineAxes} from './renewables.js';
import {RISE,RUN} from './camera.js';

const models={...drawn,driver,...diggerModels,...crewModels,...ridgeWaterModels,...turbineParts};
const axes={
 mill:{part:'wheel',pivot:[-3.22,1.22,0],rx:-.54},
 windmill:{part:'sails',pivot:[0,6.55,2.68],rz:-.31},
 ...turbineAxes
};
const radius={residence:4.8,storefront:5,green:5,highrise:6.4,townhouse:4.7,lamp:.56,car:2.7,bench:1.4,mine:9,mesa:5.7,peak:7.9,cactus:.8,ore:2.3,palm:1.05,sandstone:1.8,granite:1.8,drybrush:.63,orchard:7.6,paddock:6.7,market:6,cottage:3.55,barn:5.7,shop:4.3,tank:3,mill:3,windmill:3,garden:5.3,
 tractor:2.75,tree:2.4,pine:1.9,fir:2,bush:1.2,rock:1.1,pebble:.36,sign:.6,logs:1.65,well:1.63,cargo:1.6};
const matrix=new T.Matrix4(), q=new T.Quaternion(), euler=new T.Euler();
const pos=new T.Vector3(),scale=new T.Vector3();
function transform(x,y,z,yaw,s){
 return matrix.compose(pos.set(x,y,z),q.setFromEuler(euler.set(0,yaw,0)),scale.setScalar(s));
}
function softSpot(){
 const board=document.createElement('canvas');board.width=board.height=64;
 const g=board.getContext('2d'),f=g.createRadialGradient(32,32,0,32,32,32);
 for(const [a,b] of [[0,1],[.31,.86],[.6,.46],[.86,.08],[1,0]])f.addColorStop(a,'rgba(255,255,255,'+b+')');
 g.fillStyle=f;g.fillRect(0,0,64,64);
 return new T.CanvasTexture(board);
}
function lighting(scene,soft){
 const sky=new T.HemisphereLight(0xfff8f0,0xe8ba94,1.59);
 const sun=new T.DirectionalLight(0xffefd4,2.24);
 const rim=new T.DirectionalLight(0xd1ebff,.87);
 rim.position.set(2,4,-6);sun.castShadow=true;
 const size=soft?1024:2048;sun.shadow.mapSize.set(size,size);
 sun.shadow.normalBias=.041;sun.shadow.bias=-.00023;
 sun.shadow.radius=2.3;
 scene.add(sky,sun,sun.target,rim);
 return sun;
}
export function world(canvas){
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
 const soft=renderer.capabilities.maxTextureSize<8192;
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=T.PCFShadowMap;
 renderer.shadowMap.autoUpdate=false;
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-20,20,10,-10,1,1600);
 const sun=lighting(scene,soft),m=materials();
 const ground=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),m.ground);
 const shade=new T.Mesh(ground.geometry,m.shade);
 shade.receiveShadow=true;
 ground.add(shade);
 scene.add(ground);
 const opening=groundOpening(m.ground,m.shade),updateSoil=soilPatch();
 // Water lies on the soil just drawn. See water-render.js.
 const updateWater=waterPatch(),flowing=new T.Mesh(new T.BufferGeometry(),waterMaterial());
 let wetBed=null;
 flowing.visible=false;scene.add(flowing);
 function drawWater(site,t){
  flowing.visible=!!site?.water&&!!bed;if(!flowing.visible)return;
  if(wetBed!==site.soil){wetBed=site.soil;bedMoved=true}
  const geo=updateWater(site.water,bed.geometry,bedMoved);bedMoved=false;if(geo)flowing.geometry=geo;
  flowing.position.set(site.x,.01,site.z);flowing.material.uniforms.time.value=t%1000;
 }
 let bed,bedMoved=false;
 function drawSoil(site){
   opening(site);
   if(bed)bed.visible=!!site;
   if(!site)return;
   const geo=updateSoil(site.soil);
   if(!geo)return;
   bedMoved=true;
   if(!bed){
     // Reuse the same light and grain as the machinery. Alpha is confined
     // to the falloff at the edge. Draw it before contact shadows.
     const mat=m.solid.clone();
     mat.onBeforeCompile=m.solid.onBeforeCompile;
     Object.assign(mat,{side:T.FrontSide,transparent:true,alphaTest:.01});
     bed=new T.Mesh(geo,mat);
     bed.receiveShadow=true;bed.renderOrder=-1;scene.add(bed);
   }
   // Keep the apron between the map and the contact shadows at .016 m.
   bed.position.set(site.x,.008,site.z);
 }
 const chunks=new ChunkCache(500,regionChunk),batches=new Map(),rotors=[],smoke=[];
 const spot=softSpot();
 const ao=new T.InstancedMesh(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),
   new T.MeshBasicMaterial({map:spot,color:0x19230d,transparent:true,depthWrite:false,opacity:.54}),18432);
 ao.frustumCulled=false;ao.renderOrder=1;scene.add(ao);
 const puff=new T.InstancedMesh(new T.SphereGeometry(1,8,6),
  new T.MeshLambertMaterial({color:0xffefd7,transparent:true,opacity:.46,depthWrite:false}),96);
 puff.frustumCulled=false;puff.renderOrder=3;scene.add(puff);
 const sparkle=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),
  new T.MeshBasicMaterial({color:0xe2fffb,transparent:true,opacity:.72,depthWrite:false,map:spot}),2400);
 sparkle.frustumCulled=false;sparkle.renderOrder=2;scene.add(sparkle);
 const rand=rng(380);
 const sparkles=Array.from({length:480},()=>[rand(),rand()*2-1,rand()*17]);
 const places=new Map();
 for(const p of scenery)places.set(p.type+':'+(p.visual??p.variant),[p.type,p.visual??p.variant]);
 const store=modelStore((name,l,v)=>{const k=createKit(),chimney=models[name](k,l,v);return {geo:k.finish(),chimney}},{all:[...places.values()].filter(([name])=>models[name])});
 const model=store.get;
 // Every kind of surface is drawn once, very small, behind the first view.
 // The graphics chip then prepares it there, not when it first comes up.
 function warm(){
   const geo=createKit();geo.box(0,0,0,.01,.01,.01,'#888');const tiny=geo.finish(),group=new T.Group();
   const glass=m.solid.clone();glass.onBeforeCompile=m.solid.onBeforeCompile;Object.assign(glass,{side:T.FrontSide,transparent:true,alphaTest:.01});
   for(const mat of [m.solid,glass,ao.material]){
     const one=new T.Mesh(tiny,mat),many=new T.InstancedMesh(tiny,mat,1);many.setMatrixAt(0,transform(0,0,0,0,1));
     one.receiveShadow=many.receiveShadow=one.castShadow=many.castShadow=mat===m.solid;if(mat===glass)one.receiveShadow=true;
     one.frustumCulled=many.frustumCulled=false;group.add(one,many);
   }
   group.position.set(cx,-3,cz);scene.add(group);
   return ()=>{scene.remove(group);tiny.dispose()};
 }
 function batch(asset,matrix){
   let b=batches.get(asset.key);
   if(!b||b.count===b.instanceMatrix.count){
    const old=b;
    const capacity=old?old.count*2:16;
    b=new T.InstancedMesh(asset.geo,m.solid,capacity);
    b.count=0;b.frustumCulled=false;b.castShadow=true;b.receiveShadow=true;
    if(old){
     b.instanceMatrix.array.set(old.instanceMatrix.array);b.count=old.count;
     scene.remove(old);old.dispose();
    }
    scene.add(b);batches.set(asset.key,b);
   }
   b.setMatrixAt(b.count++,matrix);
 }
 let zoom=0,cx=0,cz=0,w=0,h=0,viewWidth=0,viewDepth=0,bounds=null,first=true,cold=true;
 function refresh(){
   const pad=Math.max(1.5,viewWidth*.037);
   const x0=cx-viewWidth/2-pad-18,x1=cx+viewWidth/2+pad+18;
   const z0=cz-viewDepth/2-pad-17,z1=cz+viewDepth/2+pad+18+45*RUN/RISE;
   const detail=Math.min(zoom,1350/viewWidth,1220/viewDepth);
   const level=detail>16?0:detail>6.5?1:2;
   // Vehicles carry finer fittings, which only read from closer in.
   const fittings=detail>24?0:detail>9?1:2;
   const foliageDetail=Math.min(zoom,1100/viewWidth,850/viewDepth);
   const plants=foliageDetail<8?2:foliageDetail<21?1:0;
   const visibility=[2.65,5,8].filter(v=>foliageDetail>v).length;
   if(bounds&&x0>bounds.x0+1&&x1<bounds.x1-1&&z0>bounds.z0+1&&z1<bounds.z1-1&&level===bounds.level&&fittings===bounds.fittings&&visibility===bounds.visibility&&plants===bounds.plants&&zoom/bounds.zoom<1.23&&zoom/bounds.zoom>.82)return;
   const xMin=x0-pad,xMax=x1+pad,zMin=z0-pad,zMax=z1+pad;
   bounds={x0:xMin,x1:xMax,z0:zMin,z1:zMax,level,fittings,zoom,visibility,plants};
   store.begin(first);first=false;
   for(const b of batches.values())b.count=0;
   for(const {mesh} of rotors)scene.remove(mesh);
   rotors.length=0;smoke.length=0;ao.count=0;
   function add(p,wild){
    const {type,x,z,yaw,variant}=p;
    const edge=p.cull??(p.site?22:0);
    if(x<xMin-edge||x>xMax+edge||z<zMin-edge||z>zMax+edge)return;
    let s=p.scale;
    if(type==='pebble')s*=.29;
    if(wild){
     if(visibility<3&&(type==='flowers'||type==='grass'||type==='pebble'||type==='reed'))return;
     if(visibility<1&&(type==='bush'||type==='rock'))return;
    }
    if(wild && (x<xMin+1||x>xMax-2||z<zMin+1||z>zMax-3))return;
    const lod=wild?plants:p.vehicle?fittings:level;
    const asset=store.pick(type,lod,p.visual??variant);
    const t=transform(x,p.y??0,z,yaw,s);
    batch(asset,t);
    if(Array.isArray(asset.chimney)&&asset.chimney.length===3)smoke.push(new T.Vector3(...asset.chimney).applyMatrix4(t));
    if(axes[type]){
     const {part,pivot,rx=0,rz=0}=axes[type];
     const rotor=store.pick(part,lod,type==='windTurbine'?variant:0);
     const mesh=new T.Mesh(rotor.geo,m.solid);
     mesh.receiveShadow=true;
     mesh.position.set(...pivot).applyMatrix4(t);
     mesh.scale.setScalar(s);
     rotors.push({mesh,rx,rz,yaw});scene.add(mesh);
    }
    const footprint=vehicleShadows[type]??shadows[type]??crewShadow[type];
    const span=radius[type]??footprint?.[0];
    if(span&&(visibility>0||!wild||span>1.6)&&ao.count<ao.instanceMatrix.count){
      const r=s*span;
      const contact=transform(x+.17*s,.016,z-.07*s,yaw,r);
      if(footprint)contact.scale(scale.set(1,1,footprint[1]/span));
      if(type==='garden'||type==='logs'||type==='orchard'||type==='paddock')contact.scale(scale.set(1,1,.68));
      ao.setMatrixAt(ao.count++,contact);
    }
   }
   for(const place of scenery)if(!actors.dig?.hidden?.has(place)&&(!place.vehicle||!actors.moved.has(place)))add(place,false);
   for(const p of actors.standing)add(p,false);
   for(let i=Math.floor(xMin/TILE);i<=Math.floor(xMax/TILE);i++)
    for(let j=Math.floor(zMin/TILE);j<=Math.floor(zMax/TILE);j++)
     for(const item of chunks.get(i,j))if(!simulatedWild(item))add(item,true);
   ao.instanceMatrix.needsUpdate=true;
   for(const b of batches.values()){
    b.visible=b.count>0;
    if(b.visible)b.instanceMatrix.needsUpdate=true;
   }
   const extent=Math.max(xMax-xMin,zMax-zMin)*.55;
   sun.position.set(cx-160,260,cz+114);
   sun.target.position.set(cx,0,cz);
   const sc=sun.shadow.camera;
   Object.assign(sc,{left:-extent,right:extent,top:extent,bottom:-extent,near:1,far:810});
   sun.shadow.normalBias=Math.min(.24,Math.max(.021,extent*.00145));
   sun.shadow.bias=-.000054;
   sc.updateProjectionMatrix();
   renderer.shadowMap.needsUpdate=true;
 }
 function view(cam,width,height){
   if(w!==width||h!==height){
     w=width;h=height;
     renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt((soft?780000:2450000)/(w*h))));
     renderer.setSize(w,h,false);bounds=null;
   }
   cx=cam.x;cz=cam.z;zoom=cam.zoom;
   viewWidth=w/zoom;viewDepth=h/(zoom*RISE);
   camera.position.set(cx,RISE*700,cz+RUN*700);camera.lookAt(cx,0,cz);
   camera.left=-viewWidth/2;camera.right=viewWidth/2;camera.top=h/(2*zoom);camera.bottom=-camera.top;
   camera.updateProjectionMatrix();
   m.paint(ground,cx,cz,viewWidth,viewDepth,zoom,renderer);
   refresh();
 }
 // Movable meshes share the scenery geometry but keep their own transforms.
 // A soft footprint follows them without rebaking the static shadow map.
 const mobile=[],dozer=bladeModel();
 function drawActors(){
   let count=0;
   eachActor(({x,z,yaw,lift=0,pitch=0,roll=0,pivot=.74,scale:s=1,twist=0,blade,grounded=false,bed=false},type,variant,footprint)=>{
     const pad=footprint?12:6;
     if(Math.abs(x-cx)>viewWidth/2+pad||Math.abs(z-cz)>viewDepth/2+pad+1+lift*RUN/RISE)return;
     const geo=blade===undefined?model(type,0,variant).geo:dozer(0,variant,blade);
     if(!mobile[count]){
       const mesh=new T.Mesh(geo,m.solid),contact=new T.Mesh(ao.geometry,ao.material.clone());
       mesh.receiveShadow=true;
       contact.renderOrder=1;
       scene.add(mesh,contact);
       mobile.push({mesh,contact});
     }
     const {mesh,contact}=mobile[count++];
     mesh.visible=true;mesh.geometry=geo;
     // Trees pivot at their roots. Preserve the original branch orientation
     // relative to the fall direction even when the trunk starts to tip.
     mesh.scale.setScalar(s);
     mesh.rotation.set(pitch,yaw,roll,'YXZ');
     if(twist)mesh.rotateY(twist);
     mesh.position.set(x,pivot*s+lift,z);mesh.translateY(-pivot*s);
     const [w,d,reach=0]=footprint??vehicleShadows[type]??crewShadow[type]??(bed?[.4,.36]:[.61,.57]);
     contact.visible=w>0&&d>0;
     const size=grounded||bed?1:1/(1+.09*lift);
     contact.position.set(x+Math.sin(yaw)*reach*s,.016,z+Math.cos(yaw)*reach*s);contact.rotation.set(grounded?pitch:0,yaw,grounded?roll:0,'YXZ');
     if(grounded||bed)contact.position.y+=lift+.04;
     contact.scale.set(w*s*size,1,d*s*size);contact.material.opacity=ao.material.opacity*size*size;
   });
   for(let i=count;i<mobile.length;i++)mobile[i].mesh.visible=mobile[i].contact.visible=false;
 }
 function paint(t){
   const site=digInView({cam:{x:cx,z:cz,zoom},w,h})?actors.dig:null;
   // What the last frames built is ready to take its place.
   if(store.tend()){bounds=null;refresh()}
   drawSoil(site);drawWater(site,t);
   drawActors();
   for(const {mesh,rx,rz,yaw} of rotors){
    mesh.rotation.set(t*rx,yaw,t*rz,'YXZ');
   }
   
   puff.count=0;
   if(zoom>5)for(const v of smoke)for(let j=0;j<6&&puff.count<puff.instanceMatrix.count;j++){
    let u=(t*.32+v.x*7.51+j/6)%1;if(u<0)u++;
    const s=(.15+.42*u)*Math.min(1,(1-u)*4,u*14);
    puff.setMatrixAt(puff.count++,transform(v.x+1.66*u*u+.06*Math.sin(u*14),v.y+2.45*u,v.z-.6*u,0,s));
   }
   puff.instanceMatrix.needsUpdate=true;
   sparkle.count=0;
   if(zoom>5&&Math.abs(cx-channel(cz))<viewWidth*.5+viewDepth*1.25+50){
    for(const [a,b,c] of sparkles){
      const z=Math.floor(cz/80)*80+(a*80+t*1.1)%80;
      for(let j=-2;j<=2;j++){
       const y=z+j*80;
       if(y< -70000||y>76000||Math.abs(y-cz)>viewDepth*.5+1)continue;
       const x=channel(y)+b*bank(y)*.94,s=Math.max(0,Math.sin(t*2.8+c));
       if(sparkle.count>=sparkle.instanceMatrix.count||s===0||Math.abs(x-cx)>viewWidth*.5+1)continue;
       const tr=transform(x,.024,y,.08*Math.sin(c),1).scale(scale.set(.14+s*.65,1,.12*s));
       sparkle.setMatrixAt(sparkle.count++,tr);
      }
    }
   }
   sparkle.instanceMatrix.needsUpdate=true;
   const cool=cold&&warm();cold=false;
   renderer.render(scene,camera);
   if(cool)cool();
 }
 return {view,paint,invalidate:()=>{bounds=null},soft,stats:()=>({...renderer.info.render,chunks:chunks.items.size,models:store.built.size}),
  // More to build: keep the frames coming.
  get busy(){return store.busy}};
}
