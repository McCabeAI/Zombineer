import {extent,routeNodes} from './region.js';
import {landmarks,populateSites,temporarySites} from './landmarks.js';
import {CAMP,TOWN} from './valley.js';
import {groundDetail} from './sand-track.js';
import {land} from './land.js';

export const PITCH=.686, RISE=Math.sin(PITCH), RUN=Math.cos(PITCH);
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const smooth=t=>t*t*(3-2*t);
// Let the map lift towards plan view as the camera clears the terrain.
export const pitchAt=s=>RISE+.36*smooth(clamp(Math.log(.048/s)/3,0,1));
export function limits(width,height){
  const scale=Math.min(width, height*1.8);
  return {min:Math.min(width/135000,height/151000),max:Math.max(62,scale/10.5),home:Math.min(width/(width<height?30:43),height/23)*1.05};
}
export function focus(site,w,h){
 const {x,z,kind,id}=site;
 if(site.width){
  const margin=Math.max(16,site.width*.09);
  const zoom=Math.min(w/(site.width+margin),h/((site.depth+margin)*RISE+16));
  return {x,z:z-4,zoom};
 }
 if(id==='camp')return preset('camp',w,h);
 let span=({city:w<h?193:236,town:w<h?128:177,village:113,mine:46,forest:72,desert:96,water:id==='coast'?115:33600})[kind];
 return {x,z:z-({city:11,town:5,mine:6,village:3}[kind]||0),zoom:Math.min(w/span,h/(span*.64))};
}
export function preset(name,w,h){
 const {home}=limits(w,h);
 if(name==='valley'||name==='region'){
  // Short screens need both the northern estate and the southern sites
  // above the navigation bar. Keep the normal pitch and zoom limits.
  if(h<=540){
   const zoom=Math.min(w/135000,Math.max(h/151000,(h-90)/114600));
   return {x:4000,z:26/(zoom*pitchAt(zoom)),zoom};
  }
  const zoom=Math.min(w/135000,(h-213)/106000);
  return {x:4000,z:5200+42/(zoom*pitchAt(zoom)),zoom};
 }
 if(name==='camp')return {...CAMP,x:-1.1,z:0,zoom:home};
 const pin=temporarySites.find(p=>p.id===name);
 if(pin){
  const cam=focus(pin,w,h);
  // The actual buildings only appear at ground detail, even on narrow phones.
  if(name!=='lake-loop'&&name!=='mirror')cam.zoom=Math.max(groundDetail*1.05,Math.min(cam.zoom,(h-122)/((pin.depth+12)*RISE+20)));
  return cam;
 }
 return focus(routeNodes.find(n=>n.id===name)??landmarks.find(n=>n.id===name),w,h);
}
export function inside(cam,w,h){
 const {west,east,north,south}=extent,s=cam.zoom;
 const bound=(v,a,b,r)=>r*2>=b-a+2? (a+b)/2 : clamp(v,a+r,b-r);
 const x=bound(cam.x,west,east,w*.455/s),z=bound(cam.z,north,south,h*.42/(s*pitchAt(s)));
 return {...cam,x,z};
}
// The camera looks at a point on the ground. Close up the ground has real
// height, so what is uphill of that point shows higher on the screen. The
// map, and phones without 3D graphics, draw the land flat.
export const relief={flat:false,height:land};
export const hilly=(zoom,w,h)=>!relief.flat&&w/zoom<315&&h/zoom<245;
export function worldAt(camera,sx,sy,w,h){
 const {zoom}=camera,x=camera.x+(sx-w/2)/zoom,flat={x,z:camera.z+(sy-h/2)/(zoom*pitchAt(zoom))};
 if(!hilly(zoom,w,h))return flat;
 return {x,z:upTo(x,flat.z,relief.height(camera.x,camera.z))};
}
// Follow the line of sight down to the first ground it meets. z is where it
// would cross a level plain at height y. Coming from above every hill, no step
// is longer than the ground could have risen to meet it, so a crest or a bank
// in front is never stepped over.
// `near` is how close, in metres of height, the answer has to be.
export function upTo(x,z,y,near=.04){
 const {height}=relief,k=RUN/RISE,over=q=>y+q-height(x,z+q*k),halvings=near>.1?3:14;
 let q=near>.1?120:200,high=q;
 for(let n=0;n<600&&q>-200;n++){
  const gap=over(q);
  if(gap<=0)break;
  high=q;q-=Math.max(near,gap/7);
 }
 for(let n=0;n<halvings;n++){const m=(q+high)/2;if(over(m)>0)high=m;else q=m}
 return z+(q+high)/2*k;
}
// Where the camera must look for ground point p to sit at a spot on screen.
// The camera rides on the ground it looks at, so search for the spot where the
// two agree, nearest to the level-ground answer first.
function lookFor(p,x,down,y){
 const miss=z=>z-p.z+down+(y-relief.height(x,z))*RUN/RISE;
 let z=p.z-down,f=miss(z);
 for(let k=0;k<6&&Math.abs(f)>.002;k++){z-=f*.8;f=miss(z)}
 if(Math.abs(f)<=.002)return z;
 // Too steep to settle that way: walk until it is passed, then halve.
 let a=p.z-down,b=a;const side=miss(a)>0?-1:1;
 for(let step=.25;step<1000;step*=1.5){b=a+side*step;if(miss(b)*side>=0)break;a=b}
 if(side<0)[a,b]=[b,a];
 for(let k=0;k<30;k++){const m=(a+b)/2;if(miss(m)>0)b=m;else a=m}
 return (a+b)/2;
}
// Screen position of a point `height` metres above the ground under it.
export function screenAt(p,{cam,w,h},height=0){
 const up=hilly(cam.zoom,w,h),lift=up?relief.height(p.x,p.z)-relief.height(cam.x,cam.z)+height:height;
 return [w/2+(p.x-cam.x)*cam.zoom,h/2+((p.z-cam.z)*(up?RISE:pitchAt(cam.zoom))-lift*RUN)*cam.zoom];
}
// Recalculate from the last gesture baseline when the number of fingers changes.
// Client coordinates are relative to the full-screen canvas.
export function moveCamera(start,from,to,w,h){
 const {min,max}=limits(w,h),zoom=clamp(start.zoom*to.span/from.span,min,max);
 const anchor=worldAt(start,from.x,from.y,w,h);
 const x=anchor.x-(to.x-w/2)/zoom,down=(to.y-h/2)/(zoom*pitchAt(zoom));
 return {zoom,x,z:hilly(zoom,w,h)?lookFor(anchor,x,down,relief.height(anchor.x,anchor.z)):anchor.z-down};
}
export function fingers(coords){
 const [a,b]=coords;
 if(!b)return {...a,span:1};
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.max(2,Math.hypot(a.x-b.x,a.y-b.y))};
}
// A map can live inside a scaled preview or a mobile browser with moving
// toolbars. Use the actual input surface to convert client to game pixels.
export function surfacePoint(surface,p,w,h){
 const rect=surface.getBoundingClientRect();
 return {x:(p.clientX-rect.left)*w/rect.width,y:(p.clientY-rect.top)*h/rect.height};
}

