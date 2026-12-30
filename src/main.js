import {canvasWorld} from './canvas.js';
import {world} from './world.js';
import {controller,limits} from './camera.js';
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
 let map=useFallback?canvasWorld(canvas):world(canvas);
 let cost=0,slow=0,dirty=true,frame,previous=0,frames=0,since=performance.now(),t=0,dims;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const cycle=controller(canvas,(cam,name,w,h)=>{
   dims={cam,w,h};dirty=true;
   for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.place===name));
   const {min,max}=limits(w,h);
   plus.disabled=cam.zoom>=max-.001;minus.disabled=cam.zoom<=min+.001;
   const size=[100,50,20,10,5,2,1,.5,.25].find(n=>n*cam.zoom<Math.min(w*.21,94))||.25;
   ruler.textContent=size+' m';ruler.style.width=Math.round(size*cam.zoom)+'px';
 });
 function loop(now){
   if(document.hidden)return;
   const dt=Math.max(0,Math.min(.1,(now-previous)/1000));
   cycle(now,dt);
   if(dirty||(!reduced.matches&&now-previous>=31.5)){
     if(dirty)map.view(dims.cam,dims.w,dims.h);
     if(!reduced.matches)t+=Math.min(.5,(now-previous)/1000);
     // Some webviews advertise WebGL but run the driver on the CPU. Keep
     // pointer capture on the original canvas while swapping only the pixels.
     if(!useFallback&&!options.has('gpu')&&previous>0){
       slow=now-previous>210?slow+1:0;
       if(slow>=2){
        const layer=document.createElement('canvas');layer.setAttribute('aria-hidden','true');
        layer.style.cssText='position:absolute;inset:0;pointer-events:none';
        canvas.after(layer);map=canvasWorld(layer);
        useFallback=true;map.view(dims.cam,dims.w,dims.h);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
       }
     }
     const renderTime=performance.now();map.paint(t);cost+=performance.now()-renderTime;previous=now;dirty=false;
     if(debug){
       frames++;const {calls,triangles,chunks}=map.stats();
       if(now-since>950){
         stats.textContent=[Math.round(1000*frames/(now-since))+' fps',Math.round(cost/frames)+'ms',calls+' calls',useFallback?'Canvas':triangles+' tris',chunks+' chunks',dims.w+'×'+dims.h,'x '+dims.cam.x.toFixed(1)+' z '+dims.cam.z.toFixed(1),dims.cam.zoom.toFixed(1)+' px/m'].join(' · ');
         frames=0;cost=0;since=now;
       }
     }
   }
   frame=requestAnimationFrame(loop);
 }
 document.addEventListener('visibilitychange',()=>{
   cancelAnimationFrame(frame);
   if(!document.hidden){dirty=true;frame=requestAnimationFrame(loop)}
 });
 canvas.addEventListener('webglcontextrestored',()=>{dirty=true});
 loop(performance.now());status.remove();
}
try{start()}catch(err){
 console.error(err);
 status.innerHTML='The 3D view couldn’t start. Open in Safari or Chrome. <button>Retry</button>';
 status.querySelector('button').onclick=()=>location.reload();
}
