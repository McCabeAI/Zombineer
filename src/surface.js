import * as T from 'three';
import {rng} from './valley.js';
import {painter} from './terrain.js';
import {groundSheet} from './ground-mesh.js';
import {land} from './land.js';
import {dress} from './ground-look.js';

// Use the same colours, roads, coast and ground texture as the atlas. Once
// the plane has a margin, small camera moves only update the view matrix.
// There are two of everything. While one is in sight the next is made ready a
// little at a time, ahead of where the view is going, and then they change
// places.
const SLICE=2.5, LEAD=24, SOON=5, LAST=3, ROWS=192;
// The picture goes to the graphics chip a band at a time.
const band=document.createElement('canvas'),pen=band.getContext('2d',{alpha:false}),strip=new T.CanvasTexture(band),spot=new T.Vector2();
function* send(map,canvas,renderer,fresh){
  const {width,height}=canvas,rows=Math.min(ROWS,height);
  map.generateMipmaps=false;
  if(fresh){map.source.dataReady=false;map.needsUpdate=true;renderer.initTexture(map);map.source.dataReady=true}
  if(band.width!==width||band.height!==rows){band.width=width;band.height=rows}
  for(let y=0;y<height;y+=rows){
    const top=Math.min(y,height-rows);
    pen.drawImage(canvas,0,-top);
    // The smaller copies, for looking from further off, come with the last.
    map.generateMipmaps=y+rows>=height;
    renderer.copyTextureToTexture(strip,map,null,spot.set(0,height-rows-top));
    yield;
  }
}
function paintedGround(){
  const mat=new T.MeshBasicMaterial({toneMapped:false});
  dress(mat);
  // Receive only cast shadows here. A second lighting pass on the base map
  // would tint the grass and water as the view switches renderers.
  const shade=new T.ShadowMaterial({
    color:0x172635,opacity:.32,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  });
  let [front,back]=[0,1].map(()=>{
    const canvas=document.createElement('canvas'),g=canvas.getContext('2d',{alpha:false});
    return {canvas,g,draw:painter(g),sheets:groundSheet(),map:null,extent:null,ppm:0,datum:0,wet:false};
  });
  // Good enough to go on showing for a moment while a sharper one is made.
  const COARSE=[.3,5];
  const covers=(b,need,scale,[low,high]=[.68,1.46])=>b.extent && scale>b.ppm*low && scale<b.ppm*high &&
    need.x0>b.extent.x0 && need.x1<b.extent.x1 && need.z0>b.extent.z0 && need.z1<b.extent.z1;
  let until=Infinity;
  const late=()=>performance.now()>until;
  // Paint, send to the graphics chip, then fold the mesh, in separate frames.
  // `way` leans the margin towards where the view is heading.
  function* make(b,need,scale,way,renderer){
    const w=need.x1-need.x0,d=need.z1-need.z0,sx=w*1.6,sz=d*1.44;
    const x0=(need.x0+need.x1-sx)/2+way.x*w*.18,z0=(need.z0+need.z1-sz)/2+way.z*d*.1;
    const extent=b.extent={x0,z0,x1:x0+sx,z1:z0+sz};
    b.ppm=scale;
    const cap=Math.min(3072,renderer.capabilities.maxTextureSize);
    const ratio=Math.min(cap/sx,cap/sz,Math.sqrt(3400000/(sx*sz)),scale*renderer.getPixelRatio());
    const width=Math.max(1,Math.floor(sx*ratio)),height=Math.max(1,Math.floor(sz*ratio));
    const {canvas,g}=b;
    const fresh=!b.map||canvas.width!==width||canvas.height!==height;
    if(fresh){
      b.map?.dispose();
      canvas.width=width;canvas.height=height;
      const map=b.map=new T.CanvasTexture(canvas);
      // V=1 at the northern edge.
      map.flipY=true;
      map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    }
    g.setTransform(width/sx,0,0,height/sz,-x0*width/sx,-z0*height/sz);
    b.draw(extent,scale,false);
    yield;
    yield* send(b.map,canvas,renderer,fresh);
    b.datum=land((need.x0+need.x1)/2,(need.z0+need.z1)/2);
    b.wet=yield* b.sheets.lay(extent,b.datum,late,w*d*1.44*1.36);
  }
  function show(plane,sea){
    [front,back]=[back,front];
    const {sheets,extent,datum}=front;
    plane.geometry=plane.children[0].geometry=sheets.geo;sea.geometry=sheets.sea;
    if(!mat.map)mat.needsUpdate=true;
    mat.map=front.map;
    sea.visible=front.wet;
    plane.position.set(extent.x0,datum,extent.z0);sea.position.copy(plane.position);
  }
  // How each edge of the land in sight, and the scale, are moving per frame.
  let job=null,done=false,stale=false,last=null;
  const speed={x0:0,x1:0,z0:0,z1:0,s:0};
  function watch(need,scale){
    const jump=last&&Math.abs(need.x0+need.x1-last.x0-last.x1)>need.x1-need.x0;
    for(const k of ['x0','x1','z0','z1'])speed[k]=!last||jump?0:speed[k]*.6+(need[k]-last[k])*.4;
    speed.s=!last||jump?0:speed.s*.6+Math.log(scale/last.scale)*.4;
    last={...need,scale};
  }
  // Frames until the view leaves the sheet in sight, at this rate.
  function left(need,scale){
    const e=front.extent,{x0,x1,z0,z1,s}=speed,frames=(gap,v)=>v>1e-6?Math.max(0,gap)/v:Infinity;
    return Math.min(frames(need.x0-e.x0,-x0),frames(e.x1-need.x1,x1),frames(need.z0-e.z0,-z0),frames(e.z1-need.z1,z1),
      frames(Math.log(front.ppm*1.46/scale),s),frames(Math.log(scale/front.ppm/.68),-s));
  }
  const lean=(v,size)=>Math.max(-1,Math.min(1,v/(size*.004)));
  const way=need=>({x:lean((speed.x0+speed.x1)/2,need.x1-need.x0),z:lean((speed.z0+speed.z1)/2,need.z1-need.z0)});
  // The land in sight and the scale after some frames more of the same.
  function ahead(need,scale,frames){
    const x=(speed.x0+speed.x1)/2*frames,z=(speed.z0+speed.z1)/2*frames,k=Math.exp(-speed.s*frames);
    const mx=(need.x0+need.x1)/2,mz=(need.z0+need.z1)/2,at=(v,m,way)=>m+(v-m)*k+way;
    return [{x0:at(need.x0,mx,x),x1:at(need.x1,mx,x),z0:at(need.z0,mz,z),z1:at(need.z1,mz,z)},scale/k];
  }
  const some=ms=>{until=performance.now()+ms;done=job.next().done;if(done)until=Infinity;return done};
  let rough=false;
  // `need` is the land in sight. Returns whether another sheet came into view.
  function paint(plane,sea,need,scale,renderer) {
    watch(need,scale);
    const held=!stale&&covers(front,need,scale);
    // All the land is there, only too coarse or too fine: show it meanwhile.
    rough=!held&&!stale&&covers(front,need,scale,COARSE);
    if(rough){
      if(job&&!covers(back,need,scale,COARSE))job=null;
      if(!job){job=make(back,need,scale,way(need),renderer);done=false}
      if(!done&&!some(SLICE*2))return false;
      job=null;
      if(!covers(back,need,scale,COARSE))return false;
      show(plane,sea);rough=!covers(front,need,scale);return true;
    }
    if(job&&(stale||!held&&!covers(back,need,scale)))job=null;
    if(!held&&!job){
      // Nothing is ready for this view, so make it at once.
      stale=false;until=Infinity;
      for(const _ of make(back,need,scale,way(need),renderer));
      show(plane,sea);return true;
    }
    const frames=held?left(need,scale):0;
    // A sheet made for a way the view is no longer going is no use.
    if(job&&held&&frames<LEAD&&!covers(back,...ahead(need,scale,frames)))job=null;
    if(!job){
      if(frames>=LEAD)return false;
      // Make it for where the view will be when it is wanted.
      const [aim,at]=ahead(need,scale,Math.max(SOON,frames-LAST));
      job=make(back,aim,at,way(need),renderer);done=false;
    }
    if(held&&!done)some(frames<SOON?SLICE*2:SLICE);
    // Out of view already: finish it now.
    until=Infinity;
    while(!held&&!done)done=job.next().done;
    // Keep it until it is wanted, so each sheet lasts as long as it can.
    if(!done||held&&frames>LAST||!covers(back,need,scale))return false;
    job=null;show(plane,sea);return true;
  }
  // The same while nobody can see this ground yet: a little more of the sheet
  // for a view to come. Returns whether it is there.
  function prepare(plane,sea,need,scale,renderer){
    if(!stale&&covers(front,need,scale))return true;
    last=null;
    if(job&&!covers(back,need,scale))job=null;
    if(!job){job=make(back,need,scale,{x:0,z:0},renderer);done=false}
    if(!done&&!some(SLICE*2))return false;
    job=null;stale=false;show(plane,sea);return covers(front,need,scale);
  }
  return {ground:mat,shade,paint,prepare,busy:()=>rough,sheets:front.sheets,relay:()=>{stale=true}};
}

