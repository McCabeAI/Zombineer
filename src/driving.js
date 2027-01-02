import {mph,speedLabel,feetLeft} from './units.js';
import {clamp,RISE,RUN,worldAt,screenAt} from './camera.js';
import {fleet,vehicleSizes} from './fleet.js';
import {canRun} from './vehicle-mix.js';
import {wreckMotion} from './crash.js';
import {skidEffects} from './skid-effects.js';
import {terrainEditor} from './terrain-editor.js';
import {digTest} from './dig-test.js';
import {dozerTest} from './dozer-test.js';
import {actors} from './driver.js';
import {ridge} from './worksite.js';
import {ridgeDozer} from './ridge-dozer.js';
import {ridgeDrive} from './ridge-drive.js';
import {outingTest} from './outing-test.js';
import {driveBounds,planTrip} from './drive-route.js';
import {journey,speedSteps} from './drive-motion.js';
import {box} from './districts.js';
import {clash,vehicle} from './solids.js';
import {live,changeAt} from './lay.js';
import {sites} from './sites.js';
import {roughGround} from './rough-ground.js';
import {roughRide,slides} from './rough-ride.js';
import {vehicleNames} from './vehicle-speeds.js';

const {west,east,north,south}=driveBounds;
const within=p=>p.x>=west&&p.x<=east&&p.z>=north&&p.z<=south;
const pose=p=>actors.moved.get(p)??p;
const ready=p=>canRun(p)&&p.condition==='functioning'&&!pose(p).crashed;
const labels=vehicleNames;
const el=id=>document.getElementById(id);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// What has been dug or piled, anywhere on the map.
const ground=roughGround(()=>ridge.world,()=>sites.version);
const rise=(x,z)=>changeAt(ridge.world,x,z);
// Crews and their machines, in map metres. Dirt is ground, not a thing.
const standing=p=>live.flatMap(({x,z,site})=>!site||Math.abs(x-p.x)>45||Math.abs(z-p.z)>45?[]:site.space.movers().filter(s=>s.of!=='heap'&&!s.over&&s.hi>.2).map(s=>({...s,x:s.x+x,z:s.z+z,lo:-9,hi:9}))).concat(sites.crew.rover&&Math.hypot(sites.crew.rover.x-p.x,sites.crew.rover.z-p.z)<45?[{...sites.crew.rover,of:'excavator',lo:-9,hi:9}]:[]);
const shape=(car,p)=>vehicle(car.type,{x:p.x,z:p.z,yaw:p.yaw},'car').map(s=>({...s,lo:-9,hi:9}));
const door=(p,side)=>({x:p.x+side*1.8*Math.cos(p.yaw),z:p.z-side*1.8*Math.sin(p.yaw)});
const screen=screenAt;
const goldRadius=s=>Math.max(12,s*.83);
const pinOffset=13;

// Use one continuous target from the number above the helmet to the near
// edge of the ring. Keep it finger-sized even in the city overview.
function survivorBox(person,dims){
 const [cx,feet]=screen(person,dims);
 const [,top]=screen(person,dims,1.9);
 const r=goldRadius(dims.cam.zoom),half=Math.max(32,r+9);
 return {left:cx-half,right:cx+half,top:top-pinOffset-24,bottom:feet+Math.max(22,r*.67+10)};
}
export function hitsSurvivor(person,dims,x,y){
 const b=survivorBox(person,dims);
 return x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom;
}
function carBox(car,dims){
 const p=pose(car),s=dims.cam.zoom,[x,y]=screen(p,dims);
 const [w,d]=vehicleSizes[car.type],c=Math.abs(Math.cos(p.yaw)),a=Math.abs(Math.sin(p.yaw));
 const half=Math.max(24,(w*c+d*a)*s/2+5),depth=(w*a+d*c)*s*RISE/2;
 const [,marker]=screen(p,dims,car.type==='bulldozer'?2.9:1.8);
 return {left:x-half,right:x+half,top:Math.min(marker-pinOffset-20,y-depth-1.5*RUN*s),bottom:y+depth+12};
}

