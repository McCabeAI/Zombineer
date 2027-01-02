import {feet,miles,scaleBar} from './units.js';
import {vehiclePanel} from './vehicle-panel.js';
import {drivingTest} from './driving.js';
import {workBoard} from './work-board.js';
import {actors,digInView} from './driver.js';
import {ridge} from './worksite.js';
import {sites,crew as diggers} from './sites.js';
import {changeAt} from './lay.js';
import {ridgeDozer} from './ridge-dozer.js';
import {canvasWorld} from './canvas.js';
import {world} from './world.js';
import {controller,limits,relief,preset,worldAt} from './camera.js';
import {land} from './land.js';
import {trip} from './region.js';
import {trouble} from './trouble.js';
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
 relief.flat=useFallback;
 const region=canvasWorld(layer);
 let detailed=null,map=region,waiting=false,held=0;
 let lost=false,failed=0,cost=0,slow=0,dirty=true,frame,previous=0,frames=0,since=performance.now(),t=0,dims;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 function invalidate(){
   region.invalidate();detailed?.invalidate();dirty=true;
 }
 const markConditions=vehiclePanel(invalidate);
 const trial=drivingTest(()=>dims,()=>cycle,invalidate);
 ridgeDozer.ready.then(()=>{if(!trial.active){actors.dig=ridge.site;invalidate()}});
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
 // For tests only. Nothing in the game uses it.
 if(debug)window.zombineer={look:next=>cycle.frame(next),go:name=>cycle.frame(preset(name,dims.w,dims.h),name),land,ridge,sites,crew:diggers,get town(){return crew.town},change:(x,z)=>changeAt(ridge.world,x,z),get view(){return dims},worldAt:(x,y)=>worldAt(dims.cam,x,y,dims.w,dims.h)};
 let simulationTime=0,cleared=false;
 function loop(now){
   if(document.hidden)return;
   // Ask for the next frame first. Whatever goes wrong in this one, the game
   // goes on.
   frame=requestAnimationFrame(loop);
   try{turn(now);failed=0}
   catch(err){
     trouble.note('A frame failed',err,ridgeDozer.brief());
     simulationTime=previous=now;dirty=true;
     // The detailed view may be what is broken. Draw the simple one instead.
     if(++failed>5&&!useFallback){useFallback=relief.flat=true;failed=0}
   }
 }
 const attempt=(what,work)=>{try{return work()}catch(err){trouble.note(what,err,ridgeDozer.brief());return true}};
 function turn(now){
   const dt=Math.max(0,Math.min(.1,(now-previous)/1000));
   cycle(now,dt);
   // Every crew keeps working wherever the camera is, in the tests too.
   const passed=(now-simulationTime)/1000,span=Math.min(.12,passed);
   // Crews keep real time even when the phone draws slowly.
   ridge.watched=digInView(dims);
   // What has been dug round here before, as soon as it has been read.
   if(!dims.travel&&dims.w/dims.cam.zoom<900)sites.load(dims.cam,dims.w/dims.cam.zoom*.7+40)?.then(found=>{if(found)dirty=true});
   const cutting=attempt('The town stopped for a moment',()=>crew.tick(now));
   const dug=attempt('The crew stopped for a moment',()=>sites.tick(Math.min(5,passed),6,dims))||!ridge.water.asleep;
   const worked=attempt('The bulldozer stopped for a moment',()=>ridgeDozer.tick(span))||dug;
   if(trial.active)trouble.alive(ridgeDozer.brief);
   // The crew has made room for the truck, so the stones there are gone.
   if(cleared!==!!ridge.site.cleared){cleared=!cleared;invalidate()}
   const moving=trial.active&&trial.tick(span)||cutting||worked&&(digInView(dims)||sites.list.length>0);
   simulationTime=now;
   if(dirty||moving||map.busy||(!reduced.matches&&now-previous>=31.5)){
     const {cam,w,h,travel}=dims;
     if(dirty){
       // Regional scale draws the relief atlas, never kilometres of 3D meshes.
       const close=c=>!useFallback&&!lost&&w/c.zoom<315&&h/c.zoom<245,near=!travel&&close(cam);
       if(near&&!detailed)detailed=world(canvas);
       // The close view is made ready behind the map, a little in every frame,
       // from as soon as it is clear where the view is going.
       else if(detailed&&map===region&&!trial.active){
         const next=cycle.heading()??cam,to=close(next)?next:near?cam:null;
         waiting=!!to&&!detailed.ready(to,w,h)&&near&&held++<60;
       }else waiting=false;
       if(!waiting)held=0;
       map=near&&!waiting?detailed:region;
       // The map stays up until then. Behind it is still the last close view.
       layer.style.display=map===region?'block':'none';
       map.view(cam,w,h,travel||waiting,waiting);
       if(!trial.active)markConditions(dims);
     }
     if(trial.active)trial.draw();
     if(!reduced.matches)t+=Math.min(.5,(now-previous)/1000);
     if(map===detailed&&previous>0&&!options.has('gpu')&&!reduced.matches){
       slow=now-previous>210?slow+1:0;
       if(slow>=3){
         trouble.note('Drawing was too slow, so it is simpler now','',ridgeDozer.brief());
         useFallback=relief.flat=true;layer.style.display='block';map=region;
         map.view(cam,w,h);gl.getExtension('WEBGL_lose_context')?.loseContext();
       }
     }else slow=0;
     const renderTime=performance.now();map.paint(t);
     if(map===detailed)region.ahead(cam,w,h,.99*Math.max(w/315,h/245));
     cost+=performance.now()-renderTime;previous=now;dirty=waiting;
     if(debug){
       frames++;const {calls,triangles,chunks}=map.stats();
       if(now-since>950){
         stats.textContent=[Math.round(1000*frames/(now-since))+' fps',Math.round(cost/frames)+'ms',calls+' calls',map===region?'Canvas':triangles+' tris',chunks+' chunks',dims.w+'×'+dims.h,'x '+feet(dims.cam.x).toFixed(1)+' ft z '+feet(dims.cam.z).toFixed(1)+' ft',(dims.cam.zoom/feet(1)).toFixed(1)+' px/ft'].join(' · ');
         frames=0;cost=0;since=now;
       }
     }
   }
  }
 document.addEventListener('visibilitychange',()=>{
   cancelAnimationFrame(frame);
   crew.pauseClock();
   if(document.hidden){sites.rest();trouble.closed()}
   else{dirty=true;simulationTime=performance.now();frame=requestAnimationFrame(loop)}
 });
 // A phone can take the graphics away at any time. The picture would be gone
 // while the game ran on, so draw without them until they are back.
 canvas.addEventListener('webglcontextlost',()=>{
   if(!useFallback)trouble.note('The phone took the graphics away','',ridgeDozer.brief());
   lost=dirty=true;
 });
 canvas.addEventListener('webglcontextrestored',()=>{lost=false;invalidate()});
 addEventListener('pagehide',trouble.closed);
 trouble.began();
 loop(performance.now());status.remove();
}
try{start()}catch(err){
 console.error(err);
 status.innerHTML='The 3D view couldn’t start. Open in Safari or Chrome. <button>Retry</button>';
 status.querySelector('button').onclick=()=>location.reload();
}
