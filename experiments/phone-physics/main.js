// Runs the trials, times them on this phone, and keeps the result.
import {loadRapier,loadBounce} from './engines.js';
import {createWorld,createTrials,createDozer,CAR,HALF} from './world.js';
import {bodyCrowd,lightCrowd} from './crowd.js';
import {createView,ZOMBIE_TRIANGLES} from './view.js';
const $=id=>document.getElementById(id),quick=new URLSearchParams(location.search).has('quick');
const SMOOTH=50,PLAYABLE=30;
// What we would call good enough to stay in the browser. Our proposal, not a rule Kevin set.
const BAR={bodies:200,crowd:1000};
let view,engines={},loop=null,hiddenAt=0,db=null;
const storage=window.claude?.use?window.claude.use('db').then(d=>db=d).catch(()=>null):Promise.resolve(null);

const nextFrame=()=>new Promise(r=>requestAnimationFrame(r));
// Calls tick once per frame for some seconds and reports real frame times.
async function measure(seconds,settle,tick){
 const gaps=[];let work=0,last=await nextFrame(),from=last,behind=0,owed=0;
 for(;;){
  const now=await nextFrame(),gap=now-last;last=now;
  owed+=gap/1000;let steps=Math.floor(owed*60+.01);owed=Math.max(0,owed-steps/60);
  if(steps>3){if(now-from>settle*1000)behind++;steps=3}
  const s=performance.now(),stop=tick(steps,Math.min(.05,gap/1000),now/1000);
  const spent=performance.now()-s;
  if(now-from>settle*1000){gaps.push(gap);work+=spent}
  if(gaps.length%15===1)$('fps').textContent=Math.round(1000/(gaps.slice(-15).reduce((a,b)=>a+b)/Math.min(15,gaps.length)));
  if(stop||now-from>=seconds*1000)break;
 }
 const sorted=[...gaps].sort((a,b)=>a-b),mean=gaps.reduce((a,b)=>a+b,0)/gaps.length||0;
 return {fps:+(1000/mean).toFixed(1),slowFrameMs:+(sorted[Math.floor(sorted.length*.95)]||0).toFixed(1),workMs:+(work/gaps.length).toFixed(2),behind:+(behind/gaps.length).toFixed(2)};
}
const say=text=>$('now').textContent=text;

function stage(engine){
 const world=createWorld(engine);view.clear();view.setGround(world.heights);
 return world;
}
async function trials(engine){
 const world=stage(engine),t=createTrials(world);view.look(1.5,-2,29);
 say(engine.name+': climb, ditch, tip and stack');
 const speed=await measure(13,.5,(steps,dt,now)=>{for(let n=0;n<steps;n++)t.step();view.draw(world,null,now)});
 const r={...t.result(),...speed};world.free();return r;
}
function circling(world){
 let d=createDozer(world,0,18,0),t=0,lost=0;
 for(let n=0;n<3;n++)world.add('car',{parts:CAR,at:[6+n*2.4,.65,18],yaw:n*.4,mass:1550});
 return {get body(){return d.body},get lost(){return lost},step(){
  if(d.body.y<-5){lost++;world.remove(d.body);d=createDozer(world,0,18,0)}
  t+=1/60;d.left=t<.5?0:2;d.right=t<.5?0:1.35;d.drive();
 }};
}
async function ramp(engine,kind,counts){
 const world=stage(engine),machine=circling(world),make=kind==='bodies'?bodyCrowd:lightCrowd,crowd=make(world,machine.body),rows=[];
 view.look(0,17,26);
 for(const count of counts){
  crowd.resize(count);say(engine.name+': '+count.toLocaleString()+(kind==='bodies'?' solid zombies':' light zombies'));
  const r=await measure(quick?1.2:3.6,quick?.4:1,(steps,dt,now)=>{
   for(let n=0;n<steps;n++){machine.step();if(kind==='bodies')crowd.step(machine.body);world.physics.step()}
   world.read();
   if(kind!=='bodies'){const b=machine.body;b.yaw=Math.atan2(2*(b.qx*b.qz+b.qw*b.qy),1-2*(b.qx*b.qx+b.qy*b.qy));crowd.step(b,dt)}
   view.draw(world,kind==='bodies'?null:crowd,now);
  });
  rows.push({count,...r});
  if(r.fps<28||r.behind>.3)break;
 }
 const lost=machine.lost;world.free();
 const most=limit=>rows.reduce((m,r)=>r.fps>=limit&&r.behind<.1?Math.max(m,r.count):m,0);
 return {rows,smooth:most(SMOOTH),playable:most(PLAYABLE),machineFellThrough:lost};
}
function open(running){
 $('panel').hidden=running;$('hud').hidden=!running;$('tools').hidden=true;
}
async function runAll(){
 open(true);hiddenAt=0;
 const result={version:1,at:new Date().toISOString(),quick,agent:navigator.userAgent,screen:[screen.width,screen.height,devicePixelRatio],cores:navigator.hardwareConcurrency||null,zombieTriangles:ZOMBIE_TRIANGLES,loadErrors:engines.errors};
 const {rapier,bounce}=engines,any=rapier||bounce;
 {const world=stage(any);view.look(1.5,-2,29);say('Checking the screen’s own speed');
  result.screenFps=(await measure(quick?1:2.2,.6,(s,d,now)=>view.draw(world,null,now))).fps;world.free();}
 if(rapier)result.rapier=await trials(rapier);
 if(bounce)result.bounce=await trials(bounce);
 if(rapier)result.rapierBodies=await ramp(rapier,'bodies',quick?[100,200]:[100,200,400,700,1000,1500]);
 if(bounce)result.bounceBodies=await ramp(bounce,'bodies',quick?[50,100]:[50,100,200,400,700]);
 result.crowd=await ramp(any,'light',quick?[500,1000]:[500,1000,2000,3000,4500,6000]);
 result.interrupted=!!hiddenAt;
 finish(result);
}
async function heat(){
 open(true);hiddenAt=0;
 const engine=engines.rapier||engines.bounce,world=stage(engine),machine=circling(world),solid=bodyCrowd(world,machine.body),light=lightCrowd(world,{x:0,z:-14});
 solid.resize(100);light.resize(700);view.look(0,14,28);
 const minutes=[],total=quick?2:5;
 for(let m=0;m<total;m++){
  say(`Heat test: minute ${m+1} of ${total}`);
  minutes.push(await measure(quick?1:60,0,(steps,dt,now)=>{
   for(let n=0;n<steps;n++){machine.step();solid.step(machine.body);world.physics.step()}
   world.read();light.step(machine.body,dt);view.draw(world,light,now);
  }));
 }
 world.free();
 finish({version:1,kind:'heat',at:new Date().toISOString(),quick,agent:navigator.userAgent,screen:[screen.width,screen.height,devicePixelRatio],minutes,interrupted:!!hiddenAt});
}

