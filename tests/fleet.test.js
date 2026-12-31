import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Matrix4,Triangle,Vector3} from 'three';
import {createKit} from '../src/kit.js';
import {scenery,extras} from '../src/scenery.js';
import {fleet,vehicleSizes,vehicleModels,nearVehicle,makeFleet} from '../src/fleet.js';
import {TILE} from '../src/valley.js';
import {regionChunk} from '../src/wilds.js';
import {box,intersects} from '../src/districts.js';
import {waterline,settlements,sites} from '../src/region.js';
import {byways} from '../src/landmarks.js';
import {orchard} from '../src/orchard.mjs';
import {paddock} from '../src/paddock.mjs';
import {market} from '../src/rural-store.mjs';
import {fallow} from '../src/rural-field.mjs';
import * as homes from '../src/homes.js';
import * as farm from '../src/farm.js';
import * as works from '../src/waterworks.js';
import * as grove from '../src/grove.js';

const {vehicles}=fleet;
const {abs,hypot,floor}=Math;
const models={...extras,orchard,paddock,market,fallow,...homes,...farm,...works,...grove};
function mesh(type,v,lod=0){
 const k=createKit();
 models[type](k,lod,v);
 const g=k.finish();
 g.computeBoundingBox();
 return g;
}
test('vehicle bodies fit declared parking envelopes and retain ground contact at every detail level',()=>{
 assert.deepEqual(Object.keys(vehicleModels).sort(),Object.keys(vehicleSizes).sort());
 for(const [type,[w,d]] of Object.entries(vehicleSizes)){
  assert(vehicles.some(p=>p.type===type),type);
  for(let v=0;v<4;v++){
   let budget=Infinity;
   for(let lod=0;lod<3;lod++){
    const g=mesh(type,v,lod),key=[type,v,lod].join('/');
    const {min,max}=g.boundingBox;
    assert(min.x>=-w/2-.005&&max.x<=w/2+.005&&min.z>=-d/2-.005&&max.z<=d/2+.005,key);
    assert(abs(min.y)<.01&&max.y>(type==='fallenBike' ? .5 : 1),key);
    for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite),key);
    assert(g.index.count>0&&g.index.count<budget,key);
    assert(g.index.array.every(i=>i<g.attributes.position.count),key);
    budget=g.index.count;
    g.dispose();
   }
  }
 }
});

test('parking is deterministic and follows the uses of the sites',()=>{
 assert.deepEqual(makeFleet().vehicles,vehicles);
 assert.deepEqual(scenery.filter(p=>p.vehicle),vehicles);
 const types=area=>vehicles.filter(p=>p.area===area).map(p=>p.type);
 for(const p of settlements){
  assert(types(p.id).length>4,p.name);
  if(p.kind==='village')assert(types(p.id).includes('farmTractor'),p.name);
  if(p.kind==='town')assert(types(p.id).includes('policeCar'),p.name);
 }
 for(const [area,list] of Object.entries({
  city:['taxi','transitBus','ambulance','policeCar','fireEngine','motorbike'],
  'valley-fuel':['fuelTruck'],northwood:['logTruck','forklift'],mine:['dumpTruck','excavator','bulldozer'],
  base:['battleTank','jeep','humvee','armyTruck','armoredCarrier'],
  works:['forklift','boxTruck','dumpTruck'],port:['forklift','policeCar']
 }))for(const type of list)assert(types(area).includes(type),area+' '+type);
 const armor=vehicles.filter(p=>['armyTruck','battleTank','humvee','armoredCarrier'].includes(p.body)||p.type==='jeep'&&p.variant!==2);
 const posts=armor.filter(p=>p.area==='outpost'||p.area==='base');
 assert(posts.length>armor.length*.5&&posts.length<armor.length*.95);
 assert(vehicles.every(p=>p.unlisted&&Number.isFinite(p.yaw)&&p.variant>=0&&p.variant<4));
 assert(!vehicles.some(p=>['junction','hill'].includes(p.area)&&p.variant===3));
 const reserve=byways.buildings.find(p=>p.reserve);
 assert(!vehicles.some(p=>hypot(p.x-reserve.x,p.z-reserve.z)<100));
});

test('the Eastport wreck spans both lanes and contains individual bodies in close contact',()=>{
 const scene=vehicles.filter(p=>p.scene==='pileup');
 const truck=scene.find(p=>p.type==='sideTruck');
 assert(truck&&truck.area==='city'&&truck.x>sites.city.x);
 const shape=p=>box(p.x,p.z,p.yaw,...vehicleSizes[p.type].map(n=>n/2));
 for(const dz of [-1.78,1.78])assert(intersects(shape(truck),box(truck.x,sites.city.z+dz,0,5,.04)));
 const contact=scene.filter(p=>p!==truck&&intersects(shape(truck),shape(p),.1));
 assert(contact.length>=3);
 assert(contact.some(p=>p.pose==='roof'));
 assert(contact.some(p=>p.type==='smashedCar'));
 for(const type of ['policeCar','ambulance','fireEngine'])assert(scene.some(p=>p.type===type));
});

