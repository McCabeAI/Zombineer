import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Matrix4,Triangle,Vector3} from 'three';
import {createKit} from '../src/kit.js';
import {scenery,extras} from '../src/scenery.js';
import {fleet,vehicleSizes,vehicleModels,nearVehicle,makeFleet} from '../src/fleet.js';
import {machineryDistance} from '../src/roadside.js';
import {fieldLanes} from '../src/field-lanes.js';
import {TILE} from '../src/valley.js';
import {regionChunk} from '../src/wilds.js';
import {box,intersects} from '../src/districts.js';
import {waterline,settlements,sites,crossing,eachLink,groundRoads,villagePoint} from '../src/region.js';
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
  const variants=new Set([0,1,2,3]);
  for(const p of vehicles)if(p.type===type&&p.visual!==undefined)variants.add(p.visual);
  for(const v of variants){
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
  if(p.kind==='village')assert.equal(types(p.id).includes('farmTractor'),hypot(p.x,p.z)>machineryDistance,p.name);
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
 assert(vehicles.filter(p=>['outpost','junction','hill'].includes(p.area)).every(p=>p.damage==='intact'));
 for(const area of ['highway','county','city']){
  const here=vehicles.filter(p=>p.area===area);
  assert(here.some(p=>p.pose==='roof')&&here.some(p=>p.damage==='intact'),area);
  assert(here.some(p=>p.pose==='side'&&p.body!=='motorbike'),area);
 }
 assert(vehicles.some(p=>p.pose==='roof'&&p.damage==='burned'&&p.body==='sedan'));
 for(const type of ['boxTruck','deliveryVan','fuelTruck'])assert(vehicles.some(p=>p.body===type&&p.pose==='side'));
});

const damaged=p=>['dented','disabled','impact','burned'].includes(p.damage);
test('ordinary transport shows recent damage even away from the evacuation',()=>{
 const equipment=['farmTractor','harvester','bulldozer','excavator','dumpTruck','forklift'];
 const machines=vehicles.filter(p=>equipment.includes(p.type));
 assert(machines.filter(damaged).length<machines.length/2);
 assert(machines.some(p=>p.damage==='disabled'));
 const daily=vehicles.filter(p=>!p.scene&&!equipment.includes(p.type)&&
  !['junction','hill','outpost'].includes(p.area)&&!['flatbed','cultivator','thrownTurret'].includes(p.type));
 assert(daily.filter(damaged).length>daily.length*.85);
 assert(daily.filter(p=>p.damage==='burned').length<daily.length*.15);
 for(const area of ['city','mill','ford','mall','highway','county','base','camp']){
  const here=daily.filter(p=>p.area===area);
  assert(here.filter(damaged).length>here.length*.7,area);
 }
 assert(daily.filter(p=>hypot(p.x,p.z)<2500).every(damaged));
 for(const p of vehicles.filter(p=>p.damage==='disabled'||p.damage==='dented')){
  assert(p.visual>=4&&p.visual%4===p.variant,p.type);
 }
 // An asset marked as damaged must actually have different geometry.
 for(const type of ['sedan','deliveryVan','pickup','transitBus','boxTruck','jeep','battleTank','farmTractor']){
  const p=vehicles.find(p=>p.type===type&&p.visual!==undefined);
  assert(p,type);
  const a=mesh(type,p.variant),b=mesh(type,p.visual);
  assert(!a.attributes.position.array.every((v,i)=>v===b.attributes.position.array[i])||
    a.attributes.position.count!==b.attributes.position.count,type);
  a.dispose();b.dispose();
 }
});

test('the bus plowed east through the tail of a continuous queue to the port',()=>{
 const [end,z]=crossing.at(-1);
 const tail=vehicles.filter(p=>p.scene==='busCrash');
 const queue=vehicles.filter(p=>p.scene==='queue').sort((a,b)=>a.x-b.x);
 const bus=tail.find(p=>p.type==='rammedBus'),pinned=tail.find(p=>p.type==='crushedCar');
 assert(bus&&pinned&&pinned.x>bus.x&&Math.sin(bus.yaw)>.94);
 assert(abs(Math.cos(bus.yaw-pinned.yaw))<.15);
 const hull=p=>box(p.x,p.z,p.yaw,...vehicleSizes[p.type].map(n=>n/2));
 assert(intersects(hull(bus),hull(pinned),.06));
 const behind=tail.filter(p=>p.x<bus.x);
 assert(behind.length>=12&&Math.min(...behind.map(p=>p.x))<bus.x-38);
 for(const side of [-1,1]){
  const verge=behind.filter(p=>(p.z-z)*side>2);
  assert(verge.length>=5&&verge.some(p=>p.pose==='roof')&&verge.some(p=>p.pose==='side'));
 }
 assert(queue.length>=150&&queue.at(-1).x>end-25&&queue.at(-1).x-bus.x>750);
 assert(queue.filter(p=>Math.sin(p.yaw)>.88).length>queue.length*.88);
 assert(queue.every((p,i)=>p.x-(i?queue[i-1]:bus).x<25&&abs(p.z-z)<7));
 assert([...queue,...tail].every(p=>p.area==='port'&&damaged(p)));
});

