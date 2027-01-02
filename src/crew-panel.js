// Ask for logs, see how long they will take and with what, then let the crew
// get on with it. Runs from the main loop wherever the camera is, and hands
// the renderers whatever is true at this moment.
import {actors} from './driver.js';
import {createWorld,openStorage} from './world-save.js';
import {SITE,YARD,siteKeys,treeCrew,treeKey,workKey,woods,methods} from './tree-crew.js';
import {standing,working,makesWay} from './crew-art.js';
import {pitchAt} from './camera.js';

// Camp's log rack, the woods and the way between them.
const GROUND={x:13,z:-35,reach:36},amounts=[6,12,24,48];
const el=id=>document.getElementById(id);
const many=(n,one)=>n+' '+one+(n===1?'':'s');
const about=minutes=>minutes===Infinity?'nobody on it':minutes<1?'under a minute':'about '+Math.round(minutes)+' min';
export function crewPanel({view,visit,invalidate}){
 const card=el('crew'),open=el('tree-crew'),run=el('crew-run'),other=el('crew-other'),close=el('crew-close'),kit=el('crew-kit');
 let crew=null,last=null,seen=-1,watching=false,left=0,news='',newsTime=0,sure=0,told='';
 let pick=1,plan=null,ends=0;
 const text=(id,s)=>{if(el(id).textContent!==s)el(id).textContent=s};
 (async()=>{
  const storage=await openStorage(),world=createWorld(storage);
  await world.load(siteKeys()).catch(()=>{});
  crew=treeCrew(world);crew.world=world;
  actors.cut=p=>crew.has(p)||actors.standing.length>0&&makesWay(p);left=crew.cut.size;
  kit.value=crew.job.pickup?'pickup':'';
  open.disabled=false;
  // A saved job comes back with its card, showing where it left off.
  if(crew.job.on||crew.cut.size)show();
 })();
 function show(){card.hidden=false;open.hidden=true;rethink();update()}
 // Work out the order on offer, or what is left of the one under way.
 function rethink(){
  if(crew.finished){while(pick&&amounts[pick-1]>=crew.most)pick--;plan=crew.plan(amounts[pick])}
  ends=crew.left();
 }
 function go(){
  const {w,h}=view(),zoom=Math.min(w/47,h/56);
  visit({x:GROUND.x,z:GROUND.z-(h>540?9:0),zoom});
 }
 open.onclick=()=>{show();go()};
 close.onclick=()=>{card.hidden=true;open.hidden=false};
 run.onclick=()=>{
  sure=0;
  if(crew.finished)crew.order(amounts[pick]);else crew.job.on?crew.pause():crew.start();
  rethink();update();
 };
 const more=n=>()=>{pick=Math.max(0,Math.min(amounts.length-1,pick+n));rethink();update()};
 el('crew-less').onclick=more(-1);el('crew-more').onclick=more(1);
 // For testing only. The last choice starts with the trees nearest the rack
 // already gone, since those are quickest by hand.
 kit.onchange=()=>{
  const near=kit.value==='far'&&crew.finished?woods().filter(p=>!crew.has(p)&&Math.hypot(p.x-YARD.x,p.z-YARD.z)<20):[];
  if(near.length){
   for(const {type,x,z,scale} of near){const k=treeKey({x,z});crew.world.set(k,[...crew.world.get(k)??[],{type,x,z,scale}])}
   const {job}=crew,{world}=crew;world.set(workKey(SITE),structuredClone(job));
   crew=treeCrew(world);crew.world=world;left=crew.cut.size;seen=-1;
  }
  crew.equip(kit.value!=='');rethink();update();
 };
 other.onclick=()=>{
  if(!watching)return go();
  // Starting over deletes saved work, so it takes a second tap.
  if(!sure){sure=performance.now();return update()}
  sure=0;news='';crew.reset();pick=1;rethink();update();
 };
 // Is the camera close enough to see the work, give or take a margin?
 function near(pad,reach=GROUND.reach){
  const {cam,w,h}=view(),s=cam.zoom;
  return s>.85&&Math.abs(cam.x-GROUND.x)<w*pad/s+reach&&Math.abs(cam.z-GROUND.z)<h*pad/(s*pitchAt(s))+reach;
 }
 // Are the woods themselves on screen?
 function sees(){
  const {cam,w,h}=view(),s=cam.zoom;
  return s>.85&&Math.abs(cam.x-SITE.x)<w*.46/s&&Math.abs(cam.z-SITE.z)<h*.44/(s*pitchAt(s));
 }
 function update(){
  const {job,cut,logs,waiting,finished,most}=crew,{goal,from,truck}=job;
  const planning=finished,none=planning&&!most;
  el('crew-amount').hidden=!planning||none;
  if(planning){
   text('crew-goal',none?'No more logs in reach':'Bring in '+many(plan.logs,'log'));
   text('crew-time',none?'':about(plan.best.minutes).replace(/^./,c=>c.toUpperCase())+' · '+plan.best.workers+' people');
   text('crew-how',none?'':plan.best.name);
   el('crew-less').disabled=!pick;el('crew-more').disabled=pick===amounts.length-1||amounts[pick]>=most;
  }else{
   text('crew-goal',(logs-from)+' of '+(goal-from)+' at Camp');
   text('crew-time','Logs waiting '+waiting+(job.pickup||truck.load?' · On truck '+truck.load:''));
   text('crew-how',methods[job.method].name);
  }
  text('crew-now',news||(crew.world.failed?'Not saving in this browser':planning?(logs?many(logs,'log')+' stacked at Camp':'Ready to start'):
   (job.on?'Done in ':'Paused · ')+about(ends)+(job.on?'':' left')));
  card.dataset.news=String(!!news);card.dataset.on=String(job.on&&!planning);
  text('crew-run',planning?'Start':job.on?'Pause':'Resume');run.hidden=none;
  text('crew-other',!watching?'See crew':sure?'Erase all?':'Start over');
  other.hidden=watching&&planning&&!cut.size;
 }
 // Returns true while something on screen is moving.
 function tick(now){
  const dt=last===null?0:Math.min(5,Math.max(0,(now-last)/1000));
  last=now;
  if(!crew)return false;
  const busy=!crew.finished;
  crew.advance(dt);
  if(crew.job.on)ends=Math.max(0,ends-dt/60);
  const {job,cut}=crew,inView=sees();
  if(busy&&crew.finished){news='All '+many(job.goal-job.from,'log')+' at Camp';newsTime=now;rethink()}
  if(inView!==watching){
   if(!inView)left=cut.size;
   else if(cut.size>left){news='+'+many(cut.size-left,'tree')+' since you left';newsTime=now}
   watching=inView;sure=0;
  }
  if(news&&now-newsTime>9000)news='';
  if(sure&&now-sure>4000)sure=0;
  if(seen!==crew.changes){
   seen=crew.changes;
   actors.standing=seen||cut.size||job.on||!card.hidden?standing(crew):[];
   // Scenery far outside the view is rebuilt anyway on the way back.
   if(near(1.2,GROUND.reach+60))invalidate();
  }
  if(!card.hidden){
   const sign=[cut.size,crew.logs,crew.waiting,job.truck.load,job.on,crew.finished,watching,news,!!sure,crew.world.failed,about(ends)].join();
   if(sign!==told){told=sign;update()}
  }
  const active=near(.5)&&(!card.hidden||job.on||cut.size>0);
  if(active&&!actors.standing.length){actors.standing=standing(crew);invalidate()}
  actors.crew=active?working(crew):[];
  return active&&job.on&&!crew.finished;
 }
 return {tick,pauseClock(){last=null}};
}
