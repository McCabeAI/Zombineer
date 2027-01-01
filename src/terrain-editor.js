import {actors} from './driver.js';
import {RISE,RUN,clamp,worldAt} from './camera.js';
import {feet,pounds} from './units.js';
import {x,z,bounds} from './dig-site.js';
import {ridge,speeds} from './worksite.js';
import {ridgeDozer} from './ridge-dozer.js';
import {depths,cellsFor,paint,planDig,outline} from './earthwork.js';
import {levels,planRaise,rehearse} from './raise.js';
import {planRamp,LANDING,place} from './ramp.js';
import {dozerEffects} from './dozer-effects.js';
import {smoothPass} from './grading.js';
import {bankTarget} from './bank.js';
import {drawPlan} from './terrain-overlay.js';

const el=id=>document.getElementById('earth-'+id);
const duration=m=>m<60?Math.ceil(m)+' min':(m/60).toFixed(1)+' h';
export function terrainEditor({view,camera,screen,invalidate}){
 const hud=document.getElementById('terrain-hud'),leave=document.getElementById('leave-drive');
 const kit=el('kit'),run=el('run'),clearButton=el('clear'),undoButton=el('undo'),bar=el('progress');
 let site,phase,cells,edges,bank,ramp,stroke,handle,plan,job,mode,ft,high,notice,dirty,asking=false;
 // Raise keeps its own marks, so the eraser works on either kind.
 let raising=false,steep=false,slope=null,trial=null;
 // A ramp is one line, from its low end to its high end.
 let sloping=false,way=null,incline=null,following=false;
 const effects=dozerEffects();
 let undo=[],choices=[];
 function focus(){
  if(phase==='work'&&plan.ramp)following=true;
  const {w,h}=view(),short=h<=540;
  const top=short?55:98,bottom=short?120:phase==='work'&&plan.ramp?140:235;
  if(plan?.ramp){
   // Close enough to watch the blade, with the whole lane in view to plan it.
   const wide=phase==='work'?12.5:17.5,zoom=Math.max(10,Math.min(48,w/wide,(h-top-bottom)/9)),p=phase==='work'?watch():{x:x+3.4,z:z+5.2};
   return camera().frame({x:p.x,z:p.z+(bottom-top)/(2*zoom*RISE),zoom});
  }
  const zoom=Math.max(10,Math.min(48,w/17.4,(h-top-bottom)/10.4));
  camera().frame({x,z:z+(bottom-top)/(2*zoom*RISE),zoom});
 }
 // End on what was built, close up.
 function showRamp(){
  const {w,h}=view(),p=place(plan.ramp,plan.ramp.run/2),zoom=Math.max(10,Math.min(48,w/14.5,(h-200)/8));
  following=false;camera().frame({x:x+p.x+2.2,z:z+p.z+1+(h<=540?30:45)/(zoom*RISE),zoom});
 }
 // Between the machine and the ramp it is building.
 function watch(){
  const r=plan.ramp,m=place(r,r.run/2),p=ridgeDozer.pose??{x:x+6.5,z:z+10.6},d=Math.hypot(p.x-x-m.x,p.z-z-m.z),k=Math.min(.45,2.6/(d||1));
  return {x:p.x+(m.x+x-p.x)*k,z:p.z+(m.z+z-p.z)*k};
 }
 function bound(cam,w,h){
  return {x:clamp(cam.x,x-32,x+12),z:clamp(cam.z,z-14,z+14),
   zoom:clamp(cam.zoom,Math.min(w/52,h/26),Math.max(62,w/11))};
 }
 function update(){
  const planning=phase==='plan',working=phase==='work';
  const value=(id,s)=>{if(el(id).textContent!==s)el(id).textContent=s};
  if(hud.dataset.phase!==phase)hud.dataset.phase=phase;
  let message,info;
  // A character has it. Stop the job to take it over.
  const drive=el('drive');drive.disabled=ridgeDozer.busy;value('drive',ridgeDozer.busy?'Crew is driving':'Drive bulldozer');
  if(asking){
   message=asking==='ramp'?'Clear the digging here first?':'Delete all the digging here?';info=(asking==='ramp'?'The ramp test needs flat ground. ':'')+'Every cut and pile at Iron Ridge goes back to flat ground.';
   run.disabled=clearButton.disabled=false;
   value('run','Delete digs');value('clear','Keep them');
   bar.hidden=el('speed').hidden=true;
   value('message',message);value('info',info);return;
  }
  if(planning){
   const area=Math.round(cells.size*feet(site.soil.step)**2);
   message=notice||(plan.crew?area+' ft²  ·  '+pounds(plan.kg)+'  ·  '+duration(plan.crew.minutes):plan.error);
   info=plan.crew?'Tools: '+plan.crew.name.toLowerCase().replace('hands','bare hands')+'  ·  '+plan.crew.workers+(plan.crew.workers===1?' operator':' workers')+'  ·  Drag the green pile':
    cells.size?'Change the depth or edit your marks.':'Drag to mark a cut. Use two fingers to pan.';
   if(raising&&sloping){
    if(!way){message=notice||'Drag from a mound to where the top should be';info='The bulldozer pushes the mound into a ramp.'}
    else if(plan.checking){message='Working out the job…';info='Trying it on a copy of the ground'}
    else if(plan.crew){message=ft+' ft ramp  ·  '+pounds(plan.total)+'  ·  '+duration(plan.crew.minutes);info='Tools: bulldozer  ·  1 operator  ·  Uses this mound'}
    else{message=plan.short?'Needs '+pounds(plan.short)+' more dirt':plan.error;info=plan.short?'Choose a lower ramp, or aim at a bigger mound.':'Drag from a mound to where the top should be.'}
   }else if(raising){
    if(!cells.size){message=notice||'Drag where the ground should go up';info=ft?'The crew finds the dirt. Level fills a hole.':'Fills holes and ditches back to level ground.'}
    else if(plan.checking){message='Working out the job…';info=area+' ft²  ·  '+pounds(plan.total)+' of dirt'}
    else if(plan.crew){
     const {name,workers,touch}=plan.crew,other=plan.options.find(o=>o.name!==name);
     info='Tools: '+name.toLowerCase().replace('hands','bare hands')+(touch?', then excavator':plan.steep&&name!=='Hands'?', 2 hand tampers':'')+'  ·  '+workers+(workers===1?' operator':plan.steep?' people':' workers')+
      (other?'  ·  '+other.name+': '+duration(other.minutes):'');
    }
   }
   if(mode==='smooth'&&!cells.size){
    message=notice||'Drag across a step to smooth it';
    info='On flat ground drag downhill to '+ft+' ft.';
   }
   if(plan.crew&&plan.stackedKg)info=plan.crew.name+'  ·  '+pounds(plan.kg+plan.stackedKg)+' in combined pile';
   if(plan.error&&plan.to)info='Drag the red marker to another spot.';
   if(mode==='erase'&&!notice)info='Drag over the gold marks to erase.';
   const row=raising?levels:depths;
   choices.forEach((b,i)=>{
    const d=row[i],text=d?d+' ft':'Level';if(b.textContent!==text)b.textContent=text;
    b.style.setProperty('--cut',(5+d*2)+'px');b.setAttribute('aria-pressed',String(d===ft));
   });
   choices[0].parentNode.toggleAttribute('data-up',raising);
   choices[0].hidden=raising&&sloping;incline.hidden=!raising;incline.setAttribute('aria-pressed',String(sloping));
   slope.hidden=!raising||sloping;slope.disabled=!ft;slope.setAttribute('aria-pressed',String(steep&&!!ft));
   for(const id of ['dig','raise','smooth','erase'])el(id).setAttribute('aria-pressed',String(mode===id));
   undoButton.disabled=!undo.length;
   run.disabled=!plan.crew||!!stroke||!!plan.checking;
   clearButton.disabled=!cells.size&&site.soil.revision===0;
   value('run',raising?'Start work':plan.graded?'Start grade':'Start dig');value('clear',cells.size?'Clear':'Reset');
  }else{
   const done=phase==='done',pct=Math.min(.99,job.moved/plan.kg);
   message=!done&&job.testing?'Driving up it to test it':done?job.note||(job.stopped?'Work stopped':plan.raise?(plan.ramp?'Ramp built':plan.ft?(plan.steep?'Wall built':'Ground raised'):'Hole filled'):plan.graded?'Grade complete':'Dig complete'):job.stopped?'Finishing this load':(job.touching?'Excavator':plan.crew.name)+'  ·  '+(plan.ramp?plan.ft+' ft ramp':plan.raise?(plan.steep?'Steep '+plan.ft+' ft':plan.ft?'Raising '+plan.ft+' ft':'Filling'):plan.graded?'Grading':plan.ft+' ft')+'  ·  '+Math.floor(100*pct)+'%';
   info=done?pounds(job.moved)+' moved  ·  '+pounds(site.soil.looseKg)+' loose':
    ridge.boarding?'The operator is on the way':job.moved>=plan.kg?'Checking final '+(plan.raise?'height':'depth'):pounds(job.moved)+' of '+pounds(plan.kg)+'  ·  '+duration((1-pct)*plan.crew.minutes)+' left';
   bar.value=pct;
   run.disabled=!done&&job.stopped;
   clearButton.disabled=false;
   value('speed',speeds[ridge.speed]+'×');value('run',done?(plan.raise?'New job':'New dig'):'Stop');value('clear',done?'Reset':'Pause');
  }
  // Say so when a truck is part of it, and where the dirt comes from or goes.
  if(planning&&plan.crew&&plan.haul){
   const n=plan.haul.trips,{workers}=plan.crew;
   info='Tools: dump truck ('+n+(n===1?' load':' loads')+'), excavator'+(plan.raise?', shovels':'')+(plan.steep?', tampers':'')+'  ·  '+workers+' people';
  }
  if(working&&plan.haul&&job.waiting&&!ridge.boarding&&!job.paused&&!job.stopped)info='Waiting for the truck  ·  '+info;
  if(working&&ridge.held>20&&!job.paused&&!job.stopped)info=ridgeDozer.here?'Something is in the way. Try moving the bulldozer.':'Waiting for room to work  ·  '+info;
  if(planning&&plan.crew?.minutes>=480&&!notice)message='Long job  ·  '+duration(plan.crew.minutes)+'  ·  '+pounds(plan.kg);
  if(working&&job.paused){message='Paused';value('clear','Resume')}
  if(!ridge.saving&&(phase==='done'||planning&&site.soil.revision>0&&!cells.size))info='This preview can’t save. Work here is lost when you close it.';
  value('place',ridge.saving?'IRON RIDGE':'PREVIEW · NOT SAVED');
  bar.hidden=el('speed').hidden=!working;
  value('message',message);value('info',info);
 }
 const truck=(p,way)=>ridge.haulFor(p,way,ridgeDozer.spot);
 function refresh(note=''){
  dirty=true;notice=note;asking=false;
  edges=outline(cells,site.soil.step);
  trial=null;
  if(raising&&sloping){
   plan=way?planRamp(site.soil,way.a,way.b,ft,kit.value,ridge.rig.yard):{raise:true,level:ft*.3048,points:[],kg:0,error:'Draw a ramp'};
   if(!plan.error&&plan.points.some(p=>ridgeDozer.overlaps(p)))Object.assign(plan,{error:'The bulldozer is parked there. Move it first.',checking:false});
   cells=cellsFor(plan.points,site.soil.step);edges=outline(cells,site.soil.step);
   return update();
  }
  if(raising){
   // Under the finger only the marks move. The crew plans once it lifts.
   if(stroke){
    if(stroke.moving)plan={...plan,to:bank,error:'',crew:null,source:{...plan.source,pits:[{...plan.source.pits[0],...bank}]}};
    else plan={raise:true,level:ft*.3048,points:[],kg:0,error:'Lift your finger when it’s right'};
    return update();
   }
   plan=planRaise(site.soil,cells,ft,bank,kit.value,p=>ridgeDozer.here&&ridgeDozer.overlaps(p),steep,truck);
   if(!plan.error&&plan.points.some(p=>ridgeDozer.overlaps(p)))Object.assign(plan,{error:'The bulldozer is parked there. Move it first.',crew:null});
   return update();
  }
  plan=planDig(site.soil,cells,ft,bank,kit.value,truck);
  // Nobody digs under a parked machine or buries it.
  if(!plan.error&&(plan.points.some(p=>ridgeDozer.overlaps(p))||ridgeDozer.overlaps(plan.to,plan.radius*.8)))
   Object.assign(plan,{error:'Move the bulldozer or the pile first.',crew:null});
  update();
 }
 function newDig(){
  phase='plan';ridge.job=ridge.plan=null;job=stroke=bank=ramp=handle=way=null;sloping=following=false;
  mode=raising?'raise':'dig';cells=new Map();undo=[];refresh();
 }
 // Pick up whatever the crew is doing, or did while nobody was looking.
 function open(){
  asking=false;
  if(!choices.length){
   const row=hud.querySelector('.earth-depths');
   choices=depths.map((_,i)=>{
    const b=document.createElement('button');
    b.onclick=()=>{
     const d=(raising?levels:depths)[i];
     if(mode!=='smooth')mode=raising?'raise':'dig';
     if(mode==='smooth'&&ramp?.base){
      const {a,b,base}=ramp;
      const revised=new Map(base);
      const next=smoothPass(site.soil,revised,a,b,d);
      if(next.error)return refresh(next.error);
      cells=revised;ramp={...next,base};
     }
     ft=d;
     refresh();
    };
    row.append(b);return b;
   });
   slope=document.createElement('button');slope.className='earth-steep';slope.textContent='Steep';
   slope.onclick=()=>{steep=!steep;mode='raise';refresh(steep?'Packed hard so the sides stand up':'Loose dirt with sloping sides')};
   row.append(slope);
   incline=document.createElement('button');incline.className='earth-steep';incline.textContent='Ramp';
   incline.onclick=()=>{undo.push(remember());sloping=!sloping;way=null;cells=new Map();bank=null;mode='raise';if(sloping&&!ft)ft=2;refresh()};
   row.append(incline);
  }
  hud.hidden=false;leave.textContent='Exit editor ×';
  actors.moved.clear();actors.person=null;
  site=actors.dig=ridge.site;
  ft=3;high=1;raising=steep=sloping=false;way=null;trial=null;effects.reset();kit.value='all';
  if(ridge.job){
   ({job,plan}=ridge);phase=job.done?'done':'work';ft=plan.ft;raising=!!plan.raise;steep=!!plan.steep;sloping=!!plan.ramp;following=sloping&&phase==='work';
   mode='dig';undo=[];stroke=bank=ramp=handle=null;notice='';dirty=true;
   cells=cellsFor(plan.points.filter(p=>!(p.top<plan.level)),site.soil.step);
   edges=outline(cells,site.soil.step);update();
  }else newDig();
  invalidate();focus();
 }
 // A mound beside the excavator and a small ramp already drawn from it.
 function demo(){
  if(ridge.job&&!ridge.job.done)return;
  if(ridge.soil.revision&&ridge.soil.revision!==mounded){if(phase!=='plan')newDig();asking='ramp';return update()}
  stage();
 }
 let mounded=-1;
 function stage(){
  newDig();
  const at={x:5.4,z:6};
  if(ridge.soil.revision!==mounded){if(!ridge.mound(18500,{x:3.4,z:6},{x:7.4,z:6}))return refresh('The spoil heap is too small');mounded=ridge.soil.revision}
  ridgeDozer.park();ridge.setSpeed(0);
  if(!raising)swapKind(true);
  steep=false;sloping=true;mode='raise';ft=3;way={a:at,b:{x:-2.4,z:6}};refresh();focus();invalidate();
 }
 function reset(){
  ridge.reset();asking=false;
  site=actors.dig=ridge.site;
  newDig();invalidate();
 }
 function clear(){
  hud.hidden=true;leave.textContent='Exit test ×';
  asking=false;site=stroke=job=plan=handle=cells=edges=ramp=trial=null;undo=[];phase=null;
 }
 const remember=()=>({cells:new Map(cells),bank,ramp,raising,sloping,way});
 // Digging and raising are different jobs, so the marks start over.
 function swapKind(up){raising=up;[ft,high]=[high,ft]}
 function restore(previous){
  cells=previous.cells;bank=previous.bank;ramp=previous.ramp;sloping=previous.sloping;way=previous.way;
  if(previous.raising!==raising)swapKind(previous.raising);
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
   bank=raising?{x:p.x+stroke.dx,z:p.z+stroke.dz}:bankTarget(site.soil,{x:p.x+stroke.dx,z:p.z+stroke.dz});
   stroke.changed=true;
  }else if(stroke.smoothing){
   // Each move replaces the draft segment. Only finger-up commits it.
   const base=stroke.before.cells;
   cells=new Map(base);
   const result=smoothPass(site.soil,cells,stroke.first,p,ft);
   stroke.changed=!!result.changed;
   stroke.note=result.error||(!result.changed?'This pass is already smooth':'');
   ramp=result.changed?{...result,base}:stroke.before.ramp;
  }else if(stroke.ramping){
   if(Math.hypot(p.x-stroke.first.x,p.z-stroke.first.z)>1){way={a:stroke.first,b:p};stroke.changed=true}
  }else{
   stroke.changed=paint(cells,stroke.last,p,site.soil.step,stroke.erase)||stroke.changed;
   if(stroke.changed)ramp=null;
  }
  stroke.last=p;refresh(stroke.note);
 }
 const brush={
  begin(u,v){
   if(phase!=='plan'||asking)return false;
   const p=point(u,v);
   if(raising&&sloping&&mode==='erase'){undo.push(remember());way=null;refresh();return false}
   const moving=mode!=='erase'&&handle&&plan.to&&(Math.hypot(u-handle.x,v-handle.y)<=24||
    (Math.abs(u-handle.cx)<=handle.width/2+5&&Math.abs(v-handle.cy)<=19));
   stroke={before:remember(),moving,erase:mode==='erase',smoothing:mode==='smooth',ramping:raising&&sloping,first:p,last:p};
   if(moving){
    const lift=Math.max(0,site.soil.height(plan.to.x,plan.to.z));
    stroke.dx=plan.to.x-p.x;stroke.dz=plan.to.z-lift*RUN/RISE-p.z;
   }
   move(u,v);
   return true;
  },
  move,
  end(u,v){
   if(!stroke)return;
   move(u,v);
   const {changed,moving,before,note}=stroke;
   stroke=null;
   if(!changed){
    restore(before);if(moving)return refresh();if(raising&&sloping)return refresh('Drag from a mound to where the top should be');return refresh(note||(mode==='erase'?'Drag over the gold marks':'Stay between the dashed rings'));
   }
   refresh();
   if(moving&&plan.error){
    const error=plan.error;
    restore(before);return refresh(error);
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
 for(const tool of ['dig','raise','smooth','erase'])el(tool).onclick=()=>{
  if(tool!=='erase'&&raising!==(tool==='raise')){
   if(cells.size){undo.push(remember());if(undo.length>32)undo.shift()}
   cells=new Map();bank=ramp=way=null;sloping=false;swapKind(!raising);
  }
  mode=tool;refresh();
 };
 kit.onchange=()=>refresh();
 clearButton.onclick=()=>{
  if(asking){asking=false;update();return}
  if(phase==='work'){ridge.pause();update();return}
  if(phase==='plan'&&cells.size){
   undo.push(remember());if(undo.length>32)undo.shift();
   cells=new Map();bank=ramp=way=null;mode=raising?'raise':'dig';refresh();return;
  }
  asking='reset';update();
 };
 el('speed').onclick=()=>{ridge.setSpeed((ridge.speed+1)%speeds.length);update()};
 run.onclick=()=>{
  if(asking==='ramp'){reset();return stage()}
  if(asking)return reset();
  if(phase==='done')return newDig();
  if(phase==='work')ridge.stop();
  else{
   if(!plan.crew||stroke||plan.checking)return;
   plan.ft=ft;ridge.begin(plan);job=ridge.job;phase='work';if(plan.ramp){effects.reset();focus()}
  }
  dirty=true;update();
 };
 function tick(dt){
  const changed=dirty;dirty=false;
  // Rehearse the job a little each frame, so the phone never stalls on it.
  if(phase==='plan'&&plan.checking&&!stroke&&!asking){
   trial??=rehearse(site.soil,plan,ridgeDozer.spot??ridge.rig.yard.home,ridge.rig.yard);
   const since=performance.now();
   while(performance.now()-since<9)if(trial.advance(1)){trial=null;update();break}
   return true;
  }
  const p=ridgeDozer.pose,marks=!!plan?.ramp&&!!p&&phase!=='plan'&&effects.step(p,dt);
  if(following&&phase==='work'){
   const {cam,h}=view(),q=watch(),short=h<=540,k=1-Math.exp(-dt*1.6);
   camera().follow({x:cam.x+(q.x-cam.x)*k,z:cam.z+(q.z+(short?65:42)/(2*cam.zoom*RISE)-cam.z)*k,zoom:cam.zoom});
  }
  if(phase!=='work'||job.paused)return changed||marks;
  if(job.done){phase='done';if(plan.ramp&&following)showRamp()}
  update();return true;
 }
 function draw(g,dims){
  if(plan?.ramp&&phase!=='plan')effects.draw(g,(q,h=0)=>screen(q,dims,h+site.soil.height(q.x-x,q.z-z)),dims.cam.zoom);
  handle=drawPlan(g,dims,site,screen,{raising,plan,cells,edges,phase,stroke,job,ramp});
 }
 return {stroke:brush,open,say:refresh,reset,clear,draw,tick,bound,bounds,demo,detach(){following=false},tap(){return true}};
}
