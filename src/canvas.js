import {vehicleShadows} from './fleet.js';
import {actors,driver,eachActor,simulatedWild,digInView} from './driver.js';
import {diggerModels} from './digger.js';
import {crewModels,crewShadow} from './crew-art.js';
import {soilPatch} from './soil-render.js';
import {floodedPatch} from './water-render.js';
import {ridgeWaterModels} from './ridge-water.js';
import {groundDetail} from './sand-track.js';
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
import {ChunkCache,TILE,TAU} from './valley.js';
import {channel as river,bank as width} from './region.js';
import {landmarkModels,shadows} from './landmarks.js';
import {extras,scenery} from './scenery.js';
import {regionChunk} from './wilds.js';
import {painter,townAhead} from './terrain.js';
import {canopyAhead,treesIn,grown} from './canopy.js';
import {reliefCanvas} from './relief.js';
import {createHillshade} from './hillshade.js';
import {createDugMap} from './dug-map.js';
import {annotations,pinAt} from './atlas.js';
import {RISE,RUN,pitchAt} from './camera.js';
import {bladeModel} from './dozer-model.js';
import {raster} from './bake.js';
import {sheet} from './landscape.js';
const models={driver,...diggerModels,...crewModels,...ridgeWaterModels,...extras,orchard,paddock,market,fallow,...homes,...farm,...works,...grove};
const sizes={green:[5.1,4.7],residence:[4.5,3.85],storefront:[4.8,4.3],orchard:[7.71,4.6],paddock:[6.6,5.5],market:[5.7,4.5],tank:[2.9,2.3],mill:[3.6,2.8],cottage:[3.5,3.2],barn:[5.6,4.4],shop:[4,3.8],garden:[5.5,4.1],windmill:[3,3],tree:[2.6,2.35],pine:[2,2],fir:[2,2],rock:[1,.8],bush:[1.15,1.1],tractor:[2,2.3],logs:[1.89,1.28],cargo:[1.6,1.27],mine:[10,8],highrise:[6.7,7],townhouse:[4.6,4.6],peak:[9,7],mesa:[7,6],granite:[2.2,1.8],sandstone:[2.1,1.8],ore:[2.7,2],palm:[2,2],car:[1.5,2.6],sign:[.7,.64],well:[1.72,1.6]};
export function canvasWorld(canvas){
 const display=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
 // Three pictures of the map. `front` is in sight. A sharp one is painted on
 // `back` a little in every frame, and then they change places. `draft` is
 // smaller, for a view that changes too fast for that.
 const easel=()=>{const c=sheet(1,1),g=c.getContext('2d',{alpha:false,willReadFrequently:true});return {c,g,ground:painter(g),free:true}};
 let front=easel(),back=easel();const draft=easel();
 // Painting is put off until somebody looks, so look after every step.
 const flush=g=>g.getImageData(0,0,1,1);
 // How long a sharp picture takes here, in ms. Quick devices get one at once.
 let cost=60,job=null,stale=false;const QUICK=18,SLICE=9;
 const chunks=new ChunkCache(1600,regionChunk),cache=new Map(),modelCache=new Map();
 let hits=[],moving=false,wasMoving=false,foreground=[],hadActors=false;
 let moved=true,dims,base,dpr,count=0,repaint=true,bare=true,dynamic=[];
 const {max,min,abs,sqrt}=Math;
 // With `hold`, the picture there is only stretches: a closer view takes over
 // in a moment.
 function view(cam,w,h,travel=false,hold=false){
   wasMoving=moving;moving=travel;
   dpr=Math.min(2,devicePixelRatio,Math.sqrt(2200000/(w*h)));
   if(!dims||dims.w!==w||dims.h!==h){
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    for(const b of [front,back]){b.c.width=Math.round(canvas.width*1.18);b.c.height=Math.round(canvas.height*1.18)}
    base=job=null;
   }
   dims={cam,w,h};moved=true;
   const factor=base?cam.zoom/base.cam.zoom:0;
   if(base&&hold){repaint=false;job=null;return}
   // Use the existing margins for short drags and a small change of scale.
   const spent=b=>{
    const k=cam.zoom/b.cam.zoom,rise=pitchAt(cam.zoom);
    return max(k<.86||k>1.19?1:0,
     (abs(b.cam.x-cam.x)*cam.zoom+.5*w)/(b.w*k*.5),(abs(b.cam.z-cam.z)*cam.zoom*rise+.5*h)/(b.h*k*.5*rise/pitchAt(b.cam.zoom)));
   };
   const used=base?spent(base):2;bare=used>1||(cam.zoom<groundDetail)!==(base.cam.zoom<groundDetail);
   // Most of the margin is used up, so start on the next picture already.
   // Never rest on a draft, nor on a picture of how things were.
   repaint=bare||wasMoving!==moving||!moving&&(used>.95||!job&&(stale||base.easel===draft));
   if(job&&(moving||spent(job)>1))job=null;
   if(job&&!moving&&!bare&&wasMoving===moving)repaint=false;
 }
 // A curved street has many more distinct viewing angles than a grid.
 // Limit the cache by pixel area as well as item count on software devices.
 let cachePixels=0;
 const urbanTypes=new Set(['highrise','townhouse','residence','green','storefront','car','lamp','litter','bench']);
 // A tumbling car needs only its most recent projection. Keep the board cache intact.
 const tilted=new WeakMap(),dozer=bladeModel();
 // Pictures are made a little in every frame. Until the right one is there,
 // the same thing in another level of detail stands in, or it comes a moment
 // later. `missing` is what this view waits for, `soon` what the next one may
 // need, so that it is there when somebody zooms or moves.
 const hills=createHillshade(sheet),dug=createDugMap(sheet);let dugSeen=0,dugAt=0;
 const missing=new Map(),soon=[],clock=()=>performance.now();
 let plan=null,outlook=null,started=false,canopies=[],slopes=[],town=null,woods=null;
 const spriteId=(type,v,a,small)=>type+':'+v+':'+(small===2?2:small?1:0)+':'+a+':0';
 function picture(type,v,a,small){
   const id=spriteId(type,v,a,small);
   if(cache.has(id))return get(type,v,a,small);
   missing.set(id,[type,v,a,small]);
   const other=[2,true,false].find(s=>cache.has(spriteId(type,v,a,s)));
   return other===undefined?null:get(type,v,a,other);
 }
 // Before a view is drawn, make what it has most of and has nothing to show
 // for, within a limit. A wood is never bare for want of a few trees.
 function stock(list,ms){
   const until=clock()+ms,wants=new Map();
   for(const [p,,yaw,small] of list){
     const q=[p.type,p.visual??p.variant,yaw,small],id=spriteId(...q),w=wants.get(id);
     if(w)w.n++;else wants.set(id,{q,n:1});
   }
   const bare=[...wants].filter(([id,{q}])=>!cache.has(id)&&![2,true,false].some(s=>cache.has(spriteId(q[0],q[1],q[2],s))));
   for(const [,{q}] of bare.sort((a,b)=>b[1].n-a[1].n)){if(clock()>until)break;get(...q)}
 }
 const turned=(type,yaw)=>{const bins=type==='driver'?24:96;return ((Math.round(yaw*bins/TAU)%bins+bins)%bins)*TAU/bins};
 // Which picture of somebody or something that moves.
 const likeness=(pose,type,v,footprint,s)=>{
  const rotating=footprint||pose.pitch||pose.roll||pose.blade!==undefined;
  return [type,v,rotating?pose.yaw:turned(type,pose.yaw),s<8||moving,'',0,rotating?pose:undefined];
 };
 // List what the same place needs at another scale.
 function look({cam,w,h},zoom){
   // Never push out what is on the screen now.
   if(cachePixels>14000000)return;
   const v=reach({...cam,zoom},w,h),wants=new Map();
   slopes.push(v);town=v;
   // Out to where the real trees begin.
   const wide=reach({...cam,zoom:zoom*.45},w,h);if(v.real>0)woods=squares(wide.real>0?wide:v);
   if(v.far&&v.symbols)canopies.push([v.x0,v.x1,v.z0,v.z1,zoom]);
   if(zoom>=.13)collect(v,false,(p,wild,yaw,small)=>{const q=[p.type,p.visual??p.variant,yaw,small];wants.set(spriteId(...q),q)});
   // People and vehicles first, as they are turned now.
   if(zoom>=.85)eachActor((pose,type,variant,footprint)=>{
    if(pose.x<v.x0||pose.x>v.x1||pose.z<v.z0||pose.z>v.z1)return;
    soon.push(likeness(pose,type,variant,footprint,zoom));
   });   for(const [id,q] of wants)if(!cache.has(id)&&soon.length<260)soon.push(q);

 }
 // Spend a few milliseconds on it.
 function tend(ms,resting=false){
   const until=clock()+ms;
   while(missing.size&&clock()<until){const [[id,q]]=missing;missing.delete(id);get(...q);if(!missing.size)repaint=true}
   if(hills.busy&&hills.tend(until))repaint=true;
   if(missing.size||hills.busy||repaint&&!resting)return;
   // Wait until the view has been still for a moment.
   if(plan&&clock()>plan.after){
     if(!plan.begun){plan.begun=true;soon.length=0;canopies=[];slopes=[]}
     look(plan,plan.zooms.shift());if(!plan.zooms.length)plan=null;
     return;
   }
   while(slopes.length&&hills.ahead(slopes[0],until))slopes.shift();
   while(woods&&clock()<until){const {done,value}=woods.next();if(done)woods=null;else if(!chunks.items.has(value.join()))chunks.get(...value)}
   while(soon.length&&clock()<until)get(...soon.shift());
   if(!soon.length&&town&&!townAhead(town,until))town=null;
   while(!soon.length&&canopies.length&&clock()<until)if(!canopyAhead(...canopies[0]))canopies.shift();
 }
 // While the 3D view is up, get ready for zooming out of it. `edge` is the
 // scale where this view takes over.
 function ahead(cam,w,h,edge){
   if(!started){started=true;reliefCanvas();return}
   if(!outlook||Math.hypot(cam.x-outlook.x,cam.z-outlook.z)*edge>.12*Math.min(w,h)){
     outlook={x:cam.x,z:cam.z};plan={cam,w:w*1.18,h:h*1.18,zooms:[edge,edge*.72],after:clock()+150};
   }
   job=null;tend(4,true);
 }
 function get(type,v,a,small,axis='',frame=0,pose){
   const lod=small===2?2:small?1:0,key=type+':'+v+':'+lod;
   const idx=key+':'+a+':'+frame+(pose?':'+pose.pitch+':'+pose.roll+':'+pose.pivot+':'+pose.twist+':'+pose.blade:'');
   if(pose&&tilted.get(pose)?.idx===idx)return tilted.get(pose).sprite;
   if(cache.has(idx)){
     const hit=cache.get(idx);cache.delete(idx);cache.set(idx,hit);return hit;
   }
   const bladed=pose?.blade!==undefined;
   if(!bladed&&!modelCache.has(key)){
     const k=createKit();const vent=models[type](k,lod,v);
     modelCache.set(key,{geo:k.finish(),vent});
   }
   const {geo,vent}=bladed?{geo:dozer(lod,v,pose.blade)}:modelCache.get(key);
   const building=Object.hasOwn(landmarkModels,type);
   const big=['peak','mesa','mine','highrise'].includes(type);
   const ppm=small===2?4:small?12:axis?38:building?21:urbanTypes.has(type)?(big?19:25):big?30:42;
   const {pixels,width,height,x,y}=raster(geo,a,ppm,axis,-frame*TAU/48,pose);
   const c=sheet(width,height);
   c.getContext('2d').putImageData(new ImageData(pixels,width,height),0,0);
   const b={c,x:x/ppm,y:y/ppm,w:width/ppm,h:height/ppm,vent};
   if(pose){tilted.set(pose,{idx,sprite:b});return b}
   cachePixels+=width*height;
   while(cache.size&&(cache.size>570||cachePixels>21000000)){
     const oldest=cache.keys().next().value,entry=cache.get(oldest);
     cachePixels-=entry.c.width*entry.c.height;
     cache.delete(oldest);
   }
   cache.set(idx,b);return b;
 }
 const shadow=sheet(96,96),ctx=shadow.getContext('2d');
 const gradient=ctx.createRadialGradient(48,48,0,48,48,48);
 gradient.addColorStop(0,'#252512d0');gradient.addColorStop(.58,'#2b27176d');gradient.addColorStop(1,'#23322100');
 ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96);
 // The ground a view covers, with the margin it is painted with.
 function reach(cam,w,h){
  const {zoom:s}=cam,rise=pitchAt(s);
  return {s,x0:cam.x-w/(2*s),x1:cam.x+w/(2*s),z0:cam.z-h/(2*s*rise),z1:cam.z+h/(2*s*rise),far:w/s>510||h/s>394,...treesIn(min(510*s/w,394*s/h))};
 }
 function* squares({x0,x1,z0,z1}){
  for(let i=Math.floor((x0-12)/TILE);i<=Math.floor((x1+12)/TILE);i++)for(let j=Math.floor((z0-4)/TILE);j<=Math.floor((z1+27)/TILE);j++)yield [i,j];
 }
 // Everything that stands in a view, with how it will be drawn.
 function collect({s,x0,x1,z0,z1,real},moving,use,until=Infinity){
  const local=real>0,close=s>=11;
  function push(p,wild=false){
    const {x,z,type}=p;
    if(p.unlisted&&s<groundDetail)return;
    const edge=p.cull??(p.site?26:0);
    if(x<x0-14-edge||x>x1+14+edge||z<z0-11-edge||z>z1+49+edge)return;
    if((s<.85||moving)&&!wild&&!p.site&&!['green','storefront','residence','townhouse','highrise','barn','market','cottage','mine','tank','mill','windmill','bridge'].includes(type))return;
    if(wild&&s<7&&['flowers','grass','pebble','reed'].includes(type))return;
    if(wild&&s<3.4&&(type==='bush'||type==='rock'))return;
    if(wild&&s<5&&x<x0-3)return;
    const part=wild?grown(x,z,real):1;if(!part||wild&&simulatedWild(p))return;
    const yaw=wild?(type==='ore'||type==='peak'||type==='mesa'?0:.36+1.62*(Math.floor(p.yaw*2)%2)):p.yaw;
    const simple=s<2.6||moving||p.vehicle&&s<5||(urbanTypes.has(type)&&s<4.3);
    use(p,wild,yaw,simple?2:!close,part);
  }
  for(const p of scenery)if(!actors.dig?.hidden?.has(p)&&(!p.vehicle||!actors.moved.has(p)))push(p);
  for(const p of actors.standing)push(p);
  for(const p of actors.stacks)push(p);
  // In a hurry, woods nobody has been near yet come a moment later.
  if(local)for(const [i,j] of squares({x0,x1,z0,z1}))if(until===Infinity||chunks.items.has(i+','+j)||clock()<until)
   for(const p of chunks.get(i,j))push(p,true);
 }
 // Paint the map for a view. Everything is as it should be in a sharp one. A
 // `quick` one makes do with what there is, and the rest comes later.
 function* compose(easel,cam,dpr,moving,quick){
  const {c:board,g,ground}=easel,w=board.width/dpr,h=board.height/dpr;
  const v=reach(cam,w,h),{s,x0,x1,z0,z1,far,symbols}=v,rise=pitchAt(s),dynamic=[];
  const items=[],close=s>=11,wants=[],scene={easel,cam,w,h,dpr,dynamic,items};
  missing.clear();
  if(!quick){
   // Everything it takes comes first, so that it is painted only once.
   while(!hills.ahead(v,clock()+3))yield;
   if(v.real>0)for(const [i,j] of squares(v))if(!chunks.items.has(i+','+j)){chunks.get(i,j);yield}
   if(s>=.13){
    const all=new Map();
    collect(v,moving,(p,wild,yaw,small)=>{const q=[p.type,p.visual??p.variant,yaw,small],id=spriteId(...q);if(!cache.has(id))all.set(id,q)});
    yield;for(const q of all.values()){get(...q);yield}
   }
  }
  // An unfinished picture leaves its settings behind.
  if(!easel.free)board.width=board.width;
  easel.free=false;
  g.setTransform(s*dpr,0,0,s*dpr*rise,-x0*s*dpr,-z0*s*dpr*rise);
  if(quick)for(const _ of ground.steps({x0,x1,z0,z1},s,far&&symbols,3));
  else for(const _ of ground.steps({x0,x1,z0,z1},s,far&&symbols)){flush(g);yield}
  hills.draw(g,v,quick?2:5);scene.dugSeen=dug.version;dug.draw(g,v);
  if(!quick){flush(g);yield}
  if(s<.13){easel.free=true;return scene}
  collect(v,moving,(...want)=>wants.push(want),quick?clock()+3:Infinity);
  if(quick)stock(wants,6);
  for(let n=0;n<wants.length;n++){
    if(!quick&&n%120===119){flush(g);yield}
    const [p,wild,yaw,small,part]=wants[n];
    const {x,z,type}=p,size=(type==='pebble'?.29*p.scale:p.scale)*part;
    const sprite=(quick?picture:get)(type,p.visual??p.variant,yaw,small);
    if(!sprite)continue;
    const shadowSize=sizes[type]??shadows[type]??crewShadow[type];
    if(p.vehicle&&s>1.25){
      const [u,d]=vehicleShadows[type];
      g.save();g.translate(x,z);g.rotate(-yaw);
      g.drawImage(shadow,-u,-d,u*2,d*2);
      if(s>5)g.drawImage(shadow,-u,-d,u*2,d*2);
      g.restore();
    }else if(shadowSize&&s>1.25&&!(quick&&(wild||moving&&s<5))){
      const [u,d]=shadowSize, r=u*size,b=d*size;
      g.drawImage(shadow,x-r*.68,z-b*1.4,r*2.26,b*2.31);
      if(s>7){g.globalAlpha=.56;g.drawImage(shadow,x-r,z-b,r*2,b*2);g.globalAlpha=1;}
    }
    // The lantern is built on the angled deck. Composite it after that
    // deck even when the last pier segment's center is closer to the camera.
    // Draw the worked soil below both halves of a tractor rig. Draw loads
    // after their carrier even when both have the same anchor.
    const depth=p.order??(p.pad&&type!=='forkLoad'?z-p.cull:p.machine?z+.01:type==='light'?z+7:type==='bridge'?z-1:z);
    // Low vegetation and loose stones are ground detail. Redrawing them
    // over a moving vehicle would put grass on the roof of the cab.
    items.push({x,y:z*RISE-(p.y||0)*RUN,depth,sprite,size,low:wild&&['grass','flowers','pebble','bush'].includes(type)});
    const offset=([a,b,c])=>[x+(a*Math.cos(yaw)+c*Math.sin(yaw))*size,b*size,z+(c*Math.cos(yaw)-a*Math.sin(yaw))*size];
    if(s>2.5&&(type==='mill'||type==='windmill')){
      const mill=type==='mill';
      const [X,Y,Z]=offset(mill?[-3.22,1.22,0]:[0,6.55,2.68]);
      dynamic.push({x:X,y:Z*RISE-Y*RUN,mill,yaw,size,small:!close});
    }
    if(s>6&&sprite.vent)dynamic.push({vent:offset(sprite.vent)});
  }
  items.sort((a,b)=>a.depth-b.depth);
  g.setTransform(s*dpr,0,0,s*dpr,-x0*s*dpr,-z0*s*dpr*RISE);
  for(const [n,{x,y,sprite:b,size:r}] of items.entries()){
   if(!quick&&n%120===119){flush(g);yield}
   g.drawImage(b.c,x-b.x*r,y-b.y*r,b.w*r,b.h*r);
  }
  if(s>4&&x0<10&&x1>-36)for(let i=0;i<110;i++){
    const z=z0+(z1-z0)*(i*.61803%1),x=river(z)+Math.sin(i*25.7)*width(z)*.71;
    if(x>x0&&x<x1&&Math.abs(z-10)>2&&Math.abs(z-1)>3)dynamic.push({light:i+1,x,y:z*RISE});
  }
  easel.free=true;return scene;
 }
 function show(scene){
  base=scene;({dynamic,items:foreground}=scene);count=foreground.length;dugSeen=scene.dugSeen;dugAt=clock();moved=true;
  if(scene.easel===back)[front,back]=[back,front];
 }
 const drain=work=>{for(;;){const {done,value}=work.next();if(done)return value}};
 // A picture for right now, no sharper than there is time for.
 function sketch(){
  const k=dpr*min(1,max(.5,sqrt(QUICK*.7/cost))),{c}=draft,w=Math.round(canvas.width*1.18*k/dpr),h=Math.round(canvas.height*1.18*k/dpr);
  if(c.width!==w||c.height!==h){c.width=w;c.height=h;draft.free=true}
  show(drain(compose(draft,dims.cam,k,moving,true)));
 }
 // Begin the sharp picture, and finish it at once where that is quick.
 function begin(){
  const {cam}=dims;stale=false;
  job={cam,w:back.c.width/dpr,h:back.c.height/dpr,spent:0,work:compose(back,cam,dpr,false,false)};
 }
 function proceed(ms){
  const from=clock(),until=from+ms;let step;
  do step=job.work.next();while(!step.done&&clock()<until);
  job.spent+=clock()-from;if(!step.done)return;
  cost=cost*.5+min(400,job.spent)*.5;job=null;show(step.value);
  const {zoom}=base.cam;plan={cam:base.cam,w:base.w,h:base.h,zooms:[zoom*.72,zoom*1.3],after:clock()+150};
  if(stale)repaint=true;
 }
 const updateSoil=soilPatch();
 const flood=floodedPatch();
 let bed,dry,wet=-1,wetAt=0;
 function drawSoil(g,site){
   let geo=updateSoil(site.soil);const ppm=21,{water}=site;
   dry=geo??dry;
   // Drawn in software, so moving water is refreshed a few times a second.
   if(water&&(geo||wet!==water.version&&performance.now()-wetAt>250)){geo=flood(water,dry);wet=water.version;wetAt=performance.now()}
   else if(!water&&wet!==-1){geo=dry;wet=-1}
   if(geo){
     const {pixels,width,height,x,y}=raster(geo,0,ppm);
     const c=bed?.c??sheet(width,height);
     if(c.width!==width||c.height!==height){c.width=width;c.height=height}
     c.getContext('2d').putImageData(new ImageData(pixels,width,height),0,0);
     bed={c,x,y};
   }
   const {c,x,y}=bed;
   g.drawImage(c,site.x-x/ppm,site.z*RISE-y/ppm,c.width/ppm,c.height/ppm);
 }
 // Composite moving actors over the cached board. Repaint only the
 // foreground pixels overlapping an actor, e.g. a roof along its route.
 function drawActors(g,s){
  const {cam,w,h}=dims,visible=[];
  eachActor((pose,type,variant,footprint)=>{
   const pad=footprint?12:6;
   if(Math.abs(pose.x-cam.x)>w/(2*s)+pad||Math.abs(pose.z-cam.z)>h/(2*s*RISE)+pad+1+(pose.lift||0)*RUN/RISE)return;
   const depth=pose.depth??(type==='tornSoil'?-Infinity:footprint?pose.z+Math.cos(pose.yaw)*footprint[2]*pose.scale:pose.z);
   visible.push({pose,type,variant,footprint,depth});
  });
  visible.sort((a,b)=>a.depth-b.depth);
  for(const {pose,type,variant,footprint,depth} of visible){
   const {x,z,yaw,lift=0,scale:k=1,grounded=false,bed=false}=pose,y=z*RISE-lift*RUN;
   const [u,d,reach=0]=footprint??vehicleShadows[type]??crewShadow[type]??(bed?[.4,.36]:[.61,.57]);
   // Bucket heading before rasterizing so long curves reuse the same art.
   const likely=likeness(pose,type,variant,footprint,s),sprite=get(...likely);
   const [,,a]=likely;
   const resting=grounded||bed,size=resting?1:1/(1+.09*lift);
   g.save();g.translate(x,resting?y:z*RISE);g.scale(k*size,RISE*k*size);g.rotate(-a);g.globalAlpha=size*size;
   if(reach)g.translate(0,reach);
   g.drawImage(shadow,-u,-d,u*2,d*2);
   g.drawImage(shadow,-u,-d,u*2,d*2);
   g.restore();
   g.drawImage(sprite.c,x-sprite.x*k,y-sprite.y*k,sprite.w*k,sprite.h*k);
   const r=k*Math.max(u,d,sprite.w,sprite.h);
   g.save();g.beginPath();g.rect(x-r,y-r,r*2,r*2);g.clip();
   for(const p of foreground){
    if(p.low||p.depth<=depth)continue;
    const {sprite:b,size:k}=p,left=p.x-b.x*k,top=p.y-b.y*k;
    if(left>x+r||top>y+r||left+b.w*k<x-r||top+b.h*k<y-r)continue;
    g.drawImage(b.c,left,top,b.w*k,b.h*k);
   }
   g.restore();
  }
 }
 function paint(t){
  const active=actors.person!==null||actors.moved.size>0||digInView(dims)||actors.crew.length+actors.outing.length>0;
  if(!repaint&&!job&&dims.cam.zoom>.5&&clock()-dugAt>2000&&dug.version!==dugSeen)repaint=true;
  if(!repaint&&!job)tend(missing.size?10:3);
  if(repaint){
   repaint=false;
   // The very first picture is complete. There is nothing to show before it.
   const first=!started;started=true;
   if(moving)sketch();
   else{if(bare&&!first&&cost>QUICK)sketch();begin();if(first||cost<=QUICK)proceed(Infinity)}
   bare=false;
  }else if(job)proceed(SLICE);
  if(!moved&&!dynamic.length&&!active&&!hadActors)return;
  hadActors=active;
  moved=false;
  const {cam,w,h}=dims,s=cam.zoom;
  const g=display;
  g.resetTransform();
  const factor=s/base.cam.zoom;
  const rise=pitchAt(s),dx=(base.cam.x-cam.x)*s*dpr,dy=(base.cam.z-cam.z)*s*rise*dpr;
  const {c:board}=base.easel,bw=base.w*dpr*factor,bh=base.h*dpr*factor*rise/pitchAt(base.cam.zoom);
  g.drawImage(board,dx+(canvas.width-bw)/2,dy+(canvas.height-bh)/2,bw,bh);
  if(active&&s>=.85){
   g.setTransform(s*dpr,0,0,s*dpr,(w/2-s*cam.x)*dpr,(h/2-s*cam.z*RISE)*dpr);
   if(digInView(dims))drawSoil(g,actors.dig);
   drawActors(g,s);
  }
  g.setTransform(dpr,0,0,dpr,0,0);
  hits=annotations(g,cam,w,h);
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
 return {view,paint,ahead,get busy(){return !!job||!!plan||missing.size>0||hills.busy||soon.length>0||canopies.length>0||slopes.length>0||!!town||!!woods},invalidate:()=>{if(job)stale=true;else repaint=stale=true},hit:(x,y)=>pinAt(hits,x,y),soft:true,stats:()=>({calls:count,triangles:0,chunks:chunks.items.size})};
}
