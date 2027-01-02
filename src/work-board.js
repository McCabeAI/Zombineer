// Joins the town's list to the crews that do the work, and hands the
// renderers whatever is true at this moment. Runs from the main loop wherever
// the camera is.
import {actors,digInView} from './driver.js';
import {createWorld,openStorage} from './world-save.js';
import {SITE,siteKeys,treeCrew,methods} from './tree-crew.js';
import {standing,working,makesWay} from './crew-art.js';
import {pitchAt} from './camera.js';
import {createTown} from './town.js';
import {campPeople} from './camp-people.js';
import {campGround} from './camp-ground.js';
import {errands} from './errands.js';
import {workList,spell} from './work-list.js';
import {crew as ridge,sites} from './sites.js';

// Camp's rack, the woods, the garden and the well.
const GROUND={x:13,z:-22,reach:45};
const views={wood:{x:8,z:-26,span:26},fix:{x:3,z:-15,span:22},garden:{x:-2,z:-8,span:24},water:{x:4,z:3,span:26}};
const STUCK='The pickup can’t get out';
// What the ground job does, in the player's own terms.
const shaping=p=>p.cuts||p.sloped?'Shape ground':!p.raise?'Lower ground':p.level?'Raise ground':'Level ground';
export function workBoard({view,visit,invalidate}){
 let yard=null,crew=null,town=null,screen=null,last=null,seen=-1,woods=0;
 (async()=>{
  const world=createWorld(await openStorage());
  await world.load([...siteKeys(),'work/town']).catch(()=>{});
  await sites.ready;
  crew=treeCrew(world);
  town=createTown(world,campPeople(crew),ridge);
  yard=campGround(sites,crew);
  actors.cut=p=>crew.has(p)||makesWay(p);
  screen=workList({town,about,visit:show});
  invalidate();
 })();
 function about(id,row){
  if(id==='wood')return {detail:[methods[crew.job.method].name]};
  if(id==='fix'&&row)return {line:Math.round(row.done*100)+'% mended'};
  if(id!=='ground'||!ridge.job)return {};
  const {job,plan}=ridge,left=ridge.minutesLeft,name=job.clearing?'Clear trees to dig':shaping(plan),crewOf=plan.crew;
  return {name,line:ridge.stuck?ridge.stuck:row?.people.some(p=>!p.coming)&&left!==undefined?spell(left).replace(/^./,c=>c.toUpperCase())+' left':Math.floor(100*Math.min(.99,job.progress??job.moved/plan.kg))+'% done',
   done:Math.min(1,job.progress??job.moved/plan.kg),detail:[...ridge.pickup.trapped&&ridge.pickup.ours?[STUCK]:[],...crewOf.tools?.length?['Tools: '+crewOf.tools.join(', ')]:[]]};
 }
 function show(id){
  const editing=!document.getElementById('terrain-hud').hidden;
  if(id==='ground'){if(!editing)document.getElementById('terrain').click();return}
  if(editing)document.getElementById('leave-drive').click();
  const {w,h}=view(),{x,z,span}=id==='fetch'?{...ridge.pickup.place,span:26}:views[id];visit({x,z,zoom:Math.min(w/span,h/(span*1.2))});
 }
 function near(pad,reach=GROUND.reach){
  const {cam,w,h}=view(),s=cam.zoom;
  return s>.85&&Math.abs(cam.x-GROUND.x)<w*pad/s+reach&&Math.abs(cam.z-GROUND.z)<h*pad/(s*pitchAt(s))+reach;
 }
 // Returns true while something on screen is moving.
 function tick(now){
  const dt=last===null?0:Math.min(5,Math.max(0,(now-last)/1000));
  last=now;
  if(!town)return false;
  town.advance(dt);yard.tick(dt);screen.draw();
  // Who is on the way to the worksite, for the terrain editor.
  const here=ridge.job&&!ridge.present?town.view().list.find(r=>r.id==='ground')?.people??[]:[],short=(ridge.plan?.crew.fewest??1)-here.length,coming=here.find(p=>p.coming);
  ridge.sent=coming?coming.name+(here.length>1?' and '+(here.length-1)+' more are':' is')+(ridge.pickup.here?' in the pickup':' on the way'):here.length&&short>0?'Waiting for '+short+' more '+(short>1?'people':'person'):'';
  if(seen!==crew.changes||woods!==sites.wood.version){
   if(woods!==sites.wood.version)invalidate();
   seen=crew.changes;woods=sites.wood.version;actors.standing=standing(crew);
   if(near(1.2,GROUND.reach+60))invalidate();
  }
  const active=near(.5),there=ridge.pickup.moving&&(ridge.away||digInView(view()));
  actors.crew=active?working(crew):[];
  return active||there;
 }
 return {tick,get town(){return town},pauseClock(){last=null}};
}