function texture(size, paint){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=size;
 paint(canvas.getContext('2d'),size);
 const tex=new T.CanvasTexture(canvas);
 tex.flipY=false;
 return tex;
}
function grain(){
 const tex=texture(512,(g,n)=>{
   const r=rng(8617);
   const im=g.createImageData(n,n);
   for(let j=0;j<im.data.length;j+=4){
     im.data[j]=r()*255;im.data[j+1]=r()*255;im.data[j+2]=r()*255;im.data[j+3]=255;
   }
   g.putImageData(im,0,0);
 });
 tex.wrapS=tex.wrapT=T.RepeatWrapping;
 return tex;
}
export function materials(){
  const seeds=grain();
  const m=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  m.customProgramCacheKey=()=>'parts';
  m.onBeforeCompile=shader=>{
   shader.uniforms.grainMap={value:seeds};
   shader.vertexShader='varying vec3 vField;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',`
    #include <worldpos_vertex>
    vec4 fieldPos = vec4(transformed,1.);
    #ifdef USE_INSTANCING
     fieldPos=instanceMatrix*fieldPos;
    #endif
    vField=(modelMatrix*fieldPos).xyz;
   `);
   shader.fragmentShader='uniform sampler2D grainMap;varying vec3 vField;\n'+shader.fragmentShader.replace('#include <color_fragment>',
    '#include <color_fragment>\n'+`
    vec3 dust=texture2D(grainMap,(vField.xz+vec2(.52,.83)*vField.y)/9.).rgb-.5;
    diffuseColor.rgb*=(.78+.22*smoothstep(0.,.65,vField.y))*(1.+dust.r*.116+dust.g*.045);
   `);
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float rim=pow(1.-max(dot(normal,vec3(0.,0.,1.)),0.),3.);
    float gloss=pow(max(dot(normal,normalize(vec3(-.30,.41,.845))),0.),26.);
    outgoingLight+=vec3(.95,.85,.65)*(.095*gloss+.055*rim)*(.38+diffuseColor.g);
    #include <opaque_fragment>`);
  };
  return {solid:m,...paintedGround()};
}
