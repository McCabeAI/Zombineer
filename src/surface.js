import * as T from 'three';
import {tradeTracks,rng,roads} from './valley.js';

function texture(size, paint){
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=size;
 paint(canvas.getContext('2d'),size);
 const tex=new T.CanvasTexture(canvas);
 tex.flipY=false;
 return tex;
}
function roadTexture(){
 return texture(2048,(g,n)=>{
   g.fillStyle='#000';g.fillRect(0,0,n,n);
   g.scale(n/256,n/256);g.translate(80,132);g.lineCap='round';
   for(const [extra,tone] of [[.25,'#555'],[.1,'#aaa'],[0,'#fff']]){
     g.strokeStyle=tone;
     for(const [x,z,u,v,w] of roads){
       g.lineWidth=w*2+extra;
       g.beginPath();g.moveTo(x,z);g.lineTo(u,v);g.stroke();
     }
   }
   tradeTracks(g,'#000');
   // Feather the ends of the footpaths into the meadow.
   g.globalCompositeOperation='destination-out';
   for(const [x,z] of [[-58,26],[161,-62],[9,18.1],[15,-6]]){
     const f=g.createRadialGradient(x,z,0,x,z,6);
     f.addColorStop(.24,'black');f.addColorStop(1,'transparent');
     g.fillStyle=f;g.fillRect(x-6,z-6,12,12);
   }
 });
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
const groundCode=`
 vec2 p=vField.xz;
 vec3 f=texture2D(grainMap,p/14.).rgb-.5;
 vec3 tufts=texture2D(grainMap,p/125.).rgb-.5;
 vec3 m=texture2D(grainMap,p/954.).rgb-.5;
 vec3 big=texture2D(grainMap,p/4670.).rgb-.5;
 float shade=dot(f,vec3(.26,.05,.02))+dot(tufts,vec3(.08,.12,.04))+dot(m,vec3(.07,.05,.02));
 float sun=.54+big.g*.57+m.b*.24+tufts.b*.18+.2*sin(p.x*.13+sin(p.y*.21))*cos(.18*p.y);
 vec3 grass=mix(vec3(.101,.237,.035),vec3(.363,.491,.071),sun);
 grass+=vec3(.016,.019,.003)*sin(p.x*7.15+f.g*3.)*cos(p.y*4.);
 float z=p.y;
 float bank=abs(p.x-(-14.+6.*sin(.078*z)-2.*sin(.159*z)+8.*sin(.025*z)))-(4.2+.56*sin(.096*z)+.29*sin(.24*z));
 vec2 uv=(p+vec2(80.,132.)+m.gb*.32+tufts.rg*.16+f.rb*.09)/256.;
 float path=texture2D(trails,uv).r;
 path*=1.-smoothstep(.48,.505,max(abs(uv.x-.5),abs(uv.y-.5)));
 float edge=bank+tufts.r*.22+m.g*.53;
 vec3 earth=mix(vec3(.365,.216,.086),vec3(.609,.384,.185),.3+.69*path+m.r*.32);
 grass=mix(grass,grass*.68,(1.-smoothstep(.0,.06,abs(path-.24)))*.25);
 grass=mix(grass,earth,smoothstep(.025,.91,path));
 grass=mix(vec3(.48,.32,.14),grass,smoothstep(.05,.57,edge));
 vec2 flowUV=vec2(p.x*.72,p.y*.36-clock*.62);
 float stream=texture2D(grainMap,flowUV/74.).r;
 float shimmer=sin(p.x*2.+z*6.-clock*4.+m.r*2.+stream*1.7);
 vec3 water=mix(vec3(.017,.158,.26),vec3(.026,.435,.487),.48+shimmer*.065+big.g*.22+stream*.19);
 water=mix(water,vec3(.312,.716,.556),smoothstep(-1.5,.14,edge));
 water+=vec3(.42,.46,.42)*smoothstep(.75,.96,stream)*smoothstep(.61,.99,shimmer);
 water+=vec3(.17,.21,.19)*smoothstep(-.26,0.,edge)*(.68+.72*stream);
 diffuseColor.rgb=mix(water,grass*(1.+shade),smoothstep(-.005,.11,edge));`;
export function materials(){
 const seeds=grain(),trails=roadTexture();
 const time={value:0};
 function build(isGround){
  const m=new T.MeshLambertMaterial({vertexColors:!isGround,side:isGround?T.FrontSide:T.DoubleSide});
  m.customProgramCacheKey=()=>isGround?'valley':'parts';
  m.onBeforeCompile=shader=>{
   shader.uniforms.grainMap={value:seeds};shader.uniforms.trails={value:trails};shader.uniforms.clock=time;
   shader.vertexShader='varying vec3 vField;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',`
    #include <worldpos_vertex>
    vec4 fieldPos = vec4(transformed,1.);
    #ifdef USE_INSTANCING
     fieldPos=instanceMatrix*fieldPos;
    #endif
    vField=(modelMatrix*fieldPos).xyz;
   `);
   shader.fragmentShader='uniform sampler2D grainMap;uniform sampler2D trails;uniform float clock;varying vec3 vField;\n'+shader.fragmentShader.replace('#include <color_fragment>',
    '#include <color_fragment>\n'+(isGround?groundCode:`
    vec3 dust=texture2D(grainMap,(vField.xz+vec2(.52,.83)*vField.y)/9.).rgb-.5;
    diffuseColor.rgb*=(.78+.22*smoothstep(0.,.65,vField.y))*(1.+dust.r*.116+dust.g*.045);
   `));
   if(!isGround)shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    float rim=pow(1.-max(dot(normal,vec3(0.,0.,1.)),0.),3.);
    float gloss=pow(max(dot(normal,normalize(vec3(-.30,.41,.845))),0.),26.);
    outgoingLight+=vec3(.95,.85,.65)*(.095*gloss+.055*rim)*(.38+diffuseColor.g);
    #include <opaque_fragment>`);
  };
  return m;
 }
 return {solid:build(false),ground:build(true),time};
}
