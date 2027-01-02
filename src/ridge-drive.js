import {mph,speedLabel,feetLeft,pounds,bladeLoad} from './units.js';
import {clamp,RISE,RUN,worldAt} from './camera.js';
import {vehicleSpeeds} from './vehicle-speeds.js';
import {dozerEffects} from './dozer-effects.js';
import {actors} from './driver.js';
import {ridge} from './worksite.js';
import {ridgeDozer as dozer,pad} from './ridge-dozer.js';
import {x,z} from './dig-site.js';
import {trouble} from './trouble.js';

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

const outside=p=>p.x-x<pad.west||p.x-x>pad.east||p.z-z<pad.north||p.z-z>pad.south;
const ring3=zoom=>Math.max(11,zoom*3.2);
const modes=['up','push','cut'];
const help={up:'Blade up. Drives over the dirt',push:'Blade down. Pushes dirt and levels the ground',cut:'Blade digs 6 inches as it goes'};

// The same controls, camera and track marks as the port bulldozer in
// dozer-test.js, plus the blade and what real ground can do to you.
export function ridgeDrive({view,camera,invalidate,target,place,screen,survivorBox,carBox}){
 const hud=el('hud'),action=el('action'),back=el('back'),blade=el('blade'),center=el('focus'),trial=el('wrecks');
 const effects=dozerEffects();
 let phase,walk,queued,notice,dirty,rolling=false,aboard=false,following=false;
 const person=target('Select bulldozer operator at Iron Ridge',select);
 const cab=target('Board the Iron Ridge bulldozer',board);
 const ground=p=>ridge.soil.height(p.x-x,p.z-z);
 const box=dims=>phase==='person'?survivorBox(actors.person,dims):
  phase==='board'?carBox({...dozer.pose,type:'bulldozer'},dims):null;
 const held=()=>dozer.pose.stuck||dozer.pose.tipped;
 function targets(dims){
  const b=box(dims);
  place(person,phase==='person'&&b,dims.w,dims.h);place(cab,phase==='board'&&b,dims.w,dims.h);
 }
 function hit(dims,u,v){
  const b=box(dims);
  if(b&&u>=b.left&&u<=b.right&&v>=b.top&&v<=b.bottom)return true;
  if(phase!=='board')return false;
  const [cx,cy]=screen(dozer.pose,dims),r=ring3(dims.cam.zoom);
  return Math.hypot((u-cx)/(r+7),(v-cy)/(r*.67+7))<=1;
 }
 function update(){
  const p=dozer.pose,run=phase==='run',w=run?dozer.wrecks.load:null,value=(id,s)=>{if(el(id).textContent!==s)el(id).textContent=s};
  const moving=dozer.moving||!!queued,busy=moving||!!walk,goal=dozer.goal,stop=run&&!walk&&held();
  const stage=phase==='person'?'1 / 3':phase==='board'?'2 / 3':'Top '+mph(vehicleSpeeds.bulldozer)+' mph';
  let title='Tap the survivor',detail='Look for the yellow hard hat',label='Select survivor';
  if(phase==='board'){title='Tap the bulldozer';detail='Survivor selected · Tap the green check';label='Board dozer'}
  else if(run){
   label=stop?'Tow out':busy?'Stop':'Get out';
   if(walk){title='Boarding';detail=queued?'Destination set':'Tap where to drive'}
   else if(p.tipped){title='Tipped over';detail='Too steep. Tow it out and try another way'}
   else if(p.blocked){title='Blocked';detail='Back up and go around'}
   else if(p.stuck&&w.count&&!dozer.reverse){title='Tracks slipping';detail=bladeLoad(w.tonnes)+' against the blade'}
   else if(p.heavy){title='Too much dirt';detail='Back up and take a smaller bite'}
   else if(p.stuck){title='Stuck';detail='Back up, or dig the bank down'}
   else if(!dozer.moving){title='Ready to drive';detail='Tap ahead to drive or behind to reverse'}
   else if(!goal){title='Stopping';detail='Braking'}
   else{
    const climb=-p.pitch*(dozer.reverse?-1:1);
    const pushing=w.count&&!dozer.reverse;
    title=p.load>.8&&pushing?'Losing grip':pushing?'Pushing '+w.count+' vehicle'+(w.count>1?'s':''):dozer.load>50?'Pushing '+pounds(dozer.load):p.load>.8?'Losing grip':climb>.14?'Climbing':climb<-.14?'Heading down':
     dozer.reverse?'Reversing':Math.abs(p.speed)<.2?'Lining up':'Driving';
    detail=(pushing?bladeLoad(w.tonnes)+' against the blade  ·  ':p.tilt>.09?Math.round(p.tilt*57.3)+'° tilt  ·  ':'')+feetLeft(gap(p,goal));
   }
  }
  value('stage','Iron Ridge  ·  Bulldozer  ·  '+stage);value('state',title);value('detail',notice||detail);
  value('speed',run&&!walk?speedLabel(p.speed):'');value('action',label);value('blade','Blade '+dozer.blade);
  const moved=String(busy&&!stop),warning=String(run&&(held()||p.load>.8));
  if(hud.dataset.moving!==moved)hud.dataset.moving=moved;
  if(hud.dataset.stalled!==warning)hud.dataset.stalled=warning;
  back.hidden=!run||busy&&!p.stuck||p.tipped;blade.hidden=!run||!!walk||p.tipped;
  trial.hidden=phase!=='person';value('wrecks',dozer.wrecks.here?'Test: clear wrecks':'Test: add wrecks');
  if(center.getAttribute('aria-pressed')!==String(following))center.setAttribute('aria-pressed',String(following));
 }
 function set(next,note=''){phase=next;notice=note;dirty=true;targets(view());update()}
 function select(){if(phase==='person')set('board')}
 function board(){
  if(phase!=='board')return;
  const a=actors.person;walk={time:0,x:a.x,z:a.z};aboard=true;set('run');
 }
 function send(p){
  if(dozer.pose.tipped)return set('run');
  // A tap past the edge means as far that way as the worksite goes.
  p={x:clamp(p.x,x+pad.west,x+pad.east),z:clamp(p.z,z+pad.north,z+pad.south)};
  if(gap(p,dozer.pose)<.65)return set('run','Tap farther from the dozer');
  if(walk)queued=p;else{dozer.order(p);following=true}
  set('run');
 }
 function tap(u,v){
  const dims=view();
  if(hit(dims,u,v))phase==='person'?select():board();
  else if(phase==='run')send(groundTap(ridge.soil,dims.cam,u,v,dims.w,dims.h));
  else set(phase,phase==='person'?'Tap the gold ring or use Select survivor':'Tap the dozer or use Board dozer');
  return true;
 }
 function beside(){
  const p=dozer.pose,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  // Prefer the near side, where the machine doesn't hide them.
  for(const side of s>0?[-1,1]:[1,-1]){
   const q={x:p.x+2.55*side*c-.7*s,z:p.z-2.55*side*s-.7*c,yaw:p.yaw-side*Math.PI/2,step:0};
   q.lift=ground(q);
   // Nobody steps down into a pit or into the parked excavator.
   // Nor onto its lip, where the bank would cover their legs.
   const level=[[.35,0],[-.35,0],[0,.35],[0,-.35]].every(([a,b])=>Math.abs(ground({x:q.x+a,z:q.z+b})-q.lift)<.3);
   if(level&&Math.abs(q.lift-p.lift)<1&&ridge.space.stands({x:q.x-x,z:q.z-z}))return q;
  }
 }
 action.onclick=()=>{
  if(phase==='person')return select();
  if(phase==='board')return board();
  if(walk){
   queued=null;Object.assign(actors.person,{x:walk.x,z:walk.z,step:0});walk=null;aboard=false;return set('board');
  }
  if(held()){dozer.tow();set('run');return focus()}
  if(dozer.moving){dozer.stop();return set('run')}
  const step=beside();
  if(!step)return set('run','Move to level ground to get out');
  actors.person=step;aboard=following=false;set('person');
 };
 back.onclick=()=>{following=true;set('run',dozer.backup()?'':'No room to back up. Drive ahead or turn')};
 blade.onclick=()=>{
  dozer.blade=modes[(modes.indexOf(dozer.blade)+1)%3];
  set('run',dozer.crew&&dozer.blade!=='up'?'Blade waits until the crew finishes digging':help[dozer.blade]);
 };
 function frame(){
  const {w,h}=view(),compact=w<600&&(w<480||h>540);
  const zoom=Math.min(31,w/16.8,Math.max(5,(h-(compact?195:138))/19));
  return {x:dozer.pose.x,z:dozer.pose.z+(compact?42:20)/(RISE*zoom),zoom};
 }
 function focus(){following=true;camera().frame(frame());if(phase)set(phase)}
 center.onclick=focus;
 // Test only, until wrecks reach Iron Ridge some other way.
 trial.onclick=()=>{dozer.wrecks.here?dozer.wrecks.remove():dozer.wrecks.tryOut();invalidate();focus()};
 function open(){
  hud.hidden=false;walk=queued=null;effects.reset();actors.moved.clear();actors.dig=ridge.site;
  if(!aboard){
   const q=beside();if(q)actors.person=q;
   else{const s=ridge.space.spot({x:dozer.pose.x-x+3.9,z:dozer.pose.z-z});actors.person={x:s.x+x,z:s.z+z,yaw:-1.9,step:0}}
  }
  phase=aboard?'run':'person';invalidate();focus();following=aboard;
 }
 function clear(){hud.hidden=person.hidden=cab.hidden=true;actors.person=walk=queued=phase=null;effects.reset()}
 function tick(dt){
  const p=dozer.pose,changed=dirty||!!walk||dozer.moving||rolling;dirty=false;rolling=dozer.moving;
  if(walk){
   const a=actors.person;walk.time+=dt;
   const t=Math.min(1,walk.time/1.05);
   // Up to the step on its side, and in. Never through the tracks.
   const k=Math.max(0,1-2.05/gap(walk,p));a.x=walk.x+(p.x-walk.x)*t*k;a.z=walk.z+(p.z-walk.z)*t*k;a.lift=ground(a);
   a.step=walk.time*7;a.yaw=Math.atan2(p.x-a.x,p.z-a.z);
   if(t===1){actors.person=walk=null;if(queued){dozer.order(queued);queued=null;following=true}set('run')}
  }
  // Test builds say so when something had to be put right.
  if(trouble.news){set(phase,'Test note: '+trouble.news);trouble.told()}
  else if(changed)update();
  if(following&&changed){
   const {cam}=view(),goal=dozer.goal,lead=goal?Math.min(.6,4.5/gap(p,goal)):0;
   const track=k=>cam[k]+(p[k]+(goal?(goal[k]-p[k])*lead:0)-cam[k])*(1-Math.exp(-dt*4));
   camera().follow({x:track('x'),z:track('z'),zoom:cam.zoom});
  }
  return effects.step(p,dt)||changed;
 }
 function draw(g,dims,ring,pin){
  targets(dims);const s=dims.cam.zoom,p=dozer.pose;
  effects.draw(g,(q,h=0)=>screen(q,dims,h+ground(q)),s);
  if(actors.person){ring(actors.person,'#ffcf4c',Math.max(12,s*.83));if(phase==='person')pin(actors.person,'#ffcf4c','1',1.9)}
  if(phase==='board'){ring(p,'#69f3b9',ring3(s));pin(p,'#69f3b9','check',2.9)}
  const goal=queued??dozer.goal;
  if(phase==='run'&&goal&&gap(p,goal)>3.6)pin(goal,'#ffcf4c','flag',ground(goal));
 }
 function bound(cam,w,h){
  return {x:clamp(cam.x,x-18,x+18),z:clamp(cam.z,z-14,z+18),zoom:clamp(cam.zoom,Math.min(w/40,h/32),Math.max(62,w/11))};
 }
 return {open,reset:open,clear,tap,tick,draw,bound,bounds,detach(){following=false;update()}};
}
