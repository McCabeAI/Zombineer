import {feet,miles,scaleBar} from './units.js';
import {vehiclePanel} from './vehicle-panel.js';
import {drivingTest} from './driving.js';
import {workBoard} from './work-board.js';
import {actors,digInView} from './driver.js';
import {ridge} from './worksite.js';
import {ridgeDozer} from './ridge-dozer.js';
import {canvasWorld} from './canvas.js';
import {world} from './world.js';
import {controller,limits} from './camera.js';
import {trip} from './region.js';
const route=document.querySelector('#route');
document.querySelector('#travel').textContent=miles(trip.length)+'  ·  '+Math.round(trip.days)+' days on foot  ·  '+Math.round(trip.hours)+' h by truck';
let canvas=document.querySelector('canvas');
const status=document.querySelector('#status');
const debug=new URLSearchParams(location.search).has('stats');
const stats=document.querySelector('output');
const buttons=document.querySelectorAll('[data-place]');
const [plus,minus]=document.querySelectorAll('[data-scale]');
const ruler=document.querySelector('#ruler');
function start(){
 const options=new URLSearchParams(location.search);
 const gl=options.has('canvas')?null:canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance',failIfMajorPerformanceCaveat:!options.has('gpu')});
 const info=gl?.getExtension('WEBGL_debug_renderer_info');
 let useFallback=!gl||(!options.has('gpu')&&info&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)));
 if(useFallback&&gl){
    const copy=canvas.cloneNode();canvas.replaceWith(copy);canvas=copy;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
 }
 let layer=canvas;
 if(!useFallback){
   layer=document.createElement('canvas');
   layer.style.cssText='position:absolute;inset:0;pointer-events:none;display:none';
   canvas.after(layer);
 }
 const region=canvasWorld(layer);
 let detailed=null,map=region;
 let cost=0,slow=0,dirty=true,frame,previous=0,frames=0,since=performance.now(),t=0,dims;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function invalidate(){
   region.invalidate();detailed?.invalidate();dirty=true;
 }
 const markConditions=vehiclePanel(invalidate);
 const trial=drivingTest(()=>dims,()=>cycle,invalidate);
 ridgeDozer.ready.then(()=>{if(!trial.active){actors.dig=ridge.shown;invalidate()}});
 const cycle=controller(canvas,(cam,name,w,h,travel=false)=>{
   dims={cam,name,w,h,travel};dirty=true;
   route.hidden=cam.zoom>.023||travel;
   for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.place===name));
   const {min,max}=limits(w,h);
   plus.disabled=cam.zoom>=max-.001;minus.disabled=cam.zoom<=min+1e-7;
   const bar=scaleBar(cam.zoom,w);
   ruler.textContent=bar.label;ruler.style.width=bar.width+'px';
 },(x,y)=>trial.active?trial.tap(x,y):map===region?region.hit(x,y):null,trial);
 const crew=workBoard({view:()=>dims,visit:next=>cycle.visit(next),invalidate});
 let simulationTime=0,cleared=false;
 function loop(now){
   if(document.hidden)return;
   const dt=Math.max(0,Math.min(.1,(now-previous)/1000));
   cycle(now,dt);
   // Every crew keeps working wherever the camera is, in the tests too.
   const passed=(now-simulationTime)/1000,span=Math.min(.12,passed);
   // Crews keep real time even when the phone draws slowly.
   ridge.watched=digInView(dims);
   const cutting=crew.tick(now),dug=ridge.tick(Math.min(5,passed));
   const worked=ridgeDozer.tick(span)||dug;
   // The crew has made room for the truck, so the stones there are gone.
   if(cleared!==!!ridge.site.cleared){cleared=!cleared;invalidate()}
   const moving=trial.active&&trial.tick(span)||cutting||worked&&digInView(dims);
   simulationTime=now;
   if(dirty||moving||(!reduced.matches&&now-previous>=31.5)){
     const {cam,w,h,travel}=dims;
     if(dirty){
       // Regional scale draws the relief atlas, never kilometres of 3D meshes.
       const near=!useFallback&&!travel&&w/cam.zoom<315&&h/cam.zoom<245;
       if(near&&!detailed)detailed=world(canvas);
       map=near?detailed:region;
       layer.style.display=near?'none':'block';
       map.view(cam,w,h,travel);
       if(!trial.active)markConditions(dims);
     }
     if(trial.active)trial.draw();
     if(!reduced.matches)t+=Math.min(.5,(now-previous)/1000);
     if(map===detailed&&previous>0&&!options.has('gpu')&&!reduced.matches){
       slow=now-previous>210?slow+1:0;
       if(slow>=3){
         useFallback=true;layer.style.display='block';map=region;
         map.view(cam,w,h);gl.getExtension('WEBGL_lose_context')?.loseContext();
       }
     }else slow=0;
     const renderTime=performance.now();map.paint(t);cost+=performance.now()-renderTime;previous=now;dirty=false;
     if(debug){
       frames++;const {calls,triangles,chunks}=map.stats();
       if(now-since>950){
         stats.textContent=[Math.round(1000*frames/(now-since))+' fps',Math.round(cost/frames)+'ms',calls+' calls',map===region?'Canvas':triangles+' tris',chunks+' chunks',dims.w+'×'+dims.h,'x '+feet(dims.cam.x).toFixed(1)+' ft z '+feet(dims.cam.z).toFixed(1)+' ft',(dims.cam.zoom/feet(1)).toFixed(1)+' px/ft'].join(' · ');
         frames=0;cost=0;since=now;
       }
     }
   }
   frame=requestAnimationFrame(loop);
 }
 document.addEventListener('visibilitychange',()=>{
   cancelAnimationFrame(frame);
   crew.pauseClock();
   if(!document.hidden){dirty=true;simulationTime=performance.now();frame=requestAnimationFrame(loop)}
 });
 canvas.addEventListener('webglcontextrestored',()=>{dirty=true});
 loop(performance.now());status.remove();
}
try{start()}catch(err){
 console.error(err);
 status.innerHTML='The 3D view couldn’t start. Open in Safari or Chrome. <button>Retry</button>';
 status.querySelector('button').onclick=()=>location.reload();
}
