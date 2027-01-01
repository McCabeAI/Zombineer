// The baseline pose is shared by the renderers, shadows and clearance checks.
import {vehicleSpeeds} from './vehicle-speeds.js';
import {quadModels,quadSizes} from './quad.js';
import {maintained,settings,roster,assignConditions} from './vehicle-mix.js';
import {busModels,busSizes} from './rammed-bus.js';
import {evacuate} from './port-queue.js';
import {implementModels,implementSizes} from './implements.js';
import {workScene} from './worksites.js';
import {motorModels,motorSizes} from './motorpool.js';
import {machineModels,machineSizes} from './machinery.js';
import {serviceModels,serviceSizes} from './service-fleet.js';
import {crashModels,crashSizes} from './crashed-cars.js';
import {rolledModels,rolledSizes} from './rolled-trucks.js';
import {wreckModels,wreckSizes} from './wreck-armor.js';
import {parkAtSites} from './parking.js';
import {parkAlongRoads} from './roadside.js';
import {box,intersects} from './districts.js';
import {waterline} from './region.js';
import {TILE,rng} from './valley.js';

export const vehicleModels={...quadModels,...busModels,...implementModels,...motorModels,...machineModels,...serviceModels,...crashModels,...rolledModels,...wreckModels};
export const vehicleSizes={...quadSizes,...busSizes,...implementSizes,...motorSizes,...machineSizes,...serviceSizes,...crashSizes,...rolledSizes,...wreckSizes};
export const vehicleShadows=Object.fromEntries(Object.entries(vehicleSizes)
 .map(([type,[w,d]])=>[type,[w*.74,d*.61]]));

// Keep the underlying vehicle and the face resting on the ground distinct
// from its mesh. A roof-down car still occupies one independent footprint.
const bodies={
 rammedBus:['transitBus','upright'],crushedCar:['sedan','upright'],
 roofCar:['sedan','roof'],sideCar:['sedan','side'],smashedCar:['sedan','upright'],
 carShell:['sedan','upright'],fallenBike:['motorbike','side'],
 sideVan:['deliveryVan','side'],sideTanker:['fuelTruck','side'],sideTruck:['boxTruck','side'],
 tankWreck:['battleTank','upright'],humveeWreck:['humvee','upright'],thrownTurret:['turret','detached']
};
// A cold engine is no promise of a working vehicle. This describes what
// the model shows, without simulating repairs, fuel or inventory.
const work=new Set(['farmTractor','harvester','bulldozer','excavator','forklift','dumpTruck']);
// Eight rural motorcycle pull-offs have space for a four-wheeler.
const quadStops=new Set(['north-store','west-fuel','dunes-store','dust','cabin-2','cabin-14','cabin-26','cabin-72']);
function appearance(type,variant,area,x,z,scene){
 const [body,pose]=bodies[type]||[type,'upright'];
 const charred=type==='carShell'||type in wreckSizes||variant===3&&(type in crashSizes||type in rolledSizes);
 if(type in bodies)return {body,pose,damage:charred?'burned':'impact'};
 const base={body,pose,damage:variant===3?'worn':'intact'};
 if(maintained.has(area)||type in implementSizes||type==='motorbike')return base;

 // Use a separate stream per vehicle. A new collision cannot repaint a
 // neighboring car, move a trailer or change the job it was doing.
 const rand=rng(Math.imul(Math.round(x*10),83492791)^Math.imul(Math.round(z*10),2654435761));
 const roll=rand(),civilian=type in motorSizes;
 let style;
 if(type==='quad'){
  if(roll<.25)return base;
  return {body,pose,damage:'disabled',visual:variant+4};
 }
 if(work.has(type)){
  // Most operators simply walked away from an unfinished job.
  if(roll<.73)return base;
  style=2;
 }else if(scene==='busCrash'||scene==='queue'){
  // The strongest blows in the tail came from behind.
  if(scene==='busCrash'||roll<.48)style=2;
  else style=civilian&&roll>=.89?3:1;
 }else{
  const nearCamp=Math.hypot(x,z)<2500;
  if(!nearCamp&&roll<(area==='base'?.03:.09))return base;
  if(!civilian)style=area==='camp'||rand()<(area==='base'?.23:.47)?2:1;
  else{
   const r=rand();
   style=r<.39?1:r<.72?2:3;
  }
 }
 // Keep paint independent of damage. The model caches in both renderers
 // use the same key, with four paints per damage shape.
 const disabled=civilian?style===3:style===2;
 return {body,pose,damage:disabled?'disabled':'dented',visual:variant+4*style};
}