export function drivingTest(view,camera,invalidate){
 const section=el('drive-test'),hud=el('drive-hud'),center=el('center-drive');
 const field=el('drive-field');
 const pick=el('pick-survivor');
 const pace=el('drive-pace'),faster=el('faster'),slower=el('slower');
 const speed=el('target-speed'),risk=el('crash-risk'),road=el('road-state');
 const overlay=document.createElement('canvas');
 overlay.setAttribute('aria-hidden','true');
 field.append(overlay);
 const vehicles=fleet.vehicles.filter(within);
 const cars=fleet.groups.cars.filter(within);
 const taxi=cars.find(p=>p.type==='taxi'&&canRun(p));
 let saved,phase,chosen,walk,ride,following=false,goal,notice,dirty=false;
 const effects=skidEffects();
 let level=0,steps=[],wreck,car,settling=false,waited=0,room;
 // Each visible actor has its own native control. Its identity survives a
 // touch without having to infer what was tapped from the camera on release.
 function target(label,activate){
  const button=document.createElement('button');
  button.type='button';button.hidden=true;
  button.setAttribute('aria-label',label);
  button.onclick=activate;
  field.append(button);
  return button;
 }
 const common={view,camera,invalidate,target,place,screen,survivorBox,carBox};
 const port=dozerTest(common),mine=digTest(common),editor=terrainEditor(common),haul=ridgeDrive(common),errand=outingTest(common);
 let trial;
 const survivor=target('Select survivor on map',selectSurvivor);
 const handles=cars.filter(canRun).map(car=>[car,target('Board '+labels[car.type].toLowerCase(),()=>{
  if(phase==='car'&&ready(car))board(car);
 })]);
 function place(button,box,w,h){
  button.hidden=!box||box.right<0||box.left>w||box.bottom<0||box.top>h;
  if(button.hidden)return;
  const {left,top,right,bottom}=box;
  const style='left:'+left+'px;top:'+top+'px;width:'+(right-left)+'px;height:'+(bottom-top)+'px';
  if(button.getAttribute('style')!==style)button.setAttribute('style',style);
 }
 function placeTargets(dims){
  const {w,h}=dims;
  place(survivor,phase==='person'&&survivorBox(actors.person,dims),w,h);
  for(const [car,button] of handles)
   place(button,phase==='car'&&ready(car)&&carBox(car,dims),w,h);
 }
 function message(stage,title,detail){
  for(const [id,text] of [['stage',stage],['instruction',title],['detail',detail]]){
   const node=el('drive-'+id);
   if(node.textContent!==text)node.textContent=text;
  }
 }
 function speedPanel(){
  const driving=phase==='driving',segment=ride?.segment;
  const terrain=[];
  const urgent=driving&&level===4&&segment.shoulder<=140&&ride.speed>17;
  if(urgent)terrain.push('Rough ground ahead');
  else if(driving){
   if(car.on&&!car.waiting)terrain.push('Dug ground');
   else if(segment.offroad)terrain.push('Off road');
   if(segment.turn)terrain.push('Turn');
   if(segment.avoiding)terrain.push('Dodging');
  }
  const situation=terrain.join(' · ');
  if(road.textContent!==situation)road.textContent=situation;
  const show=phase==='destination'||phase==='arrived'||driving&&!ride.reverse;
  if(pace.hidden===show){
   pace.hidden=!show;hud.classList.toggle('has-pace',show);
  }
  if(!show)return;
  const target=(level?'Target ':'Cruise ')+mph(steps[level])+' mph';
  const severity=level===4?4:!driving?Math.min(3,level):!ride.risk?0:
   ride.risk>.12?4:ride.risk>.035?3:ride.risk>.009?2:1;
  const warning=urgent?'Brake now':level===4?'Reckless':['No crash risk','Low crash risk','Moderate risk','High crash risk','Severe risk'][severity];
  if(speed.textContent!==target)speed.textContent=target;
  if(risk.textContent!==warning){risk.textContent=warning;pace.dataset.risk=severity}
  if(slower.disabled!==(level===0))slower.disabled=level===0;
  if(faster.disabled!==(level===steps.length-1))faster.disabled=level===steps.length-1;
 }
 function changeSpeed(delta){
  if(phase!=='destination'&&phase!=='arrived'&&phase!=='driving'||ride?.reverse&&phase==='driving')return;
  level=clamp(level+delta,0,steps.length-1);
  if(phase==='driving')ride.setLevel(level);
  status();
 }
 faster.onclick=()=>changeSpeed(1);
 slower.onclick=()=>changeSpeed(-1);
 function status(){
  const name=labels[chosen?.type];
  const title='Eastport  ·  ';
  const vehicle=chosen&&name+'  ·  Top '+mph(chosen.topKph)+' mph';
  hud.dataset.phase=phase;
  pick.hidden=phase!=='person';
  center.setAttribute('aria-pressed',String(following));
  if(phase==='person')message(title+'1 / 3','Tap the survivor',notice||'Look for the yellow hard hat');
  if(phase==='car')message(title+'2 / 3','Tap a working car',notice||(!cars.some(ready)?'No working cars. Exit and adjust Vehicles.':ready(taxi)?'Choose a car with a green check':'Find a green check in City view'));
  if(phase==='destination')message(vehicle+'  ·  3 / 3','Tap a destination',notice||(walk?'Walking to the '+name.toLowerCase()+' · Choose a stop now':'Try City view for a longer trip'));
  if(phase==='driving')message(vehicle,car.waiting?'Waiting':ride.reverse?'Reversing':Math.abs(ride.pose.skid)>.16?'Skidding':'Driving',
   car.waiting?'Somebody is in the way':speedLabel(ride.speed)+'  ·  '+feetLeft(ride.remaining)+'  ·  '+Math.ceil(ride.seconds)+' s');
  if(phase==='stuck')message(vehicle,'Stuck',notice||'Tap behind it to back out, or tow it out');
  if(phase==='arrived')message(vehicle,goal?.near?'Parked nearby':'Arrived',notice||'Tap another stop or get out');
  if(phase==='impact')message(vehicle,ride.pose.airborne?'Airborne':wreck.kind,
   speedLabel(wreck.entry??ride.impact.speed)+' at impact · Lost control');
  if(phase==='crashed')message(vehicle,wreck.kind,notice||name+' disabled · Get out or reset');
  el('tow-out').hidden=phase!=='stuck';
  el('get-out').hidden=phase!=='stuck'&&phase!=='crashed'&&phase!=='arrived'&&!(phase==='destination'&&!walk);
  speedPanel();
 }
 function set(next,note=''){
  phase=next;notice=note;dirty=true;actors.rolling=phase==='driving'||phase==='impact'?chosen:null;status();placeTargets(view());
 }
 function selectSurvivor(){
  if(phase==='person'&&actors.person)set('car',ready(taxi)?'Survivor selected · Tap the green check':'');
 }
 pick.onclick=selectSurvivor;
 // Digs are read from the save as they come into sight. A driver has to know
 // about all of them before setting off.
 const survey=()=>sites.load({x:(west+east)/2,z:(north+south)/2},310)?.then(()=>invalidate());
 const home=()=>({x:taxi.x,z:taxi.z+1,zoom:Math.min(26,view().w/18,view().h/19)});
 function reset(){
  effects.reset();actors.moved.clear();actors.rolling=null;walk=ride=chosen=goal=wreck=car=null;settling=false;survey();
  actors.person={x:taxi.x-1.9,z:taxi.z+4.5,yaw:.4,step:0};
  following=false;
  invalidate();camera().frame(home());set('person');
 }
 function enter(mode,label,area){
  trial=mode;
  section.setAttribute('aria-label',label);
  field.setAttribute('aria-label',area);
  hud.hidden=!!mode;
  saved=view();section.hidden=false;
  document.querySelector('main').classList.add('testing');
  if(mode)(mode.open??mode.reset)();else reset();
 }
 el('test-drive').onclick=()=>enter(null,'Eastport driving test','Eastport streets');
 el('test-dozer').onclick=()=>enter(port,'Port bulldozer test','Port approach');
 el('terrain').onclick=async()=>{
  await ridgeDozer.ready;
  if(section.hidden)enter(editor,'Terrain editor','Iron Ridge worksite');
 };
 // Digging and driving share one worksite, so swap tools without leaving.
 function swap(mode,label){
  trial.clear();trial=mode;section.setAttribute('aria-label',label);mode.open();
 }
 const driveRidge=el('earth-drive');
 driveRidge.onclick=async()=>{
  driveRidge.disabled=true;
  try{await ridgeDozer.bring();if(trial===editor&&!ridgeDozer.busy)swap(haul,'Iron Ridge bulldozer')}
  catch(err){console.warn(err);if(trial===editor)editor.say('This browser can’t run the bulldozer')}
  driveRidge.disabled=ridgeDozer.busy;
 };
 el('ridge-dig').onclick=()=>swap(editor,'Terrain editor');
 el('test-dig').onclick=()=>enter(mine,'Iron Ridge excavator test','Excavation site');
 el('test-crew').onclick=()=>enter(errand,'Send a crew','Whole map');
 el('leave-drive').onclick=()=>{
  trial?.clear();trial=null;actors.dig=ridge.site;
  survivor.hidden=true;
  for(const [,button] of handles)button.hidden=true;
  section.hidden=true;
  document.querySelector('main').classList.remove('testing');
  actors.person=null;effects.reset();actors.moved.clear();actors.rolling=null;walk=ride=chosen=goal=wreck=car=null;settling=false;
  invalidate();camera().frame(saved.cam,saved.w===view().w&&saved.h===view().h?saved.name:null);
 };
 el('reset-drive').onclick=reset;
 function overview(){
  following=false;
  const {w,h}=view(),zoom=Math.min((w-26)/(east-west),(h-(h<540?165:247))/((south-north)*RISE));
  camera().frame({x:(west+east)/2,z:(north+south)/2+(h<540?17:45)/(RISE*zoom),zoom});
  status();
 }
 el('overview-drive').onclick=overview;
 function focus(){
  const p=actors.person??pose(chosen);
  following=true;camera().frame({x:p.x,z:p.z,zoom:Math.min(18,view().w/28,view().h/25)});status();
 }
 center.onclick=focus;
 el('get-out').onclick=()=>{
  const p=pose(chosen),out=vehicleSizes[chosen.type][1]/2+.8,up=rise(p.x,p.z)+(p.lift??0);
  const end=k=>({x:p.x+k*out*Math.sin(p.yaw),z:p.z+k*out*Math.cos(p.yaw)}),spots=[door(p,-1),door(p,1),end(-1),end(1)].filter(within),crowd=standing(p);
  // Nobody climbs out into a bank, or onto somebody.
  const side=spots.find(q=>Math.abs(rise(q.x,q.z)-up)<1&&[[.35,0],[-.35,0],[0,.35],[0,-.35]].every(([a,b])=>Math.abs(rise(q.x+a,q.z+b)-rise(q.x,q.z))<.35)&&!crowd.some(s=>Math.hypot(s.x-q.x,s.z-q.z)<(s.r??Math.hypot(s.w,s.d))+.45))??(car?.on?spots[0]:undefined);
  if(!side)return set(phase,spots.length?'No room to get out here':'Move away from the edge to get out');
  actors.person={...side,yaw:p.yaw,step:0};
  chosen=goal=ride=null;set('person');focus();
 };
 function selectCar(x,y){
  const dims=view(),s=dims.cam.zoom;
  let best=Infinity,car;
  for(const p of vehicles){
   const q=pose(p),[u,v]=screen(q,dims,.65);
   const dx=(x-u)/s,dz=(y-v)/(RISE*s);
   const [w,d]=vehicleSizes[p.type],c=Math.cos(q.yaw),sn=Math.sin(q.yaw);
   const du=Math.max(0,Math.abs(dx*c-dz*sn)-w*.5);
   const dv=Math.max(0,Math.abs(dx*sn+dz*c)-d*.5);
   const miss=Math.hypot(du,dv)*s;
   const [mx,my]=screen(q,dims,1.8);
   const score=Math.min(miss+.03*Math.hypot(x-u,y-v),ready(p)&&cars.includes(p)?Math.hypot(x-mx,y-my+pinOffset):Infinity);
   if(score<best&&score<Math.max(19,s*.6)){best=score;car=p}
  }
  if(!car)return set('car','Tap a car with a green check');
  if(!cars.includes(car)||!ready(car)){
   return set('car',pose(car).crashed?'Disabled in the crash':car.condition==='fixable'?'This vehicle needs repairs':'This vehicle is unavailable');
  }
  board(car);
 }
 function board(car){
  const p=pose(car);
  const doors=[door(p,-1),door(p,1)].sort((a,b)=>dist(actors.person,a)-dist(actors.person,b));
  const near=dist(actors.person,doors[0])<.45;
  if(!near){
   const paths=doors.map(d=>planTrip(actors.person,d,actors.moved,true,[],ground.changed(driveBounds))).filter(Boolean);
   paths.sort((a,b)=>a.seconds-b.seconds);
   if(!paths.length)return set('car','No clear path to that car');
   walk=journey(paths[0],actors.person,true);
  }else actors.person=null;
  chosen=car;level=0;steps=speedSteps(car.topKph);
  set('destination');
 }
 function drive(){
  const from=pose(chosen),crowd=standing(from).filter(s=>Math.hypot(s.x-from.x,s.z-from.z)>2.9+(s.r??Math.hypot(s.w,s.d))).map(s=>box(s.x,s.z,s.yaw??0,s.r??s.w,s.r??s.d));
  const route=planTrip(chosen,goal,actors.moved,false,crowd,ground.changed(driveBounds));
  if(!route){goal=null;return set('destination','No clear route. Try a different spot.')}
  goal.near=dist(route.points.at(-1),goal)>.6;
  const start={x:from.x,z:from.z,yaw:from.yaw};
  // Where a wreck may slide to without ending up in something or somebody.
  room=(x,z)=>{
   if(route.clear&&!route.clear(x,z))return false;
   const crowd=standing(start);return !crowd.length||!clash(shape(chosen,{...start,x,z}),crowd);
  };
  for(const k of ['lift','pitch','roll','pivot'])if(from[k]!==undefined)start[k]=from[k];
  car=roughRide(start,chosen.type,ground,car?.firm);waited=0;settling=false;
  actors.moved.set(chosen,start);invalidate();
  ride=journey(route,start,false,{topKph:chosen.topKph,level});following=true;set('driving');
  const {cam,w,h}=view();
  if(cam.zoom<4||Math.hypot(cam.x-start.x,cam.z-start.z)*cam.zoom>w*.55)
   camera().frame({x:start.x,z:start.z,zoom:Math.min(12,w/43,h/34)});
 }
 // Is anybody on the line ahead, within this many metres?
 function inWay(reach){
  const crowd=standing(ride.pose);if(!crowd.length)return false;
  let gone=0,last=ride.pose;
  for(const p of ride.trail()){
   gone+=dist(p,last);last=p;
   // A little room in front, and none to spare at the sides.
   if(p!==ride.pose&&clash(shape(chosen,p).map(b=>({...b,w:b.w+.1,d:b.d+.3})),crowd))return true;
   if(gone>reach)break;
  }
  return false;
 }
 el('tow-out').onclick=()=>{
  const to={...car.firm};
  if(clash(shape(chosen,to),standing(to)))return set('stuck','Somebody is in the way. Try again');
  actors.moved.set(chosen,to);car=ride=goal=null;invalidate();set('destination','Back on firm ground');focus();
 };
 // Follow the finger down into a pit or up onto a pile.
 function touch(cam,x,y,w,h){
  const p=worldAt(cam,x,y,w,h);if(!ground.touched(p.x,p.z,4))return p;
  for(let d=4;d>-4;d-=.05){const q={x:p.x,z:p.z+d*RUN/RISE};if(d<=rise(q.x,q.z)+1e-5)return q}
  return p;
 }
 function tap(x,y){
  if(trial)return trial.tap(x,y);
  const dims=view(),{w,h,cam}=dims;
  if(phase==='person'){
   if(hitsSurvivor(actors.person,dims,x,y))selectSurvivor();
   else set('person','Tap the gold ring or use Select survivor');
  }else if(phase==='car')selectCar(x,y);
  else if(phase==='destination'||phase==='arrived'||phase==='stuck'){
   const p=touch(cam,x,y,w,h);
   if(!within(p))set(phase,'Choose a stop inside Eastport');
   else if(dist(p,pose(chosen))<.6)set(phase,'Choose a point farther away');
   else{
    goal=p;
    if(walk)set('destination','Stop set · Boarding the '+labels[chosen.type].toLowerCase());
    else drive();
   }
  }
  return true;
 }
 // A car left where the crew then digs or piles goes up or down with the ground.
 const rests=new Map();
 function rest(dt){
  let any=false;
  for(const c of rests.keys())if(!actors.moved.has(c))rests.delete(c);
  for(const [c,p] of actors.moved){
   if(c===actors.rolling||c===chosen&&settling){rests.delete(c);continue}
   const now=sites.version+live.filter(l=>Math.abs(l.x-p.x)<14&&Math.abs(l.z-p.z)<14).map(l=>','+l.soil.revision).join('');let r=rests.get(c);
   if(!r)rests.set(c,r={now,ride:null,busy:false});
   if(r.now!==now){r.now=now;r.ride??=roughRide(p,c.type,ground);r.busy=true}
   if(r.busy){r.busy=r.ride.settle(dt,()=>false);any=true}
  }
  return any;
 }
 function tick(dt){
  if(trial)return trial.tick(dt);
  const changed=dirty||!!walk||phase==='driving'||phase==='impact'||settling;
  const moving=phase==='driving'||phase==='impact';
  dirty=false;
  if(walk){
   if(walk.advance(dt)){
    actors.person=null;walk=null;set('destination');
    if(goal)drive();
   }
  }else if(phase==='driving'){
   if(car.advance(ride,dt,inWay)){
    level=0;settling=true;
    if(ride.crashed){
     // A bank stops a sliding wreck like a wall does, and so does whoever
     // is at work beside it.
     const {pose:p,impact}=ride,open=slides(p,chosen.type,ground);
     goal=null;wreck=wreckMotion(p,{...impact,clear:(x,z)=>room(x,z)&&open(x,z),turns:yaw=>{const crowd=standing(p);return !crowd.length||!clash(shape(chosen,{...p,yaw}),crowd)||!!clash(shape(chosen,p),crowd)}});
     set('impact');
    }else if(car.state==='hit'||car.state==='tipped'){
     goal=null;ride.pose.crashed=true;wreck={kind:car.state==='hit'?'Hit the bank':'Tipped over'};
     set('crashed');
    }else if(car.state==='stuck'){goal=null;set('stuck',ride.reverse?'It can’t back out of here. Tow it out':'')}
    else set('arrived');
   }
   else{
    // People move on. If they don't, look for a way round.
    waited=car.waiting?waited+dt:0;
    if(waited>5){waited=0;drive();if(phase==='destination')set('stuck','Somebody is in the way')}
    status();
   }
  }
  if(phase==='impact'){
   if(wreck.advance(dt)){
    car=roughRide(ride.pose,chosen.type,ground);settling=true;
    set('crashed');
   }
   else status();
  }else if(settling&&phase!=='driving')settling=!!car?.settle(dt,room);
  if(following&&changed){
   const p=actors.person??pose(chosen),{cam,w,h}=view();
   let zoom=cam.zoom;
   if(phase==='impact'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const close=Math.min(24,w/17,h/18);
    zoom+=Math.max(0,close-zoom)*(1-Math.exp(-3*dt));
   }
   camera().follow({x:p.x,z:p.z,zoom});
  }
  const sank=rest(dt);
  return effects.step(moving?ride.pose:null,dt)||sank||changed;
 }
 function bound(cam,w,h){
  if(trial)return trial.bound(cam,w,h);
  const zoom=clamp(cam.zoom,Math.max(.48,Math.min((w-26)/600,(h-150)/270)),Math.max(62,w/11));
  return {x:clamp(cam.x,west,east),z:clamp(cam.z,north,south),zoom};
 }
 function draw(){
  const dims=view(),{w,h,cam}=dims,s=cam.zoom;
  if(!trial&&(phase==='person'||phase==='car'))placeTargets(dims);
  const dpr=Math.min(2,devicePixelRatio);
  if(overlay.width!==Math.round(w*dpr)||overlay.height!==Math.round(h*dpr)){
   overlay.width=Math.round(w*dpr);overlay.height=Math.round(h*dpr);
  }
  const g=overlay.getContext('2d');
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
  g.lineJoin=g.lineCap='round';
  const gold='#ffcf4c',mint='#69f3b9',ink='#112f31';
  const {west,east,north,south}=trial?.bounds??driveBounds;
  const [left,top]=screen({x:west,z:north},dims);
  g.beginPath();g.rect(0,0,w,h);g.rect(left,top,(east-west)*s,(south-north)*s*RISE);
  g.fillStyle='#14303699';g.fill('evenodd');
  function ring(p,color,r){
   const [x,y]=screen(p,dims,trial?0:rise(p.x,p.z));
   g.beginPath();g.ellipse(x,y,r,r*.67,0,0,Math.PI*2);
   g.lineWidth=5;g.strokeStyle=ink;g.stroke();g.lineWidth=2.5;g.strokeStyle=color;g.stroke();
  }
  function pin(p,color,icon,height){
   const [x,v]=screen(p,dims,height+(trial?0:rise(p.x,p.z))),y=v-pinOffset;
   g.beginPath();g.arc(x,y,11,0,Math.PI*2);g.fillStyle=color;g.fill();
   g.strokeStyle=ink;g.lineWidth=2;g.stroke();
   g.fillStyle=ink;
   if(icon==='check'){
    g.beginPath();g.moveTo(x-5,y);g.lineTo(x-1,y+4);g.lineTo(x+6,y-4);
    g.lineWidth=3;g.stroke();
   }else if(icon==='flag'){
    g.fillRect(x-4,y-6,2,13);
    g.beginPath();g.moveTo(x-3,y-6);g.lineTo(x+7,y-2);g.lineTo(x-3,y+2);g.fill();
   }else{
    g.textAlign='center';g.textBaseline='middle';g.font='900 16px system-ui';g.fillText(icon,x,y);
   }
  }
  function line(j,color,dotted){
   if(!j)return;
   const points=j.trail();
   const [x,y]=screen(j.pose,dims);
   g.save();g.beginPath();g.rect(0,0,w,h);g.moveTo(x,y);
   g.ellipse(x,y,Math.max(8,s*(dotted?.83:2.5)),Math.max(6,s*(dotted?.56:1.68)),0,0,Math.PI*2);
   g.clip('evenodd');g.beginPath();
   for(const p of points)g.lineTo(...screen(p,dims,rise(p.x,p.z)));
   if(dotted)g.setLineDash([3,7]);
   g.strokeStyle='#0b2d32c9';g.lineWidth=6;g.stroke();
   g.strokeStyle=color;g.lineWidth=3;g.stroke();g.restore();
  }
  if(trial)return trial.draw(g,dims,ring,pin);
  effects.draw(g,(p,height=0)=>screen(p,dims,height+rise(p.x,p.z)),s);
  if(phase==='driving')line(ride,mint,false);
  if(walk)line(walk,gold,true);
  if(actors.person){
   ring(actors.person,gold,goldRadius(s));
   if(phase==='person')pin(actors.person,gold,'1',1.9);
  }
  if(phase==='car')for(const p of cars)if(ready(p)){
   ring(pose(p),mint,Math.max(10,2.5*s));pin(pose(p),mint,'check',1.8);
  }
  if(chosen&&phase!=='impact'&&!(phase==='driving'&&Math.abs(ride.pose.skid)>.16))ring(pose(chosen),phase==='crashed'?'#ff7459':mint,Math.max(8,s*2.5));
  if(goal&&phase!=='arrived')pin(phase==='driving'?ride.end:goal,gold,'flag',0);
 }
 return {field,get stroke(){return trial?.stroke},get active(){return !section.hidden},bound,tap,tick,draw,detach(){if(trial)return trial.detach();following=false;status()}};
}
