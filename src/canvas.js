import {orchard} from './orchard.mjs';
import {paddock} from './paddock.mjs';
import {market} from './rural-store.mjs';
import {fallow} from './rural-field.mjs';
// Same orthographic projection, terrain and 3D meshes for devices with no GPU.
// Cache rasterized models in local space. Movement only recomposites visible
// instances, with independent 3D rotation of the sails, wheel and smoke.
import {createKit} from './kit.js';
import * as homes from './homes.js';
import * as farm from './farm.js';
import * as works from './waterworks.js';
import * as grove from './grove.js';
import {ChunkCache,TILE,places,TAU,river,width} from './valley.js';
import {RISE,RUN} from './camera.js';
import {raster} from './bake.js';
import {sheet,groundPainter} from './landscape.js';
const models={orchard,paddock,market,fallow,...homes,...farm,...works,...grove};
const sizes={orchard:[7.71,4.6],paddock:[6.6,5.5],market:[5.7,4.5],tank:[2.9,2.3],mill:[3.6,2.8],cottage:[3.5,3.2],barn:[5.6,4.4],shop:[4,3.8],garden:[5.5,4.1],windmill:[3,3],tree:[2.6,2.35],pine:[2,2],fir:[2,2],rock:[1,.8],bush:[1.15,1.1],tractor:[2,2.3],logs:[1.89,1.28],cargo:[1.6,1.27],tower:[2,2],sign:[.7,.64],well:[1.72,1.6]};
export function canvasWorld(canvas){
 const display=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
 const board=sheet(1,1),g=board.getContext('2d',{alpha:false,willReadFrequently:true}),ground=groundPainter(g);
 const chunks=new ChunkCache(),cache=new Map(),modelCache=new Map();
 let moved=true,dims,base,dpr,count=0,repaint=true,dynamic=[];
 function view(cam,w,h){
   dpr=Math.min(2,devicePixelRatio,Math.sqrt(2200000/(w*h)));
   if(!dims||dims.w!==w||dims.h!==h){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    board.width=Math.round(canvas.width*1.28);board.height=Math.round(canvas.height*1.28);
    base=null;
   }
   dims={cam,w,h};moved=true;
   const factor=base?cam.zoom/base.cam.zoom:0;
   // Use the existing margins for short drags and a small change of scale.
   repaint=!base||factor<.845||factor>1.19||
     Math.abs(base.cam.x-cam.x)*cam.zoom+.5*w>base.w*factor*.5||
     Math.abs(base.cam.z-cam.z)*cam.zoom*RISE+.5*h>base.h*factor*.5;
 }
 function get(type,v,a,small,axis='',frame=0){
   const lod=small?1:0,key=type+':'+v+':'+lod,idx=key+':'+a+':'+frame;
   if(cache.has(idx))return cache.get(idx);
   if(!modelCache.has(key)){
     const k=createKit();const vent=models[type](k,lod,v);
     modelCache.set(key,{geo:k.finish(),vent});
   }
   const {geo,vent}=modelCache.get(key);
   const ppm=small?14:axis?38:46;
   const {pixels,width,height,x,y}=raster(geo,a,ppm,axis,-frame*TAU/48);
   const c=sheet(width,height);
   c.getContext('2d').putImageData(new ImageData(pixels,width,height),0,0);
   const b={c,x:x/ppm,y:y/ppm,w:width/ppm,h:height/ppm,vent};
   cache.set(idx,b);return b;
 }
 const shadow=sheet(96,96),ctx=shadow.getContext('2d');
 const gradient=ctx.createRadialGradient(48,48,0,48,48,48);
 gradient.addColorStop(0,'#252512d0');gradient.addColorStop(.58,'#2b27176d');gradient.addColorStop(1,'#23322100');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
 function renderBase(){
  base={cam:dims.cam,w:board.width/dpr,h:board.height/dpr};
  const {cam,w,h}=base,{zoom:s}=cam;
  const x0=cam.x-w/(2*s),x1=cam.x+w/(2*s),z0=cam.z-h/(2*s*RISE),z1=cam.z+h/(2*s*RISE);
  const items=[],close=s>=11;
  g.setTransform(s*dpr,0,0,s*dpr*RISE,-x0*s*dpr,-z0*s*dpr*RISE);
  ground(cam,x0,x1,z0,z1,0);dynamic=[];
  function push(p,wild=false){
    const {x,z,type,variant:v}=p;
    if(x<x0-9||x>x1+9||z<z0-7||z>z1+18)return;
    if(wild&&s<7&&['flowers','grass','pebble','reed'].includes(type))return;
    if(wild&&s<3.4&&(type==='bush'||type==='rock'))return;
    if(wild&&s<5&&x<x0-3)return;
    const size=type==='pebble'?.29*p.scale:p.scale;
    const yaw=wild?(.36+1.62*(Math.floor(p.yaw*2)%2)):p.yaw;
    const sprite=get(type,v,yaw,!close);
    const shadowSize=sizes[type];
    if(shadowSize){
      const [u,d]=shadowSize, r=u*size,b=d*size;
      g.drawImage(shadow,x-r*.68,z-b*1.4,r*2.26,b*2.31);
      if(s>7){g.globalAlpha=.56;g.drawImage(shadow,x-r,z-b,r*2,b*2);g.globalAlpha=1;}
    }
    items.push({x,y:z*RISE,depth:type==='bridge'?z-1:z, sprite,size});
    const offset=([a,b,c])=>[x+(a*Math.cos(yaw)+c*Math.sin(yaw))*size,b*size,z+(c*Math.cos(yaw)-a*Math.sin(yaw))*size];
    if(type==='mill'||type==='windmill'){
      const mill=type==='mill';
      const [X,Y,Z]=offset(mill?[-3.22,1.22,0]:[0,6.55,2.68]);
      dynamic.push({x:X,y:Z*RISE-Y*RUN,mill,yaw,size,small:!close});
    }
    if(s>6&&sprite.vent)dynamic.push({vent:offset(sprite.vent)});
  }
  for(const p of places)push(p);
  for(let i=Math.floor((x0-4)/TILE);i<=Math.floor((x1+4)/TILE);i++)
   for(let j=Math.floor((z0-4)/TILE);j<=Math.floor((z1+12)/TILE);j++)
    for(const p of chunks.get(i,j))push(p,true);
  items.sort((a,b)=>a.depth-b.depth);
  count=items.length;
  g.setTransform(s*dpr,0,0,s*dpr,-x0*s*dpr,-z0*s*dpr*RISE);
  for(const {x,y,sprite:b,size:r} of items) g.drawImage(b.c,x-b.x*r,y-b.y*r,b.w*r,b.h*r);
  if(s>4&&x0<10&&x1>-36)for(let i=0;i<110;i++){
    const z=z0+(z1-z0)*(i*.61803%1),x=river(z)+Math.sin(i*25.7)*width(z)*.71;
    if(x>x0&&x<x1&&Math.abs(z-10)>2&&Math.abs(z-1)>3)dynamic.push({light:i+1,x,y:z*RISE});
  }
 }
 function paint(t){
  if(repaint){renderBase();repaint=false}
  else if(!dynamic.length&&!moved)return;
  moved=false;
  const {cam,w,h}=dims,s=cam.zoom;
  const g=display;
  g.resetTransform();
  const factor=s/base.cam.zoom;
  const dx=(base.cam.x-cam.x)*s*dpr,dy=(base.cam.z-cam.z)*s*RISE*dpr;
  const bw=board.width*factor,bh=board.height*factor;
  g.drawImage(board,dx+(canvas.width-bw)/2,dy+(canvas.height-bh)/2,bw,bh);
  g.setTransform(s*dpr,0,0,s*dpr,(w/2-s*cam.x)*dpr,(h/2-s*cam.z*RISE)*dpr);
  for(const {x,y,vent,mill,yaw,size:r,small,light} of dynamic){
    if(vent){
      for(let i=0;i<6;i++){
        const u=((t*.32+i/6+Math.abs(vent[0]))%1);
        g.fillStyle='rgba(255,248,220,'+(.62*(1-u))+')';g.beginPath();
        g.arc(vent[0]+1.4*u*u,vent[2]*RISE-vent[1]*RUN-2.4*u,.16+.42*u,0,TAU);g.fill();
      }
    }else if(light){
      const a=Math.sin(t*2.3+light*14);if(a<=0)continue;
      g.fillStyle='rgba(221,255,247,'+.68*a+')';g.beginPath();
      g.ellipse(x,y+.33*Math.sin(t+light),.23*a,.034,.02,0,TAU);g.fill();
    }else{
      const f=Math.floor(t*(mill?.54:.31)*48/TAU)%(mill?8:12);
      const b=get(mill?'wheel':'sails',0,yaw,small,mill?'x':'z',f);
      g.drawImage(b.c,x-b.x*r,y-b.y*r,b.w*r,b.h*r);
    }
  }
 }
 return {view,paint,soft:true,stats:()=>({calls:count,triangles:0,chunks:chunks.items.size})};
}