// On touch screens the driving surface receives native TouchEvents. A single
// gesture must never also advance the test through its companion pointer events.
export function bindSurface(surface,controls,driving=false){
 const native=driving&&'ontouchstart' in window;
 for(const [event,action] of [['pointerdown','down'],['pointermove','move'],['pointerup','end'],
                              ['pointercancel','end'],['lostpointercapture','end']]){
  surface.addEventListener(event,e=>{
   if(native&&e.pointerType==='touch')return;
   if(action==='down'){
    if(e.button!==0)return;
    if(!surface.hasPointerCapture(e.pointerId))surface.setPointerCapture(e.pointerId);
   }
   controls[action](e);
  });
 }
 if(native)for(const [event,action] of [['touchstart','down'],['touchmove','move'],['touchend','end'],['touchcancel','end']]){
  surface.addEventListener(event,e=>{
   if(e.cancelable)e.preventDefault();
   for(const touch of e.changedTouches){
    controls[action]({pointerId:'touch'+touch.identifier,pointerType:'touch',
     type:event==='touchend'?'pointerup':event,target:touch.target,
     clientX:touch.clientX,clientY:touch.clientY,timeStamp:e.timeStamp});
   }
  },{passive:false});
 }
 surface.addEventListener('wheel',controls.wheel,{passive:false});
}
export function controller(canvas,update,hit=()=>null,trial=null){
 let w=innerWidth,h=innerHeight;
 let place='camp',cam=preset(place,w,h),base,animation,lastTap,stroke,travel=0;
 const held=new Map(),keys=new Set();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const position=()=>fingers([...held.values()]);
 // Keep a driving tap anchored at first contact until it becomes a drag.
 // The ordinary camera still uses its original mouse and map thresholds.
 const driveTouch=e=>trial?.active&&e.pointerType==='touch';
 function apply(next,travel=false){
   cam=inside(trial?.active?trial.bound(next,w,h):next,w,h);update(cam,place,w,h,travel);
 }
 function cancel(){place=null;animation=null;}
 function cancelStroke(){
   const draft=stroke;
   stroke=null;
   draft?.cancel();
 }
 function release(){
   held.clear();lastTap=null;
   cancelStroke();
 }
 function reset(){
   if(held.size)base={cam,at:position()};
   travel=held.size>1?50:0;
 }
 function fly(next,duration,arc=false){
   if(reduced.matches){animation=null;apply(next);return}
   const {min}=limits(w,h);
   const peak=Math.max(min,Math.min(w,h/RISE)*.8/Math.max(1,Math.hypot(next.x-cam.x,next.z-cam.z)));
   animation={next,start:cam,time:performance.now(),duration,via:arc?Math.min(peak,cam.zoom,next.zoom):null};
 }
 function go(key){
   release();place=key;
   fly(preset(key,w,h),920,true);
 }
 function zoom(f,x=w/2,y=h/2){
   if(stroke)release();
   if(trial?.active)trial.detach();
   const target=(animation?.wheel?animation.next:cam).zoom*f;
   cancel();
   fly(moveCamera(cam,{x,y,span:cam.zoom},{x,y,span:target},w,h),165);
   if(animation)animation.wheel=true;
 }
 const pointAt=e=>trial?.active&&trial.field?surfacePoint(trial.field,e,w,h):{x:e.clientX,y:e.clientY};
 function down(e){
   if(held.has(e.pointerId))return;
   const button=trial?.active&&e.target?.tagName==='BUTTON'?e.target:null;
   const p=pointAt(e);
   held.set(e.pointerId,{...p,button});
   animation=null;reset();
   // Only a fresh first contact can paint. Keep all fingers tracked until
   // release so lifting one after a pinch never starts a stroke or tap.
   if(held.size>1){
    lastTap=null;cancelStroke();
   }else if(trial?.active&&!button){
    const tool=trial.stroke;
    if(tool?.begin(p.x,p.y)){stroke=tool;lastTap=null}
   }
 }
 function move(e){
   if(!held.has(e.pointerId))return;
   const p=pointAt(e);
   Object.assign(held.get(e.pointerId),p);
   if(stroke)return stroke.move(p.x,p.y);
   const pt=position();
   travel=Math.max(travel,Math.hypot(pt.x-base.at.x,pt.y-base.at.y));
   if(driveTouch(e)?travel>=14:travel>2){
    if(trial?.active)trial.detach();
    cancel();apply(moveCamera(base.cam,base.at,pt,w,h));
   }
 }
 function end(e){
   if(!held.has(e.pointerId))return;
   if(stroke){
    if(e.type!=='pointerup')return release();
    const tool=stroke,at=pointAt(e);
    held.delete(e.pointerId);stroke=null;
    return tool.end(at.x,at.y);
   }
   const touch=driveTouch(e),point=touch?base.at:held.get(e.pointerId),at=pointAt(e);
   const canTap=held.size===1&&e.type==='pointerup'&&
     (touch?Math.max(travel,Math.hypot(at.x-point.x,at.y-point.y))<14:travel<5);
   held.delete(e.pointerId);
   if(canTap&&point.button){
    lastTap=null;
    if(!point.button.hidden)point.button.click();
   }else if(canTap){
    const dest=hit(point.x,point.y);
    if(dest===true)lastTap=null;
    else if(dest){go(dest);lastTap=null;}else if(lastTap&&e.timeStamp-lastTap.t<310&&Math.hypot(point.x-lastTap.x,point.y-lastTap.y)<26){
      if(cam.zoom<.6){
       const target=worldAt(cam,point.x,point.y,w,h);
       cancel();fly({...target,zoom:Math.min(w/145,h/100)},720,true);
      }else zoom(1.85,point.x,point.y);
      lastTap=null;
    }else lastTap={...point,t:e.timeStamp};
   }else lastTap=null;
   reset();if(held.size)travel=50;
 }
 function wheel(e){
   e.preventDefault();if(held.size)return;
   const {x,y}=pointAt(e);
   zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1)*(e.ctrlKey?.009:.0017),-.68,.68)),x,y);
 }
 const controls={down,move,end,wheel};
 bindSurface(canvas,controls);
 if(trial?.field)bindSurface(trial.field,controls,true);
 window.addEventListener('resize',()=>{
   const ratio=cam.zoom/limits(w,h).home;
   w=innerWidth;h=innerHeight;
   animation=null;release();
   const {min,max,home}=limits(w,h);
   apply(place?preset(place,w,h):{...cam,zoom:clamp(ratio*home,min,max)});
 });
 window.addEventListener('keydown',e=>{
   if(e.ctrlKey||e.altKey||e.metaKey||e.target.closest?.('dialog,select,input'))return;
   if(e.key.startsWith('Arrow')){keys.add(e.key);e.preventDefault()}
   if(e.key==='+'||e.key==='=')zoom(1.55);
   if(e.key==='-')zoom(1/1.55);
   if(trial?.active)return;
   if(['1','2','3','4'].includes(e.key))go(['camp','valley','town','city'][+e.key-1]);
   if(e.key==='Home')go('camp');
 });
 window.addEventListener('keyup',e=>keys.delete(e.key));
 window.addEventListener('blur',()=>{keys.clear();release()});
 for(const b of document.querySelectorAll('[data-place]'))b.onclick=()=>go(b.dataset.place);
 for(const b of document.querySelectorAll('[data-scale]'))b.onclick=()=>{
   let factor=+b.dataset.scale;
   if(cam.zoom<1.4)factor=factor>1?2.75:1/2.75;
   zoom(factor);
 };
 for(const b of document.querySelectorAll('[data-visit]'))b.onclick=()=>go(b.dataset.visit);
 const select=document.querySelector('#sites');
 populateSites(select);
 select.onchange=()=>{
   const id=select.value;
   select.selectedIndex=0;
   if(id)go(id);
 };
 apply(cam);
 function cycle(now,dt){
  if(keys.size&&document.querySelector('dialog[open]'))keys.clear();
  if(keys.size&&!stroke){
   if(trial?.active)trial.detach();
   cancel();const s=dt*390/cam.zoom;
   apply({...cam,x:cam.x+s*(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))),
    z:cam.z+s*(Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp')))/pitchAt(cam.zoom)});
  }
  if(!animation)return;
  const {duration,time,start,next,via}=animation;
  const u=clamp((now-time)/duration,0,1),t=smooth(u);
  const interp=(a,b,u)=>Math.exp(Math.log(a)+(Math.log(b)-Math.log(a))*u);
  const zoom=via?(u<.5?interp(start.zoom,via,smooth(u*2)):interp(via,next.zoom,smooth(2*u-1))):interp(start.zoom,next.zoom,t);
  // Translate while zoomed out. At either end the camera stays anchored
  // to the destination, even over tens of kilometres.
  const p=via?smooth(clamp((u-.32)/.36,0,1)):Math.abs(1/next.zoom-1/start.zoom)>1e-6?(1/zoom-1/start.zoom)/(1/next.zoom-1/start.zoom):t;
  const yScale=k=>1/(k*pitchAt(k));
  const pz=via||start.zoom===next.zoom?p:(yScale(zoom)-yScale(start.zoom))/(yScale(next.zoom)-yScale(start.zoom));
  apply({zoom,x:start.x+(next.x-start.x)*p,z:start.z+(next.z-start.z)*pz},!!via&&u<1);
  if(u>=1)animation=null;
 }
 cycle.frame=(next,where=null)=>{
   cancel();place=where;keys.clear();release();
   apply(next);
 };
 // Where a flight or a turn of the wheel is taking the view.
 cycle.heading=()=>animation?.next??null;
 // Fly to any spot, including one that has no name on the map.
 cycle.visit=next=>{release();place=null;keys.clear();fly(next,920,true)};
 cycle.follow=next=>{if(!held.size&&!animation&&!keys.size)apply(next)};
 return cycle;
}
