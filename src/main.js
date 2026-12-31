import {vehiclePanel} from './vehicle-panel.js';
import {drivingTest} from './driving.js';
import {canvasWorld} from './canvas.js';
import {world} from './world.js';
import {controller,limits} from './camera.js';
import {trip} from './region.js';
const route=document.querySelector('#route');
document.querySelector('#travel').textContent=Math.round(trip.length/1000)+' km  ·  '+Math.round(trip.days)+' days on foot  ·  '+Math.round(trip.hours)+' h by truck';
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
 const cycle=controller(canvas,(cam,name,w,h,travel=false)=>{
   dims={cam,name,w,h,travel};dirty=true;
   route.hidden=cam.zoom>.023||travel;
   for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.place===name));
   const {min,max}=limits(w,h);
   plus.disabled=cam.zoom>=max-.001;minus.disabled=cam.zoom<=min+1e-7;
   const size=[20000,10000,5000,2000,1000,500,200,50,20,10,5,2,1,.5,.25].find(n=>n*cam.zoom<Math.min(w*.21,94))||.25;
   ruler.textContent=size>=1000?size/1000+' km':size+' m';ruler.style.width=Math.round(size*cam.zoom)+'px';
 },(x,y)=>trial.active?trial.tap(x,y):map===region?region.hit(x,y):null,trial);
 let simulationTime=0;
 function loop(now){
   if(document.hidden)return;
   const dt=Math.max(0,Math.min(.1,(now-previous)/1000));
   cycle(now,dt);
   const moving=trial.active&&trial.tick(Math.min(.12,(now-simulationTime)/1000));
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
         stats.textContent=[Math.round(1000*frames/(now-since))+' fps',Math.round(cost/frames)+'ms',calls+' calls',map===region?'Canvas':triangles+' tris',chunks+' chunks',dims.w+'×'+dims.h,'x '+dims.cam.x.toFixed(1)+' z '+dims.cam.z.toFixed(1),dims.cam.zoom.toFixed(1)+' px/m'].join(' · ');
         frames=0;cost=0;since=now;
       }
     }
   }
   frame=requestAnimationFrame(loop);
 }
 document.addEventListener('visibilitychange',()=>{
   cancelAnimationFrame(frame);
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
