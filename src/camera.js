import {CAMP,TOWN} from './valley.js';

export const PITCH=.686, RISE=Math.sin(PITCH), RUN=Math.cos(PITCH);
export const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export const smooth=t=>t*t*(3-2*t);
export function limits(width,height){
  const scale=Math.min(width, height*1.8);
  return {min:Math.max(width/322,height/(RISE*710)),max:Math.max(62,scale/10.5),home:Math.min(width/(width<height?30:43),height/23)*1.05};
}
export function preset(name,w,h){
 const {min,home}=limits(w,h);
 if(name==='town')return {...TOWN,z:TOWN.z+1.6,zoom:Math.min(w/62,h/46)};
 if(name==='valley')return {x:46,z:-30,zoom:Math.max(min,Math.min(w/175,h/115))};
 // Portrait uses more north-south space. Keep the wheel and cabin in frame.
 return {...CAMP,x:-1.1,z:0,zoom:home};
}
export function worldAt(camera,sx,sy,w,h){
 return {x:camera.x+(sx-w/2)/camera.zoom,z:camera.z+(sy-h/2)/(camera.zoom*RISE)};
}
// Recalculate from the last gesture baseline when the number of fingers changes.
// Client coordinates are relative to the full-screen canvas.
export function moveCamera(start,from,to,w,h){
 const {min,max}=limits(w,h),zoom=clamp(start.zoom*to.span/from.span,min,max);
 const anchor=worldAt(start,from.x,from.y,w,h);
 return {zoom,x:anchor.x-(to.x-w/2)/zoom,z:anchor.z-(to.y-h/2)/(zoom*RISE)};
}
export function fingers(coords){
 const [a,b]=coords;
 if(!b)return {...a,span:1};
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.max(2,Math.hypot(a.x-b.x,a.y-b.y))};
}
export function controller(canvas,update){
 let w=innerWidth,h=innerHeight;
 let place='camp',cam=preset(place,w,h),base,animation,lastTap,travel=0;
 const held=new Map(),keys=new Set();
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const position=()=>fingers([...held.values()]);
 function apply(next){
   cam=next;update(cam,place,w,h);
 }
 function cancel(){place=null;animation=null;}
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
   held.clear();place=key;
   fly(preset(key,w,h),850,true);
 }
 function zoom(f,x=w/2,y=h/2){
   const target=(animation?.wheel?animation.next:cam).zoom*f;
   cancel();
   fly(moveCamera(cam,{x,y,span:cam.zoom},{x,y,span:target},w,h),165);
   if(animation)animation.wheel=true;
 }
 canvas.addEventListener('pointerdown',e=>{
   if(e.button!==0||held.size>=2)return;
   canvas.setPointerCapture(e.pointerId);
   held.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(held.size>1)lastTap=null;
   animation=null;reset();
 });
 canvas.addEventListener('pointermove',e=>{
   if(!held.has(e.pointerId))return;
   held.set(e.pointerId,{x:e.clientX,y:e.clientY});
   const pt=position();
   travel=Math.max(travel,Math.hypot(pt.x-base.at.x,pt.y-base.at.y));
   if(travel>2){
    cancel();apply(moveCamera(base.cam,base.at,pt,w,h));
   }
 });
 function end(e){
   if(!held.has(e.pointerId))return;
   const point=held.get(e.pointerId),canTap=held.size===1&&travel<5&&e.type==='pointerup';
   held.delete(e.pointerId);
   if(canTap){
    if(lastTap&&e.timeStamp-lastTap.t<310&&Math.hypot(point.x-lastTap.x,point.y-lastTap.y)<26){
      zoom(1.85,point.x,point.y); lastTap=null;
    }else lastTap={...point,t:e.timeStamp};
   }else lastTap=null;
   reset();if(held.size)travel=50;
 }
 for(const event of ['pointerup','lostpointercapture','pointercancel'])canvas.addEventListener(event,end);
 canvas.addEventListener('wheel',e=>{
   e.preventDefault();if(held.size)return;
   zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1)*(e.ctrlKey?.009:.0017),-.68,.68)),e.clientX,e.clientY);
 },{passive:false});
 window.addEventListener('resize',()=>{
   const ratio=cam.zoom/limits(w,h).home;
   w=innerWidth;h=innerHeight;
   animation=null;held.clear();
   const {min,max,home}=limits(w,h);
   apply(place?preset(place,w,h):{...cam,zoom:clamp(ratio*home,min,max)});
 });
 window.addEventListener('keydown',e=>{
   if(e.ctrlKey||e.altKey||e.metaKey)return;
   if(e.key.startsWith('Arrow')){keys.add(e.key);e.preventDefault()}
   if(e.key==='+'||e.key==='=')zoom(1.55);
   if(e.key==='-')zoom(1/1.55);
   if(['1','2','3'].includes(e.key))go(['camp','valley','town'][+e.key-1]);
   if(e.key==='Home')go('camp');
 });
 window.addEventListener('keyup',e=>keys.delete(e.key));
 window.addEventListener('blur',()=>{keys.clear();held.clear()});
 for(const b of document.querySelectorAll('[data-place]'))b.onclick=()=>go(b.dataset.place);
 for(const b of document.querySelectorAll('[data-scale]'))b.onclick=()=>zoom(+b.dataset.scale);
 apply(cam);
 return (now,dt)=>{
  if(keys.size){
   cancel();const s=dt*390/cam.zoom;
   apply({...cam,x:cam.x+s*(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'))),
    z:cam.z+s*(Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp')))/RISE});
  }
  if(!animation)return;
  const {duration,time,start,next,via}=animation;
  const u=clamp((now-time)/duration,0,1),t=smooth(u);
  const interp=(a,b,u)=>Math.exp(Math.log(a)+(Math.log(b)-Math.log(a))*u);
  const zoom=via?(u<.5?interp(start.zoom,via,smooth(u*2)):interp(via,next.zoom,smooth(2*u-1))):interp(start.zoom,next.zoom,t);
  const p=via?t:Math.abs(1/next.zoom-1/start.zoom)>1e-6?(1/zoom-1/start.zoom)/(1/next.zoom-1/start.zoom):t;
  apply({zoom,x:start.x+(next.x-start.x)*p,z:start.z+(next.z-start.z)*p});
  if(u>=1)animation=null;
 };
}
