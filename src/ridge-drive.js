import {speedLabel,feetLeft,pounds} from './units.js';
import {clamp,RISE,RUN,worldAt} from './camera.js';
import {actors} from './driver.js';
import {ridge} from './worksite.js';
import {ridgeDozer as dozer,pad} from './ridge-dozer.js';
import {x,z} from './dig-site.js';

const bounds={west:x-60,east:x+60,north:z-60,south:z+60};
const el=id=>document.getElementById('ridge-'+id);
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Follow the finger down to the surface, so a tap on a pile means the pile.
export function groundTap(soil,cam,u,v,w,h){
 const p=worldAt(cam,u,v,w,h);
 for(let d=4;d>=-2.4;d-=.05){
  const q={x:p.x,z:p.z+d*RUN/RISE};
  if(d<=soil.height(q.x-x,q.z-z)+1e-5)return q;
 }
 return p;
}

export function ridgeDrive({view,camera,invalidate,target,place,screen,survivorBox,carBox}){
 const hud=el('hud'),action=el('action'),back=el('back'),tow=el('tow'),blade=el('blade');
 const modes=['up','push','cut'],help={up:'Blade up. Drives over the dirt',push:'Blade down. Pushes dirt and levels the ground',cut:'Blade digs 6 inches as it goes'};
 let phase,walk,queued,notice,dirty,rolling=false,aboard=false,following=false;
 const person=target('Select bulldozer operator at Iron Ridge',()=>{if(phase==='person')set('board')});
 const cab=target('Board the Iron Ridge bulldozer',()=>{if(phase==='board')board()});
 const box=dims=>phase==='person'?survivorBox(actors.person,dims):
  phase==='board'?carBox({...dozer.pose,type:'bulldozer'},dims):null;
 function targets(dims){
  const b=box(dims);
  place(person,phase==='person'&&b,dims.w,dims.h);place(cab,phase==='board'&&b,dims.w,dims.h);
 }
 function board(){walk={time:0,x:actors.person.x,z:actors.person.z};aboard=true;set('run')}
 function update(){
  const p=dozer.pose,value=(id,s)=>{if(el(id).textContent!==s)el(id).textContent=s};
  const moving=dozer.moving,going=!!dozer.goal;
  let title='Tap the survivor',detail='Look for the yellow hard hat',label='Select survivor';
  if(phase==='board'){title='Tap the bulldozer';detail='Survivor selected · Tap the green check';label='Board dozer'}
  if(phase==='run'){
   label='Stop';
   const tilt=Math.round(p.tilt*57.3)+'° tilt',left=going?feetLeft(gap(p,dozer.goal)):'';
   if(walk){title='Boarding';detail='Tap where to drive'}
   else if(p.tipped){title='Tipped over';detail='Too steep. Tow it out and try another way'}
   else if(p.blocked){title='Blocked';detail='Back up and go around'}
   else if(p.heavy){title='Too much dirt';detail='Back up and take a smaller bite'}
   else if(p.stuck){title='Stuck';detail='Back up, or dig the bank down'}
   else if(going){
    const climb=-p.pitch*Math.sign(p.speed||1);
    title=p.slip>.45?'Tracks slipping':climb>.14?'Climbing':climb<-.14?'Heading down':dozer.reverse?'Reversing':'Driving';
    if(dozer.load>50)title='Pushing '+pounds(dozer.load);
    detail=left+(p.tilt>.09?'  ·  '+tilt:'');
   }else{title=moving?'Settling':'Tap where to drive';detail='Try going over a pile or into a ditch'}
  }
  value('stage','IRON RIDGE  ·  BULLDOZER');value('state',title);value('detail',notice||detail);
  value('speed',phase==='run'&&!walk&&going?Math.abs(p.speed)>.05&&Math.abs(p.speed)<.25?'Under 1 mph':speedLabel(p.speed):'');value('action',label);
  action.hidden=phase==='run'&&!going;
  back.hidden=phase!=='run'||going||!!walk||p.tipped;
  blade.hidden=phase!=='run'||!!walk||p.tipped;value('blade','Blade '+dozer.blade);
  tow.hidden=phase!=='run'||!(p.stuck||p.tipped);
  el('focus').setAttribute('aria-pressed',String(following));
 }
 function set(next,note=''){phase=next;notice=note;dirty=true;targets(view());update()}
 function go(p){queued=null;notice='';dozer.order(p);following=true;set('run')}
 function tap(u,v){
  const dims=view(),b=box(dims);
  if(b){
   if(u>=b.left&&u<=b.right&&v>=b.top&&v<=b.bottom)phase==='person'?set('board'):board();
   else set(phase,phase==='person'?'Tap the gold ring or use Select survivor':'Tap the cab or use Board dozer');
   return true;
  }
  const p=groundTap(ridge.soil,dims.cam,u,v,dims.w,dims.h),q={x:p.x-x,z:p.z-z};
  if(dozer.pose.tipped)set('run');
  else if(q.x<pad.west||q.x>pad.east||q.z<pad.north||q.z>pad.south)set('run','Stay inside the worksite');
  else if(walk){queued=p;set('run')}
  else go(p);
  return true;
 }
 function focus(){
  const {w,h}=view(),p=actors.person??dozer.pose;
  following=phase==='run';
  camera().frame({x:following?p.x:x+2,z:following?p.z+3:z+6,zoom:Math.min(26,w/21,h/24)});
  if(phase)update();
 }
 action.onclick=()=>{
  if(phase==='person')set('board');else if(phase==='board')board();else{dozer.stop();set('run')}
 };
 blade.onclick=()=>{
  dozer.blade=modes[(modes.indexOf(dozer.blade)+1)%3];
  set('run',dozer.crew&&dozer.blade!=='up'?'Blade waits until the crew finishes digging':help[dozer.blade]);
 };
 back.onclick=()=>{dozer.backup();following=true;set('run')};
 tow.onclick=()=>{dozer.tow();set('run');focus()};
 el('focus').onclick=focus;
 function open(){
  hud.hidden=false;walk=queued=null;actors.moved.clear();actors.dig=ridge.site;
  if(!aboard){
   const p=dozer.pose;
   actors.person={x:p.x+3.1*Math.cos(p.yaw),z:p.z-3.1*Math.sin(p.yaw),yaw:p.yaw-Math.PI/2,step:0};
  }
  set(aboard?'run':'person');invalidate();focus();
 }
 function clear(){hud.hidden=person.hidden=cab.hidden=true;actors.person=walk=queued=phase=null}
 function tick(dt){
  const changed=dirty||!!walk||dozer.moving||rolling;dirty=false;rolling=dozer.moving;
  if(walk){
   const a=actors.person,p=dozer.pose,t=Math.min(1,(walk.time+=dt)/.9);
   a.x=walk.x+(p.x-walk.x)*t*.6;a.z=walk.z+(p.z-walk.z)*t*.6;a.step=walk.time*7;a.yaw=Math.atan2(p.x-a.x,p.z-a.z);
   if(t===1){actors.person=walk=null;if(queued)go(queued);else set('run')}
  }
  if(changed)update();
  if(following&&dozer.moving){
   const {cam}=view(),p=dozer.pose,k=1-Math.exp(-dt*3);
   camera().follow({x:cam.x+(p.x-cam.x)*k,z:cam.z+(p.z+3-cam.z)*k,zoom:cam.zoom});
  }
  return changed;
 }
 function draw(g,dims,ring,pin){
  targets(dims);const s=dims.cam.zoom;
  if(actors.person){ring(actors.person,'#ffcf4c',Math.max(12,s*.83));if(phase==='person')pin(actors.person,'#ffcf4c','1',1.9)}
  if(phase==='board'){ring(dozer.pose,'#69f3b9',Math.max(11,s*3.2));pin(dozer.pose,'#69f3b9','check',2.9)}
  const goal=queued??dozer.goal;
  if(phase==='run'&&goal)pin(goal,'#ffcf4c','flag',ridge.soil.height(goal.x-x,goal.z-z));
 }
 function bound(cam,w,h){
  return {x:clamp(cam.x,x-18,x+18),z:clamp(cam.z,z-14,z+18),zoom:clamp(cam.zoom,Math.min(w/40,h/32),Math.max(62,w/11))};
 }
 return {open,reset:open,clear,tap,tick,draw,bound,bounds,detach(){following=false;update()}};
}