test('the whole parked footprint is dry, separate from other vehicles and clear of generated growth',()=>{
 const occupied=[],tiles=new Map();
 for(const p of vehicles){
  const [w,d]=vehicleSizes[p.type],b=box(p.x,p.z,p.yaw,w/2,d/2);
  for(const u of [-w/2,w/2])for(const v of [-d/2,d/2]){
   assert(waterline(p.x+u*b.c+v*b.s,p.z-u*b.s+v*b.c)>0,p.area);
  }
  // Only authored collisions can close the usual 15 cm parking gap.
  // Never permit a body to intersect, even there.
  b.pileup=p.scene==='pileup'||p.scene==='busCrash';
  b.rig=p.rig;
  assert(occupied.every(q=>{
   const gap=b.rig&&b.rig===q.rig ? 0 : b.pileup&&q.pileup ? .005 : .15;
   return !intersects(b,q,gap);
  }),p.area+' '+p.type);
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
  const v=p.visual??p.variant,key=p.type+':'+v;
  if(!cache.has(key))cache.set(key,mesh(p.type,v));
  return cache.get(key);
 }
 for(const p of vehicles){
  const [w,d]=vehicleSizes[p.type],h=cached(p).boundingBox.max.y;
  const bounds=new Box3(new Vector3(-w/2,.15,-d/2),new Vector3(w/2,h,d/2));
  const inv=new Matrix4().makeRotationY(-p.yaw);
  for(const q of obstacles){
   // The trailer shares its tractor's field. Only the machine doing this
   // job can touch its material, such as the load resting on its forks.
   if(q.machine===p||p.rig&&q.machine?.rig===p.rig)continue;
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

test('valuable machinery takes a journey from Camp and some crews left work unfinished',()=>{
 const types=['farmTractor','harvester','dumpTruck','excavator','bulldozer','forklift','flatbed','cultivator'];
 const equipment=vehicles.filter(p=>types.includes(p.type));
 for(const p of equipment)assert(hypot(p.x-sites.camp.x,p.z-sites.camp.z)>=24000,p.area+' '+p.type);
 for(const type of types){
  const group=equipment.filter(p=>p.type===type);
  assert(group.some(p=>p.job||p.rig)&&group.some(p=>!p.job&&!p.rig),type);
 }
 assert(equipment.filter(p=>p.job||p.rig).length>equipment.length/2);
 for(const id of ['brook','fern'])assert(vehicles.some(p=>p.area===id&&p.type==='pickup'));
});

test('tractor drawbars meet separate implements at matching height and heading',()=>{
 const rigs=Object.groupBy(vehicles.filter(p=>p.rig),p=>p.rig);
 for(const pair of Object.values(rigs)){
  assert.equal(pair.length,2);
  const [t,i]=pair;
  assert.equal(t.type,'farmTractor');
  assert(['flatbed','cultivator'].includes(i.type));
  assert.equal(t.yaw,i.yaw);
  const d=(vehicleSizes[t.type][1]+vehicleSizes[i.type][1])*.5;
  assert(hypot(i.x-t.x+d*Math.sin(t.yaw),i.z-t.z+d*Math.cos(t.yaw))<.001);
  for(const p of pair)for(let lod=0;lod<3;lod++){
   const g=mesh(p.type,p.visual??p.variant,lod),a=g.attributes.position;
   const tip=(p===t?-1:1)*vehicleSizes[p.type][1]/2;
   let closest=Infinity;
   for(let n=0;n<a.count;n++){
    if(abs(a.getX(n))<.2&&abs(a.getY(n)-.55)<.11)
     closest=Math.min(closest,abs(a.getZ(n)-tip));
   }
   assert(closest<.002,p.type);
   g.dispose();
  }
 }
});

test('worked plots have farm access, stay off regional roads and leave other vehicles clear',()=>{
 for(const [id,field] of Object.entries(fieldLanes)){
  const [gx,gz]=villagePoint(sites[id],...field.gate);
  const job=fleet.jobs.find(p=>p.machine.area===id&&p.type===field.crop);
  assert(job&&hypot(gx-job.x,gz-job.z)<15,id);
  assert(groundRoads.some(([,,x,z])=>x===gx&&z===gz));
 }
 for(const {pad,machine} of fleet.jobs){
  if(!pad)continue;
  for(const u of [-pad.w,pad.w])for(const v of [-pad.d,pad.d])
   assert(waterline(pad.x+u*pad.c+v*pad.s,pad.z-u*pad.s+v*pad.c)>0);
  for(const [x,z,u,v,w] of eachLink)
   assert(!intersects(pad,box((x+u)/2,(z+v)/2,Math.atan2(u-x,v-z),w,hypot(u-x,v-z)/2)),machine.area);
  for(const p of vehicles){
   if(p===machine||p.rig&&p.rig===machine.rig)continue;
   assert(!intersects(pad,box(p.x,p.z,p.yaw,...vehicleSizes[p.type].map(n=>n/2))),machine.area);
  }
 }
});
