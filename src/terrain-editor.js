import {actors} from './driver.js';
import {RISE,clamp,worldAt} from './camera.js';
import {feet,pounds} from './units.js';
import {createSoil} from './soil.js';
import {digSite,x,z,bounds} from './dig-site.js';
import {depths,paint,planDig,startDig,outline} from './earthwork.js';
import {drawPlan} from './terrain-overlay.js';

const el=id=>document.getElementById('earth-'+id);
const duration=m=>m<60?Math.ceil(m)+' min':(m/60).toFixed(1)+' h';
const speeds=[1,4,12,48];
export function terrainEditor({view,camera,screen,invalidate}){
 const hud=document.getElementById('terrain-hud'),leave=document.getElementById('leave-drive');
 const kit=el('kit'),run=el('run'),clearButton=el('clear'),undoButton=el('undo'),bar=el('progress');
 let site,phase,cells,edges,bank,stroke,handle,plan,job,mode,speed,ft,notice,dirty;
 let undo=[],choices=[];
 function focus(){
  const {w,h}=view(),short=h<=540;
  const top=short?55:98,bottom=short?120:235;
  const zoom=Math.max(10,Math.min(48,w/17.4,(h-top-bottom)/10.4));
  camera().frame({x,z:z+(bottom-top)/(2*zoom*RISE),zoom});
 }
 function bound(cam,w,h){
  return {x:clamp(cam.x,x-12,x+12),z:clamp(cam.z,z-14,z+14),
   zoom:clamp(cam.zoom,Math.min(w/32,h/26),Math.max(62,w/11))};
 }
 function update(){
  const planning=phase==='plan',working=phase==='work';
  const value=(id,s)=>{if(el(id).textContent!==s)el(id).textContent=s};
  if(hud.dataset.phase!==phase)hud.dataset.phase=phase;
  let message,info;
  if(planning){
   const area=Math.round(cells.size*feet(site.soil.step)**2);
   message=notice||(plan.crew?area+' ft²  ·  '+pounds(plan.kg)+'  ·  '+duration(plan.crew.minutes):plan.error);
   info=plan.crew?plan.crew.name+'  ·  '+plan.crew.workers+(plan.crew.workers===1?' operator':' workers')+'  ·  Drag the green pile':
    cells.size?'Change the depth or edit your marks.':'Drag to mark a cut. Use two fingers to pan.';
   if(plan.error&&plan.to)info='Drag the red marker onto clear ground.';
   if(mode==='erase'&&!notice)info='Drag over the gold marks to erase.';
   for(const [d,b] of choices)b.setAttribute('aria-pressed',String(d===ft));
   for(const id of ['dig','erase'])el(id).setAttribute('aria-pressed',String(mode===id));
   undoButton.disabled=!undo.length;
   run.disabled=!plan.crew||!!stroke;
   clearButton.disabled=!cells.size&&site.soil.revision===0;
   value('run','Start dig');value('clear',cells.size?'Clear':'Reset');
  }else{
   const done=phase==='done',pct=Math.min(.99,job.moved/plan.kg);
   message=done?job.note||(job.stopped?'Work stopped':'Dig complete'):job.stopped?'Finishing this load':plan.crew.name+'  ·  '+ft+' ft  ·  '+Math.floor(100*pct)+'%';
   info=done?pounds(job.moved)+' moved  ·  '+pounds(site.soil.looseKg)+' loose':
    job.moved>=plan.kg?'Checking final depth':pounds(job.moved)+' of '+pounds(plan.kg)+'  ·  '+duration((1-pct)*plan.crew.minutes)+' left';
   bar.value=pct;
   run.disabled=!done&&job.stopped;
   clearButton.disabled=false;
   value('speed',speeds[speed]+'×');value('run',done?'New dig':'Stop');value('clear',done?'Reset':'Pause');
  }
  if(planning&&plan.crew?.minutes>=480&&!notice)message='Long job  ·  '+duration(plan.crew.minutes)+'  ·  '+pounds(plan.kg);
  if(working&&job.paused){message='Paused';value('clear','Resume')}
  bar.hidden=el('speed').hidden=!working;
  value('message',message);value('info',info);
 }
 function refresh(note=''){
  dirty=true;notice=note;
  edges=outline(cells,site.soil.step);
  plan=planDig(site.soil,cells,ft,bank,kit.value);
  update();
 }
 function newDig(){
  phase='plan';job=stroke=bank=handle=null;
  mode='dig';cells=new Map();undo=[];refresh();
 }
 function reset(){
  if(!choices.length){
   const row=hud.querySelector('.earth-depths');
   choices=depths.map(d=>{
    const b=document.createElement('button');
    b.textContent=d+' ft';b.style.setProperty('--cut',(5+d*2)+'px');
    b.onclick=()=>{ft=d;mode='dig';refresh()};
    row.append(b);return [d,b];
   });
  }
  hud.hidden=false;leave.textContent='Exit editor ×';
  actors.moved.clear();actors.person=null;
  site=actors.dig=digSite(createSoil());
  speed=1;ft=3;kit.value='all';
  newDig();invalidate();focus();
 }
 function clear(){
  hud.hidden=true;leave.textContent='Exit test ×';
  actors.dig=site=stroke=job=plan=handle=cells=edges=null;undo=[];phase=null;
 }
 const remember=()=>({cells:new Map(cells),bank});
 function restore(previous){
  cells=previous.cells;bank=previous.bank;
  refresh();
 }
 function point(u,v){
  const {w,h,cam}=view(),p=worldAt(cam,u,v,w,h);
  return {x:p.x-x,z:p.z-z};
 }
 function move(u,v){
  if(!stroke)return;
  const p=point(u,v);
  if(stroke.moving){
   bank={x:p.x+stroke.dx,z:p.z+stroke.dz};
   stroke.changed=true;
  }else{
   stroke.changed=paint(cells,stroke.last,p,site.soil.step,stroke.erase)||stroke.changed;
  }
  stroke.last=p;refresh();
 }
 const brush={
  begin(u,v){
   if(phase!=='plan')return false;
   const p=point(u,v);
   const moving=mode==='dig'&&handle&&plan.to&&(Math.hypot(u-handle.x,v-handle.y)<=24||
    (Math.abs(u-handle.cx)<=handle.width/2+5&&Math.abs(v-handle.cy)<=19));
   stroke={before:remember(),moving,erase:mode==='erase',last:p};
   if(moving){
    stroke.dx=plan.to.x-p.x;stroke.dz=plan.to.z-p.z;
   }
   move(u,v);
   return true;
  },
  move,
  end(u,v){
   if(!stroke)return;
   move(u,v);
   const {changed,moving,before}=stroke;
   stroke=null;
   if(!changed)return refresh(mode==='erase'?'Drag over the gold marks':'Stay between the dashed rings');
   if(moving&&plan.error){
    restore(before);return refresh('Try a clear spot between the rings');
   }
   if(!cells.size)bank=null;
   undo.push(before);if(undo.length>32)undo.shift();
   refresh();
  },
  cancel(){
   if(!stroke)return;
   const {before}=stroke;stroke=null;restore(before);
  }
 };
 el('focus').onclick=focus;
 undoButton.onclick=()=>{if(undo.length)restore(undo.pop())};
 for(const tool of ['dig','erase'])el(tool).onclick=()=>{mode=tool;refresh()};
 kit.onchange=()=>refresh();
 clearButton.onclick=()=>{
  if(phase==='work'){job.paused=!job.paused;update();return}
  if(phase==='plan'&&cells.size){
   undo.push(remember());if(undo.length>32)undo.shift();
   cells=new Map();bank=null;mode='dig';refresh();return;
  }
  reset();
 };
 el('speed').onclick=()=>{speed=(speed+1)%speeds.length;update()};
 run.onclick=()=>{
  if(phase==='done')return newDig();
  if(phase==='work'){job.stopped=true;job.paused=false}
  else{
   if(!plan.crew||stroke)return;
   job=startDig(site.soil,plan);phase='work';
   job.paused=false;
  }
  dirty=true;update();
 };
 function tick(dt){
  const changed=dirty;dirty=false;
  if(phase!=='work'||job.paused)return changed;
  let left=dt*speeds[speed];
  while(left>0&&!job.done){
   const delta=Math.min(.12,left);
   job.advance(delta);left-=delta;
  }
  site.pose(job.machine,job.done?[]:job.workers);
  if(job.done)phase='done';
  update();return true;
 }
 function draw(g,dims){
  handle=drawPlan(g,dims,site,screen,{plan,cells,edges,phase,stroke,job});
 }
 return {stroke:brush,reset,clear,draw,tick,bound,bounds,detach(){},tap(){return true}};
}