test('both lost and intact vehicles survive across the region with damage appropriate to each site',()=>{
 const posts=vehicles.filter(p=>p.area==='base');
 for(const p of posts.filter(p=>p.type==='tankWreck'&&p.variant%2===0)){
  const nearby=posts.filter(q=>q.pose==='detached'&&q.variant===p.variant&&hypot(q.x-p.x,q.z-p.z)<12);
  assert.equal(nearby.length,1);
 }
 assert(posts.some(p=>p.type==='tankWreck')&&posts.some(p=>p.type==='battleTank'));
 assert(vehicles.filter(p=>['outpost','junction','hill','camp'].includes(p.area)).every(p=>p.damage==='intact'));
 for(const area of ['highway','county','city']){
  const here=vehicles.filter(p=>p.area===area);
  assert(here.some(p=>p.pose==='roof')&&here.some(p=>p.damage==='intact'),area);
  assert(here.some(p=>p.pose==='side'&&p.body!=='motorbike'),area);
 }
 assert(vehicles.some(p=>p.pose==='roof'&&p.damage==='burned'&&p.body==='sedan'));
 for(const type of ['boxTruck','deliveryVan','fuelTruck'])assert(vehicles.some(p=>p.body===type&&p.pose==='side'));
});

test('the whole parked footprint is dry, separate from other vehicles and clear of generated growth',()=>{
 const occupied=[],tiles=new Map();
 for(const p of vehicles){
  const [w,d]=vehicleSizes[p.type],b=box(p.x,p.z,p.yaw,w/2,d/2);
  for(const u of [-w/2,w/2])for(const v of [-d/2,d/2]){
   assert(waterline(p.x+u*b.c+v*b.s,p.z-u*b.s+v*b.c)>0,p.area);
  }
  // Only the authored collision can close the usual 15 cm parking gap.
  // Never permit a body to intersect, even there.
  b.pileup=p.scene==='pileup';
  assert(occupied.every(q=>!intersects(b,q,b.pileup&&q.pileup ? .005 : .15)),p.area+' '+p.type);
  occupied.push(b);
  for(let i=floor((p.x-b.rad-5)/TILE);i<=floor((p.x+b.rad+5)/TILE);i++)
   for(let j=floor((p.z-b.rad-5)/TILE);j<=floor((p.z+b.rad+5)/TILE);j++)
    tiles.set(i+','+j,[i,j]);
 }
 for(const [i,j] of tiles){
  const parked=fleet.inTile(i,j);
  for(const p of regionChunk(i,j)){
   const radius=({tree:2.55,pine:2,fir:2,peak:8.36,mesa:6.4}[p.type]||.25)*p.scale;
   assert(!nearVehicle(parked,p.x,p.z,radius),p.type);
  }
 }
});

// Test actual authored walls, posts, fences and trees. Checking only model
// centres would miss overhangs and incorrectly reject an open loading bay.
test('vehicle envelopes clear solid geometry at authored locations',()=>{
 const cache=new Map(),tri=new Triangle(),obstacles=scenery.filter(p=>!p.vehicle);
 const conflicts=[];
 function cached(p){
  const key=p.type+':'+p.variant;
  if(!cache.has(key))cache.set(key,mesh(p.type,p.variant));
  return cache.get(key);
 }
 for(const p of vehicles){
  const [w,d]=vehicleSizes[p.type],h=cached(p).boundingBox.max.y;
  const bounds=new Box3(new Vector3(-w/2,.15,-d/2),new Vector3(w/2,h,d/2));
  const inv=new Matrix4().makeRotationY(-p.yaw);
  for(const q of obstacles){
   const dx=q.x-p.x,dz=q.z-p.z;
   if(abs(dx)>(q.site?96:22)||abs(dz)>(q.site?96:22))continue;
   const g=cached(q),r=g.boundingSphere.radius*q.scale+hypot(w,d)/2;
   const m=new Matrix4().makeRotationY(q.yaw).scale(new Vector3(q.scale,q.scale,q.scale));
   m.setPosition(dx,0,dz).premultiply(inv);
   const center=g.boundingSphere.center.clone().applyMatrix4(m);
   if(hypot(center.x,center.z)>r)continue;
   if(!bounds.intersectsBox(g.boundingBox.clone().applyMatrix4(m)))continue;
   const indices=g.index.array,points=g.attributes.position;
   for(let k=0;k<indices.length;k+=3){
    tri.a.fromBufferAttribute(points,indices[k]).applyMatrix4(m);
    tri.b.fromBufferAttribute(points,indices[k+1]).applyMatrix4(m);
    tri.c.fromBufferAttribute(points,indices[k+2]).applyMatrix4(m);
    if(tri.intersectsBox(bounds)){
     conflicts.push([p.area,p.type,vehicles.indexOf(p),q.type].join('/'));break;
    }
   }
  }
 }
 for(const g of cache.values())g.dispose();
 assert.deepEqual(conflicts,[]);
});
