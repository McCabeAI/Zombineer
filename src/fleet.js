// Vehicles are scenery. Store one pose per vehicle, shared by the mesh,
// software renderer, contact shadows and the vegetation clearance check.
import {motorModels,motorSizes} from './motorpool.js';
import {machineModels,machineSizes} from './machinery.js';
import {serviceModels,serviceSizes} from './service-fleet.js';
import {parkAtSites} from './parking.js';
import {parkAlongRoads} from './roadside.js';
import {box,intersects} from './districts.js';
import {waterline} from './region.js';
import {TILE} from './valley.js';

export const vehicleModels={...motorModels,...machineModels,...serviceModels};
export const vehicleSizes={...motorSizes,...machineSizes,...serviceSizes};
export const vehicleShadows=Object.fromEntries(Object.entries(vehicleSizes)
 .map(([type,[w,d]])=>[type,[w*.74,d*.61]]));

const tile=n=>Math.floor(n/TILE),key=(i,j)=>i*16384+j;
const empty=[];
export function makeFleet(){
 const vehicles=[],tiles=new Map();
 const inTile=(i,j)=>tiles.get(key(i,j))||empty;
 function park(area,type,x,z,yaw,variant){
  const [w,d]=vehicleSizes[type],b=box(x,z,yaw,w/2,d/2);
  if(waterline(x,z)<b.rad+1)return false;
  if(inTile(tile(x),tile(z)).some(a=>intersects(a,b,.18)))return false;
  vehicles.push({area,type,x,z,yaw,variant,scale:1,vehicle:true,unlisted:true});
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