const num=(n,first)=>n?n.toLocaleString():'under '+first;
function summary(r){
 if(r.kind==='heat'){
  const a=r.minutes[0].fps,b=r.minutes.at(-1).fps;
  return {title:b>=a*.9?'Speed held for the whole run':'The phone slowed down as it warmed up',text:'This is 100 solid and 700 light zombies, minute by minute.',rows:r.minutes.map((m,i)=>['Minute '+(i+1),Math.round(m.fps)+' frames a second'])};
 }
 const limited=r.screenFps<40,e=r.rapier,good=e&&e.climbed&&e.stuck&&e.tipped&&e.stacked&&e.onTop,pass=good&&r.rapierBodies.playable>=BAR.bodies&&r.crowd.playable>=BAR.crowd;
 const rows=[];
 for(const [name,t,b] of [['Rapier',r.rapier,r.rapierBodies],['Bounce',r.bounce,r.bounceBodies]])if(t){
  const failed=[[t.climbed,'climb'],[t.stuck,'ditch'],[t.tipped,'tip'],[t.stacked,'stack'],[t.onTop,'stay on the ground']].filter(x=>!x[0]).map(x=>x[1]);
  rows.push([name+' machine trials',failed.length?'Failed: '+failed.join(', '):'All passed',failed.length]);
  rows.push([name+' solid zombies at 30+',num(b.playable,b.rows[0].count)]);
 }else rows.push([name,'Blocked on this page',1]);
 rows.push(['Light zombies at 50+',num(r.crowd.smooth,500)],['Light zombies at 30+',num(r.crowd.playable,500)]);
 return {title:r.interrupted?'The test was interrupted':limited?'Your phone is limiting its speed':pass?'This phone can carry it':'This phone struggled',
  text:r.interrupted?'The page was hidden partway, so these numbers are not reliable. Please run it again.':limited?'The screen only reached '+Math.round(r.screenFps)+' frames a second with nothing going on. Turn off Low Power Mode and run it again.':
   pass?`It passed every machine trial, ${BAR.bodies} solid zombies and ${BAR.crowd.toLocaleString()} light ones at 30 frames a second or better.`:`It fell short of our target: every Rapier machine trial, ${BAR.bodies} solid zombies and ${BAR.crowd.toLocaleString()} light ones at 30 frames a second or better.`,
  note:'Solid zombies push and get pushed like real objects. Light ones only keep apart and follow the ground, which suits the back of a crowd.',rows};
}
function finish(result){
 window.lastResult=result;
 const s=summary(result),box=$('result');box.textContent='';
 const el=(tag,text,cls)=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;box.append(e);return e};
 el('h1',s.title);el('p',s.text);
 const list=el('ul','');for(const [a,b,bad] of s.rows){const li=document.createElement('li'),v=document.createElement('b');li.textContent=a;v.textContent=b;if(bad)v.className='bad';li.append(v);list.append(li)}
 if(s.note)el('p',s.note);
 const saved=el('p','Saving the numbers for Claude…');
 const button=(text,act,cls)=>{const b=el('button',text,cls);b.onclick=act;return b};
 button('Drive the bulldozer',play);
 const copy=button('Copy the numbers',async()=>{try{await navigator.clipboard.writeText(JSON.stringify(result));copy.textContent='Copied'}catch{copy.textContent='Could not copy. A screenshot works too.'}},'quiet');
 button('Run the test again',runAll,'quiet');button('Try the 5-minute heat test',heat,'quiet');
 $('intro').hidden=true;box.hidden=false;open(false);$('panel').scrollTop=0;
 Promise.race([storage,new Promise(r=>setTimeout(r,15000))]).then(async()=>{
  if(!db)throw 0;
  await db.doc('results/r'+Date.now()).set(result);saved.textContent='Saved. Claude can read these numbers, so there is nothing to send.';
 }).catch(()=>saved.textContent='These numbers did not save. Tap Copy the numbers and paste them into the chat.');
}

