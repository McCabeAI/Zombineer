// Send a crew anywhere, to see how they park. Tap any place on the map, or
// let it pick one nobody has looked at. The work itself is a stand-in.
import {clamp,RISE,worldAt} from './camera.js';
import {feet} from './units.js';
import {actors} from './driver.js';
import {createOuting} from './outing.js';
import {ridge} from './worksite.js';
import {x as rx,z as rz} from './dig-site.js';
import {stops,stacks,bulk,makesWay} from './camp-ways.js';
import {sites,extent,waterline,eachLink,landings,nearCamp,countySites} from './region.js';
import {biome} from './relief.js';
import {bodyOf} from './park.js';
const {hypot,sin,cos,abs,min,max,sqrt,random,round,PI}=Math;
const el=id=>document.getElementById('crew-'+id);
const bounds=extent,RING=11.2;

// What only the running game knows: trees already cut, Camp's stacks, and the
// dig at Iron Ridge with everything that moves there.
function site(job){
 const extra=[],gone=new Set();let clear=()=>true;
 if(hypot(job.x,job.z)<160){
  for(const k in stacks){const [w,d]=bulk[k==='camp'?k:'woods'];extra.push({...stacks[k],w:w+.5,d:d+.5})}
  for(const k in stops)extra.push({...stops[k],w:bulk.pickup[0]+.3,d:bulk.pickup[1]+.6});
 }
 if(hypot(job.x-rx,job.z-rz)<100){
  for(const p of ridge.site.hidden??[])gone.add(p);
  // Keep off the dug ground, and out of the dump truck's way.
  extra.push({x:rx,z:rz,r:RING},{x:rx-19.5,z:rz+10,yaw:0,w:9,d:5});
  for(const s of ridge.space.movers())if(!s.over)extra.push(s.r?{x:s.x+rx,z:s.z+rz,r:s.r+.3}:{x:s.x+rx,z:s.z+rz,yaw:s.yaw,w:s.w+.3,d:s.d+.3});
 }
 return {extra,gone:p=>gone.has(p)||!!actors.cut?.(p)||makesWay(p),clear};
}
// Would the pickup be on top of somebody from another crew?
// Who and what belongs to other crews, for going round.
const others=()=>actors.crew.flatMap(q=>q.type==='crewPickup'?[{x:q.x,z:q.z,yaw:q.yaw,w:bulk.pickup[0]+.4,d:bulk.pickup[1]+.4}]:q.type==='driver'?[{x:q.x,z:q.z,r:.9}]:[]);
const truck=bodyOf('pickup');
const busy=p=>actors.crew.some(q=>{
 const big=q.type==='crewPickup';if(!big&&q.type!=='driver')return false;
 const dx=q.x-p.x,dz=q.z-p.z,c=cos(p.yaw),s=sin(p.yaw);
 return hypot(max(0,abs(dx*c-dz*s)-truck.w),max(0,abs(dx*s+dz*c)-truck.d))<(big?2.9:.7);
});

