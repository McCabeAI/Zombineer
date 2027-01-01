import {pounds} from './units.js';
import {RISE,clamp} from './camera.js';
import {actors} from './driver.js';
import {fleet} from './fleet.js';
import {createDigger} from './digger.js';
import {excavation} from './excavation.js';
import {digGuides,location,pickSoil,suggestion} from './dig-field.js';

const el=id=>document.getElementById('dig-'+id);
const rig=fleet.vehicles.find(p=>p.area==='mine'&&p.type==='excavator');
const hidden=new Set([rig,...fleet.jobs.filter(p=>p.machine===rig)]);
// Move the test machine clear of the parked hauler without editing the fleet.
const x=rig.x+10.5,z=rig.z+3.6;
const bounds={west:x-60,east:x+60,north:z-60,south:z+60};
const stages={aim:'Reaching',cut:'Digging',lift:'Lifting',swing:'Swinging',tip:'Dumping',park:'Bucket clear'};
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function digTest({view,camera,invalidate,target,place,screen,survivorBox}){
 const hud=el('hud'),action=el('action');
 let phase,walk,dirty,site,job,notice,rigging;
 const select=()=>{if(phase==='person')set('board')};
 const board=()=>{if(phase==='board'){walk=.88;set('work')}};
 const operator=target('Select excavator operator on map',select);
 const machine=target('Board excavator',board);
 const cut=target('Dig highlighted soil',()=>order(suggestion(job)));
 const drop=target('Dump on highlighted ground',()=>order(suggestion(job)));
 function hitBox(dims){
  const s=dims.cam.zoom;
  if(phase==='person')return survivorBox(actors.person,dims);
  if(phase==='board'){
   const [u,v]=screen(site,dims),r=Math.max(36,2.75*s);
   return {left:u-r,right:u+r,top:v-r-29,bottom:v+r*.67+6};
  }
  const hint=suggestion(job);
  if(!hint)return;
  const [u,v]=screen(location(site,hint),dims);
  return {left:u-21,right:u+21,top:v-21,bottom:v+21};
 }
 function targets(dims){
  const {w,h}=dims,box=hitBox(dims);
  place(operator,phase==='person'&&box,w,h);
  place(machine,phase==='board'&&box,w,h);
  place(cut,phase==='work'&&!job.from&&box,w,h);
  place(drop,phase==='work'&&job.from&&box,w,h);
 }
 function update(){
  const value=(id,str)=>{if(el(id).textContent!==str)el(id).textContent=str};
  const {phase:step,from,to,bucket,air,last,soil,repeat}=job;
  let title='Tap the survivor',detail='Look for the yellow hard hat',label='Select survivor';
  let stage='Iron Ridge  ·  Excavator',load='';
  if(phase==='board'){
   title='Tap the excavator';detail='Survivor selected · Tap the green check';label='Board';
  }else if(phase==='work'){
   stage='Excavator  ·  '+(repeat?'Repeating':walk?'Boarding':'Iron Ridge');
   title=to||step==='park'?stages[step]:from?'Tap where to dump':'Tap soil to dig';
   if(step==='idle'){
    detail=last?'Tap a pile to move it or dig a new cut':'Try the gold target or tap between the rings';
    if(last)load=pounds(soil.looseKg)+' loose';
   }else if(from&&!to){
    detail=last?'Choose a pile, open ground or a cut':'Try the mint target or tap between the rings';
   }else{
    detail=repeat?'Stop repeat finishes the current bucket':'Repeat runs the same dig and dump';
   }
   if(step!=='idle'){
    load=air>.01?pounds(air)+' falling':bucket>.01?pounds(bucket)+' loaded':'';
    if(!load&&step==='park'&&last)load=pounds(last.kg)+' moved';
   }
   label=repeat?'Stop repeat':to||last&&!from?'Repeat':from?'Dump here':'Dig here';
  }
  value('stage',stage);value('state',title);value('load',load);
  value('detail',notice||job.notice||detail);value('action',label);
  action.hidden=phase==='work'&&!to&&!suggestion(job)&&(!last||!!from||job.stopped);
  if(hud.dataset.repeat!==String(repeat))hud.dataset.repeat=String(repeat);
 }
 function set(next,msg=''){
  phase=next;notice=msg;dirty=true;targets(view());update();
 }
 function order(p){
  if(phase!=='work'||job.to||job.phase==='park')return;
  if(!p)return set('work','Tap between the dashed rings');
  if(job.from){
   if(gap(job.from,p)<2.5)return set('work','Choose a spot farther from the scoop');
   job.send(p);
  }else job.scoop(p);
  set('work');
 }
 action.onclick=()=>{
  if(phase==='person')return select();
  if(phase==='board')return board();
  if(suggestion(job))return order(suggestion(job));
  job.repeat=!job.repeat;
  if(job.repeat&&job.phase==='idle')job.again();
  set('work');
 };
 function tap(u,v){
  const dims=view(),b=hitBox(dims);
  if(b&&u>=b.left&&u<=b.right&&v>=b.top&&v<=b.bottom){
   if(phase==='person')select();
   else if(phase==='board')board();
   else order(suggestion(job));
  }else if(phase==='work')order(pickSoil(site,dims,u,v));
  else set(phase,phase==='person'?'Tap the gold ring or use Select survivor':'Tap the cab or use Board');
  return true;
 }
 function focus(){
  const {w,h}=view(),zoom=Math.min(44,w/18.5,(h-(h<541?133:200))/13);
  camera().frame({x,z:z+(h<541?20:(h<700?57:39))/(zoom*RISE),zoom});
 }
 function clear(){
  hud.hidden=operator.hidden=machine.hidden=cut.hidden=drop.hidden=true;
  actors.dig=actors.person=site=job=rigging=null;
 }
 function reset(){
  clear();hud.hidden=false;walk=0;
  job=excavation();rigging=createDigger(x,z);
  const clods=Array.from({length:16},()=>({type:'digClod',variant:0,scale:0,yaw:0,footprint:[.21,.21,0]}));
  site=actors.dig={x,z,job,hidden,soil:job.soil,parts:[...rigging.parts,...clods],clods};
  actors.person={x:x+3.6,z:z+3.2,yaw:-1.9,step:0};
  actors.moved.clear();invalidate();focus();set('person');
 }
 el('focus').onclick=focus;
 el('reset').onclick=reset;
 function tick(dt){
  const changed=dirty||!!walk||!['idle','hold'].includes(job.phase);
  if(!changed)return false;
  dirty=false;
  if(walk){
   walk=Math.max(0,walk-dt);
   const t=1-walk/.88;
   Object.assign(actors.person,{x:x+3.6-2.16*t,z:z+3.2-2.5*t,step:6*t,yaw:-2.43});
   if(!walk)actors.person=null;
  }else job.advance(dt);
  rigging.pose({...job.arm,kg:job.bucket});
  site.clods.forEach((p,i)=>{
   const clod=job.fall[i];
   if(clod)Object.assign(p,clod,location(site,clod),{depth:z+clod.z+.7});
   else p.scale=0;
  });
  update();return true;
 }
 function draw(g,dims,ring,pin){
  targets(dims);
  const s=dims.cam.zoom;
  if(actors.person){
   ring(actors.person,'#ffcf4c',Math.max(12,s*.83));
   if(phase==='person')pin(actors.person,'#ffcf4c','1',1.9);
  }
  if(phase==='board'){
   ring(site,'#69f3b9',Math.max(24,s*2.75));pin(site,'#69f3b9','check',3);
  }
  if(phase==='work')digGuides(site,g,dims,screen);
 }
 function bound(cam,w,h){
  return {x:clamp(cam.x,x-12,x+12),z:clamp(cam.z,z-12,z+12),
   zoom:clamp(cam.zoom,Math.min(w/34,h/25),Math.max(62,w/11))};
 }
 return {bounds,tick,reset,clear,tap,draw,bound,detach(){}};
}