// Free play: tap to drive, or tap to dig.
function play(){
 open(true);$('tools').hidden=false;say('Tap the ground to drive');
 const world=stage(engines.rapier||engines.bounce),engine=world.physics;
 const d=createDozer(world,0,12,Math.PI),crowd=bodyCrowd(world,{x:0,z:-20});let goal=null,digging=false,on=true,cx=0,cz=8;
 for(let n=0;n<5;n++)world.add('car',{parts:CAR,at:[n%2?4:-4,.65+(n>>1)*1.3,-9],yaw:n,mass:1550});
 const canvas=$('view');
 canvas.onpointerdown=e=>{
  const p=view.pick(e.clientX,e.clientY);if(Math.abs(p.x)>HALF-3||Math.abs(p.z)>HALF-3)return;
  if(digging){world.dig(p.x,p.z,1.9,.6);world.dig(p.x+3.4,p.z,1.7,-.5);view.setGround(world.heights)}else goal=p;
 };
 $('more').onclick=()=>{crowd.resize(Math.min(1500,crowd.count+100));say(crowd.count+' solid zombies')};
 $('dig').textContent='Dig: off';
 $('dig').onclick=()=>{digging=!digging;$('dig').textContent='Dig: '+(digging?'on':'off');say(digging?'Tap to dig. The dirt lands beside it':'Tap the ground to drive')};
 $('back').onclick=()=>{on=false};
 measure(1e9,0,(steps,dt,now)=>{
  const b=d.body;
  for(let n=0;n<steps;n++){
   d.left=d.right=0;
   if(goal){
    const dx=goal.x-b.x,dz=goal.z-b.z,far=Math.hypot(dx,dz),yaw=Math.atan2(2*(b.qx*b.qz+b.qw*b.qy),1-2*(b.qx*b.qx+b.qy*b.qy));
    if(far<1)goal=null;else{
     let turn=Math.atan2(dx,dz)-yaw;turn=Math.atan2(Math.sin(turn),Math.cos(turn));
     const go=Math.max(0,Math.cos(turn))*2.4,spin=Math.max(-1.3,Math.min(1.3,turn*1.6));d.left=go-spin;d.right=go+spin;
    }
   }
   d.drive();crowd.step(b);engine.step();
  }
  world.read();cx+=(b.x-cx)*.05;cz+=(b.z-cz)*.05;view.look(cx,cz-1,24);view.draw(world,null,now);
  return !on;
 }).then(()=>{canvas.onpointerdown=null;world.free();$('intro').hidden=!!window.lastResult;open(false)});
}

document.addEventListener('visibilitychange',()=>{if(document.hidden)hiddenAt=Date.now()});
addEventListener('error',e=>{$('start').textContent='Something broke: '+e.message});
try{
 view=createView($('view'));engines.errors=[];
 for(const [key,load] of [['rapier',loadRapier],['bounce',loadBounce]])try{engines[key]=await load()}catch(e){engines.errors.push(key+': '+e.message)}
 if(!engines.rapier&&!engines.bounce)throw Error(engines.errors.join('; '));
 const world=stage(engines.rapier||engines.bounce);createTrials(world);view.draw(world,null,0);world.free();
 $('start').textContent='Start the test';$('start').disabled=$('play').disabled=false;
 $('start').onclick=runAll;$('play').onclick=play;
}catch(e){$('start').textContent='This phone could not load the test: '+e.message}
