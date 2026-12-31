// Vehicles are scenery. Store one pose per vehicle, shared by the mesh,
// software renderer, contact shadows and the vegetation clearance check.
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

export const vehicleModels={...motorModels,...machineModels,...serviceModels,...crashModels,...rolledModels,...wreckModels};
export const vehicleSizes={...motorSizes,...machineSizes,...serviceSizes,...crashSizes,...rolledSizes,...wreckSizes};
export const vehicleShadows=Object.fromEntries(Object.entries(vehicleSizes)
 .map(([type,[w,d]])=>[type,[w*.74,d*.61]]));

// Keep the underlying vehicle and the face resting on the ground distinct
// from its mesh. A roof-down car still occupies one independent footprint.
const bodies={
 roofCar:['sedan','roof'],sideCar:['sedan','side'],smashedCar:['sedan','upright'],
 carShell:['sedan','upright'],fallenBike:['motorbike','side'],
 sideVan:['deliveryVan','side'],sideTanker:['fuelTruck','side'],sideTruck:['boxTruck','side'],
 tankWreck:['battleTank','upright'],humveeWreck:['humvee','upright'],thrownTurret:['turret','detached']
};
function appearance(type,variant){
 const [body,pose]=bodies[type]||[type,'upright'];
 const charred=type==='carShell'||type in wreckSizes||variant===3&&(type in crashSizes||type in rolledSizes);
 const damage=charred?'burned':type in bodies?'impact':variant===3?'worn':'intact';
 return {body,pose,damage};
}

// Rollovers belong along through roads. In a parking field we're more
// likely to find a stripped shell or a fallen motorcycle. Use a separate
// seed per spot so a substitution cannot move the rest of a settlement.
function roadsideDamage(area,type,x,z){
 const open=area==='county'||area==='highway';
 const urban=['city','mill','ford','larch','bell','heath'].includes(area);
 const lot=area==='mall'||area==='port';
 if(!open&&!urban&&!lot&&area!=='gravel')return type;
 const roll=rng(Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663))();
 if(type==='motorbike'&&roll<(open?.68:.42))return 'fallenBike';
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
 function park(area,type,x,z,yaw,variant,{scene,heading,shoulder}={}){
  if(!scene)type=roadsideDamage(area,type,x,z);
  const [w,d]=vehicleSizes[type],b=box(x,z,yaw,w/2,d/2);
  if(waterline(x,z)<b.rad+1)return false;
  // At a collision bumpers can be just centimetres apart. Keep the
  // wider gap elsewhere, including around the emergency response.
  const contact=scene==='pileup'&&['sideTruck','smashedCar','sideCar','roofCar','stationWagon'].includes(type);
  if(inTile(tile(x),tile(z)).some(a=>intersects(a,b,contact&&a.contact ? .005 : .18)))return false;
  b.contact=contact;
  const p={area,type,x,z,yaw,variant,...appearance(type,variant),scale:1,vehicle:true,unlisted:true};
  if(scene)p.scene=scene;
  if(heading!==undefined&&p.pose!=='upright')p.approach={heading,shoulder};
  vehicles.push(p);
  // Cover neighbouring vehicle centres and even the largest natural rocks.
  const r=b.rad+20;
  for(let i=tile(x-r);i<=tile(x+r);i++)for(let j=tile(z-r);j<=tile(z+r);j++){
   const id=key(i,j);
   if(!tiles.has(id))tiles.set(id,[]);
   tiles.get(id).push(b);
  }
  return true;
 }
 parkAtSites(park);
 parkAlongRoads(park,vehicleSizes);
 return {vehicles,inTile};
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