export function outingTest({view,camera,invalidate,screen}){
 const hud=el('hud'),out=createOuting({site,busy,others});
 let following=true,shown='',tries=0,wanted=null,seen=0;
 const say=(id,s)=>{if(el(id).textContent!==s)el(id).textContent=s};
 function frame(p,wide=34){
  const {w,h}=view(),low=w<600?74:30,zoom=min(40,w/wide,(h-170)/(wide*.95));
  return {x:p.x,z:p.z+low/(RISE*zoom),zoom};
 }
 function send(p,note=''){
  // Work in the dig itself is done from its edge.
  const d=hypot(p.x-rx,p.z-rz);
  out.send(d<RING?{x:rx,z:rz,r:RING}:{x:p.x,z:p.z});
  wanted={x:p.x,z:p.z,note};following=true;update();
 }
 const near=(p,r)=>{const a=random()*2*PI,d=r*sqrt(random());return {x:p.x+d*sin(a),z:p.z+d*cos(a)}};
 const picks={
  city:()=>near(sites.city,150),
  ridge:()=>near({x:rx,z:rz},45),
  // Woods with a road in reach, out of sight of any houses.
  woods:()=>{for(;;){const [a,b,u,v]=eachLink[Math.floor(random()*eachLink.length)],t=random(),p=near({x:a+(u-a)*t,z:b+(v-b)*t},45);if(biome(p.x,p.z)==='forest'&&waterline(p.x,p.z)>20&&![...landings,...nearCamp,...countySites].some(q=>hypot(q.x-p.x,q.z-p.z)<260))return p}},
  random:()=>{for(;;){const p={x:extent.west+random()*(extent.east-extent.west),z:extent.north+random()*(extent.south-extent.north)};if(waterline(p.x,p.z)>20)return p}}
 };
 const names={city:'Eastport',ridge:'Iron Ridge',woods:'the woods',random:'somewhere random'};
 for(const k in picks)el(k).onclick=()=>{const p=picks[k]();send(p,names[k]);camera().visit(frame(p,46))};
 el('focus').onclick=()=>{following=true;camera().frame(frame(out.truck??wanted??{x:0,z:0}))};
 function update(){
  const {phase,plan,error}=out;
  let state='Tap anywhere on the map',detail='The crew drives there and finds its own parking';
  const far=n=>round(feet(n))+' ft';
  if(out.thinking){state='Looking for a place to park';detail='Trying every spot the truck fits'}
  else if(error){state=error;detail='Tap somewhere else'}
  else if(phase==='coming'){const back=out.truck.gear<0;state=out.held?'Waiting for people to pass':back?'Backing in':'Driving in';detail='Picked from '+plan.choices.toLocaleString('en-US')+' ways to park'}
  else if(phase==='getting out'){state='Getting out';detail='Each on the side with room to open a door'}
  else if(phase==='working'){state='Parked';detail=far(plan.walk+plan.job.r)+' from tailgate to the work. Tap to send them on'}
  else if(phase==='boarding'){state='Getting back in';detail='Everyone aboard before it moves'}
  else if(phase==='leaving'){state=out.held?'Waiting for people to pass':'Driving out';detail='On to the next job'}
  say('stage','Send a crew  ·  Test');say('state',state);say('detail',detail);
 }
 function open(){hud.hidden=false;following=true;update();if(!out.truck)camera().frame(frame({x:28,z:-36},60))}
 function clear(){hud.hidden=true;actors.outing=[];invalidate()}
 function tick(dt){
  const {phase}=out,active=out.tick(dt);
  actors.outing=out.parts();
  if(phase!==out.phase){seen++;if(out.phase==='coming')following=true}
  update();
  // Stay with the truck, and ease toward the work as it pulls in.
  if(following&&out.truck&&(out.phase==='coming'||out.phase==='leaving')){
   const {cam}=view(),goal=frame({x:(out.truck.x*2+out.job.x)/3,z:(out.truck.z*2+out.job.z)/3},hypot(out.truck.x-out.job.x,out.truck.z-out.job.z)*.55+30),far=hypot(goal.x-cam.x,goal.z-cam.z)>150,k=far?1:1-Math.exp(-dt*2.6);
   camera().follow({x:cam.x+(goal.x-cam.x)*k,z:cam.z+(goal.z-cam.z)*k,zoom:cam.zoom*(goal.zoom/cam.zoom)**k});
  }
  return active||actors.outing.length>0;
 }
 function tap(u,v){const {cam,w,h}=view();if(cam.zoom<.4)return false;send(worldAt(cam,u,v,w,h));return true}
 function covered(p){
  const land=out.plan?.land;if(!p||!land)return false;
  let n=0;for(let d=1;d<18;d+=.5){const k=land.at(p.x,p.z+d);if(k>=0&&(land.wall[k]||d<10&&land.shade[k]))n++}
  return n>5;
 }
 function draw(g,dims,ring,pin){
  const s=dims.cam.zoom,{plan,phase}=out;
  if(plan&&phase!=='idle'&&s>3){
   const lines=(runs,a)=>{for(const {gear,line} of runs){g.beginPath();for(const p of line)g.lineTo(...screen(p,dims));g.lineWidth=5;g.strokeStyle='#0b2d3299';g.stroke();g.lineWidth=2.6;g.strokeStyle=gear>0?'#69f3b9':'#ffb14c';g.globalAlpha=a;g.stroke();g.globalAlpha=1}};
   if(phase==='coming')lines(plan.route.into,1);
   if(phase==='leaving')lines(plan.route.away,1);
   if(phase==='coming'){
    const p=out.spot,c=cos(p.yaw),n=sin(p.yaw);g.beginPath();
    for(const [a,b] of [[1,1],[1,-1],[-1,-1],[-1,1]])g.lineTo(...screen({x:p.x+a*1.15*c+b*2.65*n,z:p.z-a*1.15*n+b*2.65*c},dims));
    g.closePath();g.setLineDash([6,5]);g.lineWidth=2.5;g.strokeStyle='#fff3cc';g.stroke();g.setLineDash([]);
   }
  }
  const job=out.thinking||!out.job||out.error?wanted:out.job;
  // Behind a building or under trees, mark where they are.
  if(job&&(phase!=='working'||covered(out.truck)))pin(job,'#ffcf4c','flag',0);
 }
 function bound(cam,w,h){return {x:clamp(cam.x,extent.west,extent.east),z:clamp(cam.z,extent.north,extent.south),zoom:clamp(cam.zoom,min(w/130000,h/100000),max(62,w/11))}}
 return {open,reset:open,clear,tick,tap,draw,bound,bounds,out,detach(){following=false}};
}
