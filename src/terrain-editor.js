import {actors} from './driver.js';
import {RISE,RUN,clamp,worldAt} from './camera.js';
import {feet,pounds} from './units.js';
import {x,z,bounds} from './dig-site.js';
import {ridge,speeds} from './worksite.js';
import {ridgeDozer} from './ridge-dozer.js';
import {depths,cellsFor,paint,outline} from './earthwork.js';
import {levels,rehearse} from './raise.js';
import {planShape,smooth} from './shape.js';
import {place} from './ramp.js';
import {dozerEffects} from './dozer-effects.js';
import {bankTarget} from './bank.js';
import {armClear} from './solids.js';
import {drawPlan} from './terrain-overlay.js';
import {sites,crew} from './sites.js';
import {REACH_MAX,REACH_MIN} from './soil.js';

const el=id=>document.getElementById('earth-'+id);
const tools=['raise','lower','smooth','erase'];
// What happened to the ground. What it makes is the player's business.
const did=p=>p.cuts||p.sloped?'shaped':!p.raise?'lowered':p.level?'raised':'levelled';
const doing=p=>({shaped:'Shaping',lowered:'Lowering',raised:'Raising',levelled:'Levelling'})[did(p)];
// Every tool the job takes.
function toolsFor(p){
 const {name,touch}=p.crew,list=[name.toLowerCase().replace('hands','bare hands')];
 if(touch)list.push('excavator');if(p.haul&&p.raise)list.push('shovels');
 if(p.finish)list.push('bulldozer');
 return list;
}
const marksOf=p=>cellsFor([...p.points,...p.cuts??[]].map(q=>({...q,top:q.top??(p.raise?p.level:-(q.grade??p.depth))})),.25);
// What keeps the excavator away from a drawing.
const KEPT={
 camp:'The excavator can’t work between the houses.',
 stand:'The excavator has nowhere to stand here.',
 dirt:'No room here for the excavator to pile the dirt.',
 truck:'No room here to pile the dirt or for the dump truck to take it.',
};
const duration=m=>m<60?Math.ceil(m)+'\u00a0min':(m/60).toFixed(1)+'\u00a0h';
export function terrainEditor({view,camera,screen,invalidate}){
 // `wide` is a drawing away from the machines at Iron Ridge, on any ground.
 let wide=false,stations=[],look=null,back=null;
 // Where the digging itself happens. Trees may have to come down first.
 const digs=()=>stations.filter(s=>!s.clear);
 const home=()=>Math.hypot(site.x-x,site.z-z)<1;
 const hud=document.getElementById('terrain-hud'),leave=document.getElementById('leave-drive');
 const WIDEST=60,kit=el('kit'),run=el('run'),clearButton=el('clear'),undoButton=el('undo'),bar=el('progress');
 let site,phase,cells,edges,bank,stroke,handle,plan,job,mode,notice,dirty,asking=false,trial=null,following=false,blocked=false;
 // Each tool remembers its own height. Every mark carries the height it was
 // drawn at, so one job can hold any mix of them.
 const size={raise:3,lower:3};
 // The smoothing strokes in the plan, which the crew may be able to drive up.
 let slopes=[],hint=null;
 const effects=dozerEffects();
 let undo=[],choices=[],seen=false,closing=false;
 const slope=()=>plan?.ramp??(job?.finishing?plan.finish:null);
 // The bulldozer covers a lot of ground, so the camera goes along with it.
 // With both machines at work it stays back far enough to show the two.
 const both=()=>phase==='work'&&!!plan?.single&&!!job?.dozer;
 const dozing=()=>phase==='work'&&!both()&&(!!slope()||!!job?.dozer);
 // Close enough to watch the blade.
 const near=()=>{const {w,h}=view();return Math.max(10,Math.min(48,w/12.5,(h-(h<=540?175:238))/9))};
 function focus(){
  closing=false;
  if(dozing()||phase==='work'&&job.touching)following=true;
  const {w,h}=view(),short=h<=540;
  const top=short?55:98,bottom=short?120:dozing()?140:235;
  if(dozing()){
   const zoom=near(),p=watch();
   return camera().frame({x:p.x,z:p.z+(bottom-top)/(2*zoom*RISE),zoom});
  }
  const zoom=Math.max(10,Math.min(48,w/17.4,(h-top-bottom)/10.4));
  if(wide&&phase==='plan'&&!cells.size){const {cam}=view();return camera().frame({x:cam.x,z:cam.z,zoom:Math.max(cam.zoom,zoom*.8)})}
  if(wide&&digs().length>1){
   const all=stations.flatMap(s=>s.marks),a=Math.min(...all.map(p=>p.x)),b=Math.max(...all.map(p=>p.x)),c=Math.min(...all.map(p=>p.z)),d=Math.max(...all.map(p=>p.z));
   const fit=Math.max(6,Math.min(zoom,w/(b-a+10),(h-top-bottom)/((d-c+10)*RISE)));
   return camera().frame({x:(a+b)/2,z:(c+d)/2+(bottom-top)/(2*fit*RISE),zoom:fit});
  }
  camera().frame({x:site.x,z:site.z+(bottom-top)/(2*zoom*RISE),zoom});
 }
 // End on what was built, close up.
 function showSlope(){
  const r=plan.ramp??plan.finish,{w,h}=view(),p=place(r,r.run/2),zoom=Math.max(10,Math.min(48,w/14.5,(h-200)/8));
  following=false;camera().frame({x:x+p.x+2.2,z:z+p.z+1+(h<=540?30:45)/(zoom*RISE),zoom});
 }
 // Between the machine and the ramp it is building.
 function watch(){
  const r=slope(),m=r?place(r,r.run/2):plan.center,p=ridgeDozer.pose??{x:x+6.5,z:z+10.6},d=Math.hypot(p.x-x-m.x,p.z-z-m.z),k=Math.min(.45,2.6/(d||1));
  return {x:p.x+(m.x+x-p.x)*k,z:p.z+(m.z+z-p.z)*k};
 }
 function bound(cam,w,h){
  if(wide||phase==='plan')return {...cam,zoom:clamp(cam.zoom,Math.max(w/180,h/130),Math.max(62,w/11))};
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
   message='Undo all the work here?';info=wide?'Every cut and pile from this job goes back to how it was.':'Every cut and pile at Iron Ridge goes back to flat ground.';
   run.disabled=clearButton.disabled=false;
   value('run','Flatten it');value('clear','Keep it');
   bar.hidden=el('speed').hidden=true;
   value('message',message);value('info',info);return;
  }
  if(planning){
   const area=Math.round(cells.size*feet(site.soil.step)**2);
   const crew=plan.crew,names=crew?toolsFor(plan):[];
   message=notice||(stroke?'Lift your finger when it’s right':plan.checking||look?'Working out the job…':crew?area+' ft²  ·  '+pounds(plan.kg)+'  ·  '+duration(crew.minutes+(plan.travel??0)):cells.size?plan.error:
    mode==='smooth'?'Drag from one height to another':mode==='erase'?'Nothing marked yet':size[mode]?'Drag where the ground should go '+(mode==='raise'?'up':'down'):'Drag where the ground should be level');
   info=crew&&!plan.checking&&!look?'Tools: '+names.join(', ')+'  ·  '+crew.workers+(crew.workers===1?' person':' people'):
    cells.size?'You can raise, lower and smooth in the same plan.':mode==='smooth'?'High ground comes down, low ground fills in, and it ends as one even slope.':
    'Use two fingers to pan.';
   if(plan.haul&&crew)info='Tools: dump truck ('+plan.haul.trips+(plan.haul.trips===1?' load':' loads')+'), '+names.join(', ')+'  ·  '+crew.workers+' people';
   if(crew&&plan.travel){
    const loads=plan.loads??plan.haul?.trips;
    info='Tools: excavator, '+duration(plan.travel)+' to drive over'+(loads?'  ·  Dump truck, '+loads+(loads===1?' load':' loads')+'  ·  '+crew.workers+' people':'  ·  1 person');
   }
   // Why it is going to be shovels, and what that costs.
   const {kept}=sites;
   if(crew&&wide&&kept&&!plan.travel&&!plan.checking&&!look&&!plan.clearing)info=KEPT[kept.why]+' By hand adds '+duration(Math.max(1,crew.minutes-kept.minutes))+'  ·  '+crew.workers+(crew.workers===1?' person':' people');
   // What stands in the way, who deals with it and what that costs.
   if(crew&&plan.clearing){const {trees,by,minutes}=plan.clearing,one=trees.length===1;info=trees.length+(one?' tree':' trees')+' in the way. '+(by==='dozer'?'The bulldozer clears '+(one?'it':'them'):by==='arm'?'The excavator pushes '+(one?'it':'them')+' over':'People cut '+(one?'it':'them')+' down')+' first, which adds '+duration(minutes)+(plan.travel?'  ·  Excavator '+duration(plan.travel)+' away':'')}
   if(plan.error&&plan.to)info='Drag the red marker to another spot.';
   if(blocked&&crew)info='A wreck is in the excavator’s way. '+info;
   if(mode==='erase'&&cells.size&&!notice)info='Drag over the marks to erase them.';
   const row=mode==='raise'?levels:depths;
   choices.forEach((b,i)=>{
    const d=row[i],text=d?d+' ft':'Level';if(b.textContent!==text)b.textContent=text;
    b.style.setProperty('--cut',(5+d*2)+'px');b.setAttribute('aria-pressed',String(d===size[mode]));
   });
   choices[0].parentNode.toggleAttribute('data-up',mode==='raise');
   // Smooth and Erase have no height to choose.
   hint.hidden=!!size[mode]||size[mode]===0;for(const b of choices)b.hidden=!hint.hidden;
   const words=mode==='smooth'?'Slopes from where you start to where you stop':'Takes marks away. The ground stays as it is.';if(hint.textContent!==words)hint.textContent=words;
   for(const id of tools)el(id).setAttribute('aria-pressed',String(mode===id));
   undoButton.disabled=!undo.length;
   run.disabled=!plan.crew||!!stroke||!!plan.checking||!!look;
   clearButton.disabled=!cells.size&&(wide||site.soil.revision===0);
   value('run','Start work');value('clear',cells.size?'Clear':'Reset');
  }else{
   const done=phase==='done',pct=Math.min(.99,job.progress??job.moved/plan.kg);
   message=!done&&job.testing?'Driving over it to test it':done?job.note||(job.stopped?'Work stopped':'Ground '+did(plan)):job.stopped?'Finishing this load':(both()?'Both machines':job.finishing||job.dozer?'Bulldozer':job.touching?'Excavator':plan.crew.name)+'  ·  '+(job.finishing?'Smoothing':job.tidying?'Tidying up':doing(plan))+'  ·  '+Math.floor(100*pct)+'%';
   info=done?pounds(job.moved)+' moved  ·  '+pounds(site.soil.looseKg)+' loose':
    crew.boarding?'The operator is on the way':job.moved>=plan.kg?'Checking the height':pounds(job.moved)+' of '+pounds(plan.kg)+'  ·  '+duration(crew.minutesLeft)+' left'+(crew.present?'  ·  '+crew.present+(crew.present===1?' person':' people'):'');
   const felling=!done&&job.clearing;
   if(felling){message=job.stopped?'Finishing this tree':(felling.by==='arm'?'Excavator':crew.coming==='bulldozer'||felling.wheel!=='none'?'Bulldozer':'Axes')+'  ·  Clearing trees  ·  '+felling.cleared+' of '+felling.total;info=duration(crew.minutesLeft)+' left, digging included'+(crew.present?'  ·  '+crew.present+(crew.present===1?' person':' people'):'')}
   bar.value=pct;
   run.disabled=!done&&job.stopped;
   clearButton.disabled=false;
   value('run',done?'New job':'Stop');value('clear',done?'Reset':'Pause');
  }
  if(working&&plan.haul&&job.waiting&&!crew.boarding&&!job.paused&&!job.stopped)info='Waiting for the truck  ·  '+info;
  if(working&&crew.held>20&&!job.paused&&!job.stopped)info=ridgeDozer.here?'Something is in the way. Try moving the bulldozer.':'Waiting for room to work  ·  '+info;
  if(planning&&plan.crew?.minutes>=480&&!notice&&!plan.checking&&!look)message='Long job  ·  '+duration(plan.crew.minutes)+'  ·  '+pounds(plan.kg);
  // The town's list decides who comes, and when.
  if(working&&crew.people!==undefined&&!crew.present&&!job.stopped)info=crew.sent||'Waiting for someone to be free. Open Work to send someone.';
  if(working&&crew.fetching&&!job.stopped&&!job.paused)info=(crew.sent?crew.sent.split(' ')[0]+' is driving':'Waiting for someone to drive')+' the '+crew.coming+' over'+(crew.sent&&crew.driveLeft?'  ·  '+duration(crew.driveLeft)+' away':'');
  if(working&&job.paused){message='Paused';value('clear','Resume')}
  if(!planning&&crew.pickup.trapped&&crew.pickup.ours)info='The pickup can’t get out  ·  '+info;
  if(!crew.saving&&(phase==='done'||planning&&site.soil.revision>0&&!cells.size))info='This preview can’t save. Work here is lost when you close it.';
  value('place',!crew.saving?'PREVIEW · NOT SAVED':!wide?'IRON RIDGE':Math.hypot(site.x,site.z)<150?'CAMP':'OPEN GROUND');
  // Water goes on filling and draining after the work, so time can still be sped up.
  bar.hidden=!working;el('speed').hidden=!working&&!flowing();value('speed',speeds[crew.speed]+'×');
  value('message',message);value('info',info);
 }
 const truck=(p,way)=>ridge.haulFor(p,way,ridgeDozer.spot);
 const flowing=()=>!crew.water.asleep&&site.soil.revision>0&&(phase==='done'||phase==='plan'&&!cells.size);
 function refresh(note=''){
  dirty=true;notice=note;asking=false;
  edges=outline(cells,site.soil.step);
  trial=look=back=null;
  // Under the finger only the marks move. The crew plans once it lifts.
  if(stroke){
   if(stroke.moving)plan={...plan,to:bank,error:'',crew:null};
   else plan={points:[],kg:0,error:''};
   return update();
  }
  if(wide)return survey();
  const wrecks=ridgeDozer.wrecks.wrecks.solids,past=p=>armClear(p,wrecks),shape=(tools,busy)=>planShape(site.soil,cells,{bank,tools,busy:p=>ridgeDozer.here&&ridgeDozer.overlaps(p)||ridgeDozer.wrecks.overlaps(p)||busy&&!past(p),truck,slopes,yard:ridge.rig?.yard});
  plan=shape(kit.value,wrecks.length>0&&kit.value==='all');
  // Where a wreck keeps the excavator's arm out, people with shovels still fit.
  const shut=p=>p.crew&&!['Shovels','Hands'].includes(p.crew.name)&&[...p.points,...p.cuts??[],...p.to&&!p.haul?[p.to]:[]].some(q=>!past(q));
  blocked=wrecks.length>0&&shut(plan);if(blocked)plan=shape('shovels');
  // Nobody digs under a parked machine or buries it.
  const covered=by=>[...plan.points,...plan.cuts??[]].some(p=>by.overlaps(p))||!plan.even&&!plan.source?.pits.length&&plan.to&&by.overlaps(plan.to,plan.radius*.8);
  const why=plan.error?'':covered(ridgeDozer)?'The bulldozer is in the way. Move it first.':covered(ridgeDozer.wrecks)?'A wreck is in the way.':'';
  if(why)Object.assign(plan,{error:why,crew:null,checking:false});
  update();
 }
 // Away from the machines: what people can do there with what they carry.
 function survey(){
  stations=[];plan={points:[],kg:0,error:''};look=search();think(9);update();
 }
 // A little in every frame. The plan is only whole once this is done.
 function* search(){
  stations=yield* sites.surveying(cells,site);yield* quote();
  // A pile dragged to where it can't go returns to where it was.
  if(back&&plan.error){const old=back;undo=undo.filter(u=>u!==old);return restore(old,plan.error)}
  if(kit.value!=='all'||!stations.length)return;
  // Would the excavator be done sooner, even if it has to be driven over?
  const rig=yield* sites.machine(cells,site,{bank,slopes});
  if(rig){stations=rig;yield* quote()}
 }
 function think(ms){
  const since=performance.now(),mine=look;
  // Anything new on the ground starts another search in place of this one.
  while(look===mine&&performance.now()-since<ms)if(mine.next().done&&look===mine)look=null;
 }
 function* quote(){
  const list=digs(),one=list.length===1,machine=list[0]?.rig,tools=kit.value==='hands'?'hands':machine?'digger':'shovels';
  if(one)settleAt(list[0]);
  plan=stations.length?yield* sites.quoting(stations,{tools,...one&&{bank,slopes}}):{points:[],kg:0,error:''};
  if(machine&&plan.crew)plan.travel=list[0].travel;
  blocked=false;update();
 }
 // Measure the drawing from the middle of the work.
 function settleAt(st){
  const dx=site.x-st.x,dz=site.z-st.z;if(!dx&&!dz)return;
  const shift=p=>p&&{...p,x:p.x+dx,z:p.z+dz};
  cells=cellsFor([...cells.values()].map(shift),site.soil.step);
  slopes=slopes.map(s=>({...s,a:shift(s.a),b:shift(s.b)}));bank=shift(bank);
  site=sites.sketch(st);edges=outline(cells,site.soil.step);
 }
 // The ground under the finger decides whose drawing this is.
 function choose(u,v){
  const {w,h,cam}=view(),p=worldAt(cam,u,v,w,h);
  if(Math.hypot(p.x-x,p.z-z)<9.3){if(wide){wide=false;site=actors.dig=ridge.site;ridgeDozer.park()}return}
  wide=true;site=sites.sketch(p);
 }
 // Every mark of the job in hand, about the worksite the crew is at now.
 const marked=()=>sites.project?cellsFor(sites.project.stations.flatMap(s=>s.marks).map(p=>({x:p.x-site.x,z:p.z-site.z,top:p.top})),.25):plan?.points?marksOf(plan):new Map();
 function newDig(){
  phase='plan';crew.clear();stations=[];job=stroke=bank=handle=null;following=false;slopes=[];
  if(!(mode in size))mode='raise';cells=new Map();undo=[];refresh();
 }
 // Pick up whatever the crew is doing, or did while nobody was looking.
 function open(){
  asking=false;
  if(!choices.length){
   const row=hud.querySelector('.earth-depths');
   choices=depths.map((_,i)=>{
    const b=document.createElement('button');
    b.onclick=()=>{size[mode]=(mode==='raise'?levels:depths)[i];refresh()};
    row.append(b);return b;
   });
   hint=document.createElement('span');hint.className='earth-hint';row.append(hint);
  }
  hud.hidden=false;leave.textContent='Exit editor ×';upright=tall();
  const {cam,w,h}=view(),busy=!!crew.job;
  wide=busy?crew.away:Math.hypot(cam.x-x,cam.z-z)>24||cam.zoom<w/180;
  // It is part of the crew's kit, so it stands here from the start.
  ridgeDozer.ready.then(()=>{if(!ridge.job&&!wide){ridgeDozer.park();dirty=true}});
  actors.moved.clear();actors.person=null;
  actors.dig=ridge.site;
  // From high up there is no telling where to dig. Start at Camp.
  const far=cam.zoom<.6,spot=far?{x:0,z:0}:cam;
  site=wide?busy?crew.site:sites.sketch(spot):ridge.site;
  if(wide&&far&&!busy)camera().frame({x:0,z:0,zoom:Math.max(10,Math.min(48,w/22))});
  mode='raise';Object.assign(size,{raise:3,lower:3});trial=null;slopes=[];effects.reset();kit.value='all';
  if(crew.job){
   ({job,plan}=crew);phase=job.done?'done':'work';following=!!slope()&&phase==='work';
   undo=[];stroke=bank=handle=null;notice='';dirty=true;
   cells=marked();edges=outline(cells,site.soil.step);update();
  }else newDig();
  invalidate();if(!far||busy)focus();
 }
 function reset(){
  asking=false;
  if(wide){sites.flatten((crew.last?.project?.stations??stations).filter(s=>!s.clear));site=sites.sketch(site)}
  else{ridge.reset();site=actors.dig=ridge.site}
  newDig();invalidate();
 }
 function clear(){
  hud.hidden=true;leave.textContent='Exit test ×';
  asking=false;site=stroke=job=plan=handle=cells=edges=trial=look=back=null;undo=[];phase=null;
 }
 const remember=()=>({cells:new Map(cells),bank,slopes,site,wide});
 function restore(previous,note=''){({cells,bank,slopes,site,wide}=previous);refresh(note)}
 function point(u,v){
  const {w,h,cam}=view(),p=worldAt(cam,u,v,w,h);
  return {x:p.x-site.x,z:p.z-site.z};
 }
 function move(u,v){
  if(!stroke)return;
  const p=point(u,v);
  if(stroke.moving){
   bank=plan.source?.pits.length?{x:p.x+stroke.dx,z:p.z+stroke.dz}:bankTarget(site.soil,{x:p.x+stroke.dx,z:p.z+stroke.dz});
   stroke.changed=true;
  }else if(stroke.smoothing){
   // Each move replaces the draft segment. Only finger-up commits it.
   const base=stroke.before.cells;
   cells=new Map(base);
   const result=smooth(site.soil,cells,stroke.first,p,wide?WIDEST:REACH_MAX);
   stroke.levels=result.error?null:[result.from,result.to];stroke.changed=!result.error;stroke.note=result.error;
   slopes=result.error?stroke.before.slopes:[...stroke.before.slopes,result];
  }else{
   const h=size[mode]*.3048,up=mode==='raise';
   stroke.changed=paint(cells,stroke.last,p,site.soil.step,stroke.erase,stroke.erase?undefined:up?h:-h,q=>site.soil.height(q.x,q.z),wide?0:REACH_MIN,wide?WIDEST:REACH_MAX,wide?site.soil.shut:null)||stroke.changed;
   if(!stroke.changed&&!stroke.erase)stroke.note=site.soil.height(p.x,p.z)*(up?1:-1)>=h-.01&&(wide||Math.hypot(p.x,p.z)<7.2)?up?'Already that high':'Already that deep':'';
  }
  stroke.last=p;refresh(stroke.note);
 }
 // Is the finger on the pile? The label, the dot and the green circle all
 // pick it up. Right beside a mark it goes on drawing instead.
 function grabs(u,v,p){
  if(!handle)return false;
  if(Math.abs(u-handle.cx)<=handle.width/2+5&&Math.abs(v-handle.cy)<=19||Math.hypot(u-handle.u,v-handle.v)<=28)return true;
  if(Math.hypot(u-handle.u,(v-handle.base)/RISE)>handle.r)return false;
  for(const q of cells.values())if(Math.hypot(q.x-p.x,q.z-p.z)<1.2)return false;
  return true;
 }
 const brush={
  begin(u,v){
   if(phase!=='plan'||asking)return false;
   if(!cells.size)choose(u,v);
   const p=point(u,v);
   const moving=!!plan.to&&grabs(u,v,p);
   stroke={before:remember(),moving,erase:mode==='erase',smoothing:mode==='smooth',first:p,last:p};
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
    return restore(before,moving?'':note||(mode==='erase'?'Drag over the marks':wide?'Something stands there':'Stay between the dashed rings'));
   }
   if(!cells.size){bank=null;slopes=[]}
   refresh();
   if(moving){if(plan.error)return restore(before,plan.error);if(look)back=before}
   undo.push(before);if(undo.length>32)undo.shift();
  },
  cancel(){
   if(!stroke)return;
   const {before}=stroke;stroke=null;restore(before);
  }
 };
 el('focus').onclick=focus;
 undoButton.onclick=()=>{if(undo.length)restore(undo.pop())};
 for(const tool of tools)el(tool).onclick=()=>{mode=tool;refresh()};
 kit.onchange=()=>refresh();
 clearButton.onclick=()=>{
  if(asking){asking=false;update();return}
  if(phase==='work'){crew.pause();update();return}
  if(phase==='plan'&&cells.size){
   undo.push(remember());if(undo.length>32)undo.shift();
   cells=new Map();bank=null;slopes=[];refresh();return;
  }
  asking='reset';update();
 };
 el('speed').onclick=()=>{crew.setSpeed((crew.speed+1)%speeds.length);update()};
 run.onclick=()=>{
  if(asking)return reset();
  if(phase==='done')return newDig();
  if(phase==='work')crew.stop();
  else{
   if(!plan.crew||stroke||plan.checking||look)return;
   plan.ft??=3;
   if(wide){
    const made=sites.begin({stations,plan,options:{tools:digs()[0].rig?'digger':plan.crew.name==='Hands'?'hands':'shovels',slopes:digs().length===1?slopes:[]},bank:digs().length===1?bank:null});
    if(!made){newDig();return refresh('On the list. The crew starts when it is free.')}
   }else{
    if(sites.busy)return refresh('The crew is busy at another dig.');
    sites.goHome();ridge.begin(plan,trial);
   }
   trial=null;job=crew.job;plan=crew.plan;phase='work';effects.reset();if(dozing())focus()
  }
  dirty=true;update();
 };
 let upright=null;
 const tall=()=>{const {w,h}=view();return h>w};
 function tick(dt){
  // Turning the phone moves everything. Bring the work back into sight.
  if(tall()!==upright&&!stroke){upright=tall();if(phase!=='plan'||cells.size)focus()}
  const changed=dirty;dirty=false;
  // People coming or going can hand the job to another machine.
  if(phase==='work'&&crew.job){
   ({job,plan}=crew);
   if(site!==crew.site&&crew.away){site=crew.site;cells=marked();edges=outline(cells,.25);dirty=true}
  }
  if(phase==='plan'&&wide&&look&&!stroke&&!asking){
   // A phone that draws slowly gets more done in each of its fewer frames.
   think(Math.max(plan.crew?6:9,Math.min(40,dt*300)));
   if(!look){dirty=true;update()}
   return true;
  }
  // Rehearse the job a little each frame, so the phone never stalls on it.
  if(phase==='plan'&&(plan.checking||trial)&&!stroke&&!asking){
   const showing=!plan.checking;
   trial??=rehearse(site.soil,plan,ridgeDozer.spot??ridge.rig.yard.home,ridge.rig.yard);
   const since=performance.now();
   while(performance.now()-since<(showing?5:9)&&plan.checking===!showing)if(trial.advance(1)){trial=null;break}
   if(!showing&&!plan.checking)update();
   return true;
  }
  const p=ridgeDozer.pose,marks=!!(plan?.ramp??plan?.finish)&&!!p&&phase!=='plan'&&effects.step(p,dt);
  // The bulldozer is coming in to finish the slope: drift over to watch it.
  const stage=phase!=='work'?'':both()?'both':dozing()?'bulldozer':job.touching?'excavator':'';
  if(stage&&stage!==seen&&(stage!=='excavator'||following))following=closing=true;
  seen=stage;
  if(following&&stage){
   // Close in on the bulldozer, and back out to take in the whole arm.
   const {cam,w,h}=view(),arm=stage!=='bulldozer',want=arm?Math.max(10,Math.min(48,w/(stage==='both'?21:17.4),(h-(h<=540?175:333))/10.4)):near(),q=stage==='both'?{x:x+1,z:z+2}:arm?{x,z}:watch(),short=h<=540,k=1-Math.exp(-dt*1.6),zoom=closing?cam.zoom+(want-cam.zoom)*k:cam.zoom;
   if(closing&&Math.abs(want-zoom)<.05)closing=false;
   camera().follow({x:cam.x+(q.x-cam.x)*k,z:cam.z+(q.z+(short?65:42)/(2*cam.zoom*RISE)-cam.z)*k,zoom});
  }
  if(phase!=='work'&&!asking&&el('speed').hidden===flowing())update();
  if(phase!=='work'||job.paused)return changed||marks;
  if(job.done){phase='done';if((plan.ramp??plan.finish)&&following)showSlope()}
  update();return true;
 }
 function draw(g,dims){
  if((plan?.ramp??plan?.finish)&&phase!=='plan')effects.draw(g,(q,h=0)=>screen(q,dims,h+site.soil.height(q.x-x,q.z-z)),dims.cam.zoom);
  handle=drawPlan(g,dims,site,screen,{plan,cells,edges,phase,stroke,job});
 }
 return {stroke:brush,open,say:refresh,reset,clear,draw,tick,bound,bounds,detach(){following=closing=false},tap(){return true}};
}
