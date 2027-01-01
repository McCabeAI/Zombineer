import {mph,speedLabel,feetLeft,bladeLoad} from './units.js';
import {clamp,RISE,worldAt} from './camera.js';
import {actors} from './driver.js';
import {portTrial,portBounds,firstPush} from './port-trial.js';
import {dozerEffects} from './dozer-effects.js';

const {west,east,north,south}=portBounds;
const el=id=>document.getElementById('dozer-'+id);
const inside=p=>p.x>=west&&p.x<=east&&p.z>=north&&p.z<=south;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const dozerRadius=zoom=>Math.max(11,zoom*3.2);

export function dozerTest({view,camera,invalidate,target,place,screen,survivorBox,carBox}){
 const hud=el('hud'),action=el('action'),back=el('back'),center=el('focus');
 const effects=dozerEffects();
 let sim,phase,following,walk,queued,fresh,notice,dirty;
 const person=target('Select dozer operator on map',select);
 const machine=target('Board bulldozer',board);
 const aim=target('Push across the road',()=>send(firstPush));
 // Native buttons and touches delivered to the map use the same projection.
 function targetBox(dims){
  if(phase==='person')return survivorBox(actors.person,dims);
  if(phase==='board')return carBox(sim.machine,dims);
  if(!fresh)return null;
  const [x,y]=screen(firstPush,dims);
  return {left:x-24,right:x+24,top:y-24,bottom:y+24};
 }
 function targets(dims){
  const {w,h}=dims,box=targetBox(dims);
  place(person,phase==='person'&&box,w,h);
  place(machine,phase==='board'&&box,w,h);
  place(aim,phase==='run'&&box,w,h);
 }
 function hitTarget(dims,x,y){
  const b=targetBox(dims);
  if(b&&x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom)return true;
  // The mint ring extends past the tracks on either side of the machine.
  if(phase!=='board')return false;
  const [cx,cy]=screen(sim.pose,dims),r=dozerRadius(dims.cam.zoom);
  return Math.hypot((x-cx)/(r+7),(y-cy)/(r*.67+7))<=1;
 }
 function update(){
  const p=sim.pose,run=phase==='run',moving=sim.moving||!!queued;
  const busy=moving||!!walk;
  const value=(id,str)=>{if(el(id).textContent!==str)el(id).textContent=str};
  const stage=phase==='person'?'1 / 3':phase==='board'?'2 / 3':'Top '+mph(sim.machine.topKph)+' mph';
  value('stage','Port  ·  Bulldozer  ·  '+stage);
  let title='Tap the survivor',detail='Look for the yellow hard hat',label='Select survivor';
  if(phase==='board'){
   title='Tap the bulldozer';detail='Survivor selected · Tap the green check';label='Board dozer';
  }else if(run){
   label=busy?'Stop':'Get out';
   if(walk){
    title='Boarding';detail=queued?'Push queued':fresh?'Tap the gold arrows to push':'Choose your next push';
   }else if(p.stalled){
    title='Tracks slipping';detail='Back up and try a different angle';
   }else if(!sim.moving){
    title=fresh?'Tap beyond the wrecks':'Ready for another push';
    detail=fresh?'Try the gold arrows across the road':'Tap ahead to push or behind to reverse';
   }else if(!sim.goal){
    title='Stopping';detail='Braking';
   }else{
    const kinds=[p.pushing,p.trees,p.rocks].filter(Boolean).length;
    const count=p.pushing+p.trees+p.rocks;
    const kind=kinds>1?'object':p.trees?'tree':p.rocks?'rock':'vehicle';
    title=sim.reverse?'Reversing':p.rooted?'Uprooting':p.load>.8?'Losing grip':
     count?'Pushing '+count+' '+kind+(count===1?'':'s'):
     Math.abs(p.speed)<.2?'Lining up':'Driving';
    const left=feetLeft(distance(p,sim.goal));
    detail=count&&!sim.reverse?bladeLoad(p.tonnes)+' against the blade  ·  '+left:left;
   }
  }
  value('state',title);value('detail',notice||detail);
  value('speed',run&&!walk?speedLabel(p.speed):'');
  value('action',label);
  const movingFlag=String(busy),warning=String(run&&(p.stalled||p.load>.8));
  if(hud.dataset.moving!==movingFlag)hud.dataset.moving=movingFlag;
  if(hud.dataset.stalled!==warning)hud.dataset.stalled=warning;
  if(back.hidden!==(!run||busy))back.hidden=!run||busy;
  if(center.getAttribute('aria-pressed')!==String(following))center.setAttribute('aria-pressed',String(following));
 }
 function set(next,info=''){
  phase=next;notice=info;dirty=true;targets(view());update();
 }
 function select(){if(phase==='person')set('board')}
 function board(){
  if(phase!=='board')return;
  // The operator is placed beside the access step, never across the queue.
  const p=actors.person;
  walk={x:p.x,z:p.z,time:0,fresh};
  set('run');
 }
 function send(p){
  if(!inside(p))return set('run','Choose a point inside the test area');
  if(distance(p,sim.pose)<.65)return set('run','Tap farther from the dozer');
  fresh=false;
  if(walk)queued=p;
  else{sim.order(p);following=true}
  set('run');
 }
 function tap(x,y){
  const dims=view();
  if(hitTarget(dims,x,y)){
   if(phase==='person')select();
   else if(phase==='board')board();
   else send(firstPush);
  }else if(phase==='run')send(worldAt(dims.cam,x,y,dims.w,dims.h));
  else set(phase,phase==='person'?'Tap the gold ring or use Select survivor':'Tap the dozer or use Board dozer');
  return true;
 }
 action.onclick=()=>{
  if(phase==='person')return select();
  if(phase==='board')return board();
  if(walk){
   queued=null;Object.assign(actors.person,{x:walk.x,z:walk.z,step:0});
   fresh=walk.fresh;walk=null;return set('board');
  }
  if(sim.moving){sim.order(null);return set('run')}
  const step=sim.exitPoint();
  if(!step)return set('run','Move clear of the pile to get out');
  actors.person={...step,step:0};following=false;set('person');
 };
 back.onclick=()=>{
  fresh=false;following=true;sim.backup();set('run');
 };
 function frame(){
  const {w,h}=view(),compact=w<600&&(w<480||h>540);
  const zoom=Math.min(31,w/16.8,Math.max(5,(h-(compact?195:138))/19));
  return {x:sim.pose.x,z:sim.pose.z-(fresh?9:0)+(compact?42:20)/(RISE*zoom),zoom};
 }
 center.onclick=()=>{following=true;camera().frame(frame());set(phase)};
 function clear(){
  hud.hidden=person.hidden=machine.hidden=aim.hidden=true;
  actors.scenery=null;
  sim=walk=queued=null;effects.reset();
 }
 function reset(){
  clear();hud.hidden=false;
  sim=portTrial();fresh=true;following=false;
  actors.scenery=sim.scenery;
  actors.moved.clear();
  for(const [key,p] of sim.map)actors.moved.set(key,p);
  actors.person={x:sim.pose.x-3.9,z:sim.pose.z+1.3,yaw:1.9,step:0};
  invalidate();camera().frame(frame());set('person');
 }
 el('reset').onclick=reset;
 function tick(dt){
  const p=sim.pose,changed=dirty||!!walk||sim.moving;
  dirty=false;
  if(walk){
   const a=actors.person;
   walk.time+=dt;
   const t=Math.min(1,walk.time/1.05);
   a.x=walk.x+(p.x-walk.x)*t*.62;a.z=walk.z+(p.z-walk.z)*t*.62;
   a.yaw=Math.atan2(p.x-a.x,p.z-a.z);a.step=walk.time*7;
   if(t===1){
    actors.person=walk=null;
    if(queued){sim.order(queued);queued=null;following=true}
    set('run');
   }
  }else if(sim.moving){
   sim.advance(dt);update();
  }
  if(following&&changed&&!fresh){
   const {cam}=view(),goal=sim.goal;
   const lead=goal?Math.min(.6,4.5/distance(p,goal)):0;
   const track=(axis)=>cam[axis]+(p[axis]+(goal?(goal[axis]-p[axis])*lead:0)-cam[axis])*(1-Math.exp(-dt*4));
   camera().follow({x:track('x'),z:track('z'),zoom:cam.zoom});
  }
  return effects.step(p,dt)||changed;
 }
 function draw(g,dims,ring,pin){
  const zoom=dims.cam.zoom,project=(p,h)=>screen(p,dims,h);
  const p=sim.pose,goal=queued||sim.goal;
  targets(dims);
  effects.draw(g,project,zoom);
  if(actors.person){
   ring(actors.person,'#ffcf4c',Math.max(12,zoom*.83));
   if(phase==='person')pin(actors.person,'#ffcf4c','1',1.9);
  }
  if(phase==='board'){
   ring(p,'#69f3b9',dozerRadius(zoom));pin(p,'#69f3b9','check',2.9);
  }
  if(phase!=='run')return;
  if(fresh){
   const [x,y]=project(firstPush);
   g.save();g.translate(x,y);g.strokeStyle='#142e2e';g.lineWidth=3;
   g.fillStyle='#ffce50';g.beginPath();g.arc(0,0,17,0,Math.PI*2);g.fill();g.stroke();
   for(const y of [-4,3]){
    g.beginPath();g.moveTo(-7,y+3);g.lineTo(0,y-2);g.lineTo(7,y+3);g.stroke();
   }
   g.restore();
  }else if(goal&&distance(p,goal)>3.6)pin(goal,'#ffcf4c','flag',0);
 }
 function bound(cam,w,h){
  return {x:clamp(cam.x,west,east),z:clamp(cam.z,north,south),
   zoom:clamp(cam.zoom,Math.max(2.6,Math.min(w/82,h/42)),Math.max(62,w/11))};
 }
 return {get active(){return !hud.hidden},bounds:portBounds,reset,clear,tap,tick,draw,bound,
  detach(){following=false;update()}};
}
