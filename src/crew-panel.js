// Run the tree crew from the main loop wherever the camera is, and hand the
// renderers whatever is true at this moment.
import {actors} from './driver.js';
import {createWorld,openStorage} from './world-save.js';
import {SITE,siteKeys,treeCrew} from './tree-crew.js';
import {standing,working} from './crew-art.js';
import {pitchAt} from './camera.js';

const el=id=>document.getElementById(id);
const many=(n,one,more=one+'s')=>n+' '+(n===1?one:more);
export function crewPanel({view,visit,invalidate}){
 const card=el('crew'),open=el('tree-crew'),run=el('crew-run'),other=el('crew-other'),close=el('crew-close');
 let crew=null,last=null,seen=-1,watching=false,left=0,news='',newsTime=0,sure=0,told='';
 const text=(id,s)=>{if(el(id).textContent!==s)el(id).textContent=s};
 (async()=>{
  const storage=await openStorage(),world=createWorld(storage);
  await world.load(siteKeys()).catch(()=>{});
  crew=treeCrew(world);crew.world=world;
  actors.cut=crew.has;left=crew.cut.size;
  open.disabled=false;
  // A saved job comes back with its card, showing where it left off.
  if(crew.job.on||crew.cut.size)show();
 })();
 function show(){card.hidden=false;open.hidden=true;update()}
 function go(){
  const {w,h}=view(),zoom=Math.min(w/25,h/33);
  visit({x:SITE.x,z:SITE.z-1.5,zoom});
 }
 open.onclick=()=>{show();go()};
 close.onclick=()=>{card.hidden=true;open.hidden=false};
 run.onclick=()=>{
  sure=0;crew.job.on?crew.pause():crew.start();update();
 };
 other.onclick=()=>{
  if(!watching)return go();
  // Starting over deletes saved work, so it takes a second tap.
  if(!sure){sure=performance.now();return update()}
  sure=0;news='';crew.reset();update();
 };
 // Is the camera close enough to see the site, give or take a margin?
 function near(pad,reach=SITE.reach){
  const {cam,w,h}=view(),s=cam.zoom;
  return s>.85&&Math.abs(cam.x-SITE.x)<w*pad/s+reach&&Math.abs(cam.z-SITE.z)<h*pad/(s*pitchAt(s))+reach;
 }
 function update(){
  const {job,cut,logs,finished}=crew,n=cut.size,done=job.on&&finished;
  text('crew-cut',many(n,'tree')+' cut');
  text('crew-logs',many(logs,'log')+' in the pile');
  const now=news||(crew.world.failed?'Not saving in this browser':done?'No trees left in reach':job.on?'Crew is working':n?'Paused':'Ready to start');
  text('crew-now',now);
  card.dataset.news=String(!!news);
  text('crew-run',job.on?'Pause':n||logs?'Resume':'Start cutting');
  run.hidden=done;card.dataset.on=String(job.on);
  text('crew-other',!watching?'See crew':sure?'Erase all?':'Start over');
  other.hidden=watching&&!job.on&&!n;
 }
 // Returns true while something on screen is moving.
 function tick(now){
  const dt=last===null?0:Math.min(5,Math.max(0,(now-last)/1000));
  last=now;
  if(!crew)return false;
  crew.advance(dt);
  const {job,cut}=crew,inView=near(.5,8);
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
   if(near(1.2,SITE.reach+60))invalidate();
  }
  if(!card.hidden){
   const sign=[cut.size,crew.logs,job.on,crew.finished,watching,news,!!sure,crew.world.failed].join();
   if(sign!==told){told=sign;update()}
  }
  const active=near(.5)&&(!card.hidden||job.on||cut.size>0);
  if(active&&!actors.standing.length){actors.standing=standing(crew);invalidate()}
  actors.crew=active?working(crew):[];
  return active&&job.on&&!crew.finished;
 }
 return {tick,pauseClock(){last=null}};
}
