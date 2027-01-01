import test from 'node:test';
import assert from 'node:assert/strict';
import {createKit} from '../src/kit.js';
import {landmarkBuildings,landmarkModels,plots} from '../src/landmarks.js';
import {turbineAxes,turbineParts} from '../src/renewables.js';
import {waterline} from '../src/region.js';
import {houseHill} from '../src/headwaters.js';
const site=landmarkBuildings.filter(p=>p.site==='hill');
const bounds=new Map();
function extent(type,v,l){
 const key=[type,v,l].join('/');
 if(!bounds.has(key)){
  const k=createKit();landmarkModels[type](k,l,v);
  const mesh=k.finish();mesh.computeBoundingBox();
  bounds.set(key,mesh.boundingBox);mesh.dispose();
 }
 return bounds.get(key);
}
test('the gate, perimeter and paired towers keep the avenue clear up to the roundabout',()=>{
 assert.equal(site.filter(p=>p.type==='sentry').length,12);
 assert.equal(site.filter(p=>p.type==='estateGate').length,2);
 for(const type of ['estateFence','rampart'])assert(site.filter(p=>p.type===type).length>=60);
 for(const p of site){
  const x=p.x-houseHill.x,z=p.z-houseHill.z;
  if(p.type==='estateGate'&&x===0){
   const k=createKit();landmarkModels.estateGate(k,0,0);
   const g=k.finish(),v=g.attributes.position;
   for(let i=0;i<v.count;i++)assert(Math.abs(v.getX(i))>=3.9||v.getY(i)>5.7);
   g.dispose();continue;
  }
  const {min,max}=extent(p.type,p.variant,0);
  const c=Math.abs(Math.cos(p.yaw)),s=Math.abs(Math.sin(p.yaw));
  const dx=Math.max(-min.x,max.x)*p.scale,dz=Math.max(-min.z,max.z)*p.scale;
  if(z+c*dz+s*dx>26)assert(Math.abs(x)-c*dx-s*dz>3,p.type+' in the avenue');
 }
});
test('six rear towers follow the wall and stay visible between the wind turbines',()=>{
 const rear=site.filter(p=>p.type==='sentry'&&p.z<houseHill.z-70).sort((a,b)=>a.x-b.x);
 const wall=site.filter(p=>p.type==='rampart');
 const wind=site.filter(p=>p.type==='windTurbine');
 assert.equal(rear.length,6);
 for(const [i,p] of rear.entries()){
  assert(Math.cos(p.yaw)<0,'rear turret faces into the garden');
  assert(wall.some(q=>Math.hypot(p.x-q.x,p.z-q.z)<=4.1),'tower off the wall');
  assert(wind.every(q=>Math.abs(p.x-q.x)>=10),'tower behind a rotor hub');
  if(i)assert(p.x-rear[i-1].x>=8&&p.x-rear[i-1].x<=35,'overlap or gap in rear row');
 }
});
test('the mansion keeps its power sources with one moving assembly for each turbine',()=>{
 for(const [kind,n] of [['manor',1],['solarMast',6],['windTurbine',4],['streamTurbine',1]]){
  const items=landmarkBuildings.filter(p=>['hill','runner'].includes(p.site)&&p.type===kind);
  assert.equal(items.length,n);
  if(!kind.endsWith('Turbine'))continue;
  const {part,pivot,rx,rz}=turbineAxes[kind];
  assert((rx||rz)&&pivot.every(Number.isFinite));
  for(const level of [0,1,2]){
   const k=createKit();turbineParts[part](k,level,0);
   const geo=k.finish();assert(geo.index.count>0&&geo.attributes.position.array.every(Number.isFinite));
   geo.dispose();
  }
 }
});
test('each Mirror Lake cottage is on dry land and its dock spans the shoreline',()=>{
 const houses=plots.filter(p=>p.kind==='cabin');
 assert(houses.length>50);
 for(const p of houses){
  const items=landmarkBuildings.filter(q=>q.site===p.id);
  assert(items.some(q=>q.type==='lakeHome')&&items.some(q=>q.type==='timberPier'));
  for(const q of items){
   const c=Math.cos(q.yaw)*q.scale,s=Math.sin(q.yaw)*q.scale;
   const shore=(x,z)=>waterline(q.x+c*x+s*z,q.z-s*x+c*z);
   for(let l=0;l<3;l++){
    const {min,max}=extent(q.type,q.variant,l);
    if(q.type==='timberPier'){
     assert(shore(0,min.z)>1&&shore(0,max.z)< -6,p.id);
    }else for(const x of [min.x,max.x])for(const z of [min.z,max.z])assert(shore(x,z)>1,p.id);
   }
  }
 }
});
