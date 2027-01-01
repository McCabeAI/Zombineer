import * as T from 'three';
import {rng} from './valley.js';
import {painter} from './terrain.js';

// Use the same colours, roads, coast and ground texture as the atlas. Once
// the plane has a margin, small camera moves only update the view matrix.
function paintedGround(){
  const sheet=document.createElement('canvas');
  const g=sheet.getContext('2d',{alpha:false});
  const draw=painter(g);
  let extent,ppm;
  const mat=new T.MeshBasicMaterial({toneMapped:false});
  // Receive only cast shadows here. A second lighting pass on the base map
  // would tint the grass and water as the view switches renderers.
  const shade=new T.ShadowMaterial({
    color:0x172635,opacity:.32,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  });
  function paint(plane,cx,cz,w,h,scale,renderer) {
    if(extent && scale>ppm*.68 && scale<ppm*1.46 &&
      cx-w/2>extent.x0 && cx+w/2<extent.x1 &&
      cz-h/2>extent.z0 && cz+h/2<extent.z1)return;
    const sx=w*1.44,sz=h*1.44;
    const x0=cx-sx*.5,z0=cz-sz*.5;
    extent={x0,z0,x1:x0+sx,z1:z0+sz};
    ppm=scale;
    const cap=Math.min(3072,renderer.capabilities.maxTextureSize);
    const ratio=Math.min(cap/sx,cap/sz,Math.sqrt(3400000/(sx*sz)),scale*renderer.getPixelRatio());
    const width=Math.max(1,Math.floor(sx*ratio)),height=Math.max(1,Math.floor(sz*ratio));
    if(!mat.map||sheet.width!==width||sheet.height!==height){
      mat.map?.dispose();
      sheet.width=width;sheet.height=height;
      const map=new T.CanvasTexture(sheet);
      // PlaneGeometry rotated -90 around X has V=1 at its northern edge.
      map.flipY=true;
      map.colorSpace=T.SRGBColorSpace;
      map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
      mat.map=map;
      mat.needsUpdate=true;
    }
    g.setTransform(width/sx,0,0,height/sz,-x0*width/sx,-z0*height/sz);
    draw(extent,scale,false);
    mat.map.needsUpdate=true;
    plane.position.set(cx,0,cz);
    plane.scale.set(sx,1,sz);
  }
  return {ground:mat,shade,paint};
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