// Rollovers belong along through roads. In a parking field we're more
// likely to find a stripped shell or a fallen motorcycle. Use a separate
// seed per spot so a substitution cannot move the rest of a settlement.
function roadsideDamage(area,type,x,z){
 const open=area==='county'||area==='highway';
 const urban=['city','mill','ford','larch','bell','heath'].includes(area);
 const lot=area==='mall'||area==='port';
 if(maintained.has(area))return type;
 const roll=rng(Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663))();
 if(type==='motorbike'&&quadStops.has(area))return 'quad';
 if(type==='motorbike')return Math.hypot(x,z)<2500||roll<(open?.86:.68)?'fallenBike':type;
 if(!open&&!urban&&!lot&&area!=='gravel')return type;
 if(open){
  if(type==='boxTruck'&&roll<.42)return 'sideTruck';
  if(type==='fuelTruck'&&roll<.32)return 'sideTanker';
  if(type==='deliveryVan'&&roll<.44)return 'sideVan';
  if(type==='humvee'&&roll<.31)return 'humveeWreck';
 }
 if(type!=='sedan'&&type!=='stationWagon')return type;
 if(lot)return roll<.11?'carShell':roll<.17?'smashedCar':type;
 if(roll<(open?.25:.055))return 'roofCar';
 if(roll<(open?.46:.095))return 'sideCar';
 if(roll<(open?.73:.24))return 'smashedCar';
 return type;
}

const tile=n=>Math.floor(n/TILE),key=(i,j)=>i*16384+j;
const empty=[];
export function makeFleet(){
 const vehicles=[],tiles=new Map();
 const inTile=(i,j)=>tiles.get(key(i,j))||empty;
 function reserve(b){
  // Include the margins of neighbouring tiles and the largest natural rocks.
  const {x,z}=b,r=b.rad+20;
  for(let i=tile(x-r);i<=tile(x+r);i++)for(let j=tile(z-r);j<=tile(z+r);j++){
   const id=key(i,j);
   if(!tiles.has(id))tiles.set(id,[]);
   tiles.get(id).push(b);
  }
 }
 function park(area,type,x,z,yaw,variant,{scene,heading,shoulder,job,rig}={}){
  if(!scene)type=roadsideDamage(area,type,x,z);
  const [w,d]=vehicleSizes[type],b=box(x,z,yaw,w/2,d/2);
  if(waterline(x,z)<b.rad+1)return false;
  // At a collision bumpers can be just centimetres apart. Keep the
  // wider gap elsewhere, including around the emergency response.
  const contact=scene==='busCrash'||scene==='pileup'&&['sideTruck','smashedCar','sideCar','roofCar','stationWagon'].includes(type);
  // Only the two halves of the same hitch may meet edge to edge.
  for(const a of inTile(tile(x),tile(z))){
   const gap=rig&&rig===a.rig ? 0 : contact&&a.contact ? .005 : .18;
   if(intersects(a,b,gap))return false;
  }
  if(rig)b.rig=rig;
  b.contact=contact;
  const p={area,type,x,z,yaw,variant,...appearance(type,variant,area,x,z,scene),scale:1,vehicle:true,unlisted:true};
  p.topKph=vehicleSpeeds[p.body];
  if(scene)p.scene=scene;
  if(job)p.job=job;
  if(rig)p.rig=rig;
  if(heading!==undefined&&p.pose!=='upright')p.approach={heading,shoulder};
  vehicles.push(p);
  reserve(b);
  return true;
 }
 parkAtSites(park);
 evacuate(park,vehicleSizes);
 parkAlongRoads(park,vehicleSizes);
 const jobs=vehicles.filter(p=>p.job).map(workScene);
 for(const job of jobs)if(job.pad)reserve(job.pad);
 const groups=roster(vehicles);
 assignConditions(groups,settings().mix);
 return {vehicles,inTile,jobs,groups};
}
export const fleet=makeFleet();
export function nearVehicle(boxes,x,z,r){
 for(const b of boxes){
  const dx=x-b.x,dz=z-b.z;
  const u=Math.max(0,Math.abs(dx*b.c-dz*b.s)-b.w);
  const v=Math.max(0,Math.abs(dx*b.s+dz*b.c)-b.d);
  if(u*u+v*v<(r+.25)**2)return true;
 }
 return false;
}
