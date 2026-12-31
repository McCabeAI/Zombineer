import test from 'node:test';
import assert from 'node:assert/strict';
import {makeFleet} from '../src/fleet.js';
import {adjust,assignConditions,canRun,categories,counts,runningLimit,settings,share,states,vehicleClass} from '../src/vehicle-mix.js';

test('the three sliders share 100 percent and either end can be set independently',()=>{
 assert.deepEqual(adjust(adjust([25,72,3],0,60),2,9),[60,31,9]);
 assert.deepEqual(adjust([25,72,3],1,99),[0,99,1]);
 for(const {mix} of Object.values(categories)){
  for(let i=0;i<3;i++)for(let n=0;n<=100;n++){
   const next=adjust(mix,i,n);
   assert.equal(next[i],n);
   assert(next.every(x=>x>=0&&x<=100));
   assert.equal(next[0]+next[1]+next[2],100);
  }
 }
});

test('percentages allocate whole vehicles even for rare equipment',()=>{
 assert.deepEqual(counts(16,[6,88,6]),[1,14,1]);
 assert.deepEqual(counts(8,[25,75,0]),[2,6,0]);
 for(const n of [1,3,8,16,38,371,466])for(let d=0;d<=100;d++)for(let f=0;f<=100-d;f++){
  const mix=[d,f,100-d-f],result=counts(n,mix);
  assert.equal(result[0]+result[1]+result[2],n);
  assert(result.every((v,i)=>Number.isInteger(v)&&Math.abs(v-n*mix[i]/100)<1));
 }
});

test('stored mixes are independent drafts with a safe fallback per category',()=>{
 const current=settings({markers:true,mix:{cars:[1,9,90],bikes:[60,40,1],farm:[-1,80,21],trucks:['20',80,0],military:[10,89.999,.001]}});
 assert.deepEqual(current.mix,{...settings().mix,cars:[1,9,90]});
 const draft=settings(current);
 draft.mix.cars[0]=3;draft.mix.farm[0]=1;
 assert.deepEqual(current.mix.cars,[1,9,90]);
 assert.deepEqual(current.mix.farm,categories.farm.mix);
 assert(current.markers&&draft.markers&&!settings().markers);
});

test('rescue vehicles and buses follow trucks while fixed scenes and implements are excluded',()=>{
 const {vehicles,groups}=makeFleet();
 const types=id=>new Set(groups[id].map(p=>p.type));
 for(const type of ['policeCar','ambulance','fireEngine','transitBus','boxTruck','pickup','fuelTruck'])assert(types('trucks').has(type),type);
 assert.deepEqual(types('bikes'),new Set(['motorbike','fallenBike']));
 assert.deepEqual(types('quads'),new Set(['quad']));
 assert.deepEqual(types('farm'),new Set(['farmTractor','harvester']));
 assert.deepEqual(types('construction'),new Set(['bulldozer','excavator','forklift','dumpTruck']));
 const pooled=Object.values(groups).flat();
 assert.equal(pooled.length,new Set(pooled).size);
 for(const p of vehicles){
  if(p.scene||['hill','outpost','junction'].includes(p.area)||['flatbed','cultivator','tankWreck','carShell','thrownTurret'].includes(p.type)){
   assert.equal(vehicleClass(p),undefined,p.type);
  }
  if(p.condition==='functioning')assert.equal(p.damage,'intact');
 }
});

test('applying a mix changes only the selected class and reset keeps the same individual vehicles',()=>{
 const {groups,vehicles}=makeFleet();
 const original=structuredClone(vehicles);
 for(const [id,group] of Object.entries(groups)){
  for(const [i,state] of states.entries()){
   const {mix}=settings();
   mix[id]=adjust(mix[id],i,100);
   assignConditions(groups,mix);
   assert(group.length>0);
   for(const p of group){
    const eligible=p.pose==='upright'&&['intact','worn'].includes(p.damage);
    assert.equal(p.condition,state==='functioning'&&!eligible?'fixable':state);
   }
   for(const [j,p] of vehicles.entries()){
    if(vehicleClass(p)!==id)assert.equal(p.condition,original[j].condition);
    if(p.condition==='functioning')assert(canRun(p));
   }
  }
 }
 assignConditions(groups,settings().mix);
 assert.deepEqual(vehicles,original);
});

test('saved settings respect physical limits and every running count is reachable',()=>{
 const {groups,vehicles}=makeFleet();
 const limits=Object.fromEntries(Object.entries(groups).map(([id,g])=>[id,runningLimit(g)]));
 const saved={markers:true,mix:Object.fromEntries(Object.keys(groups).map(id=>[id,[5,0,95]]))};
 const current=settings(saved,limits);
 assert.deepEqual(current.mix.cars,[5,85.84,9.16]);
 assert.deepEqual(current,settings(JSON.parse(JSON.stringify(current)),limits));
 assert.deepEqual(settings(null,limits),settings());
 assignConditions(groups,current.mix);
 for(const [id,g] of Object.entries(groups)){
  const count=g.filter(p=>p.pose==='upright'&&['intact','worn'].includes(p.damage)).length;
  assert.equal(limits[id].count,count);
  assert.equal(g.filter(p=>p.condition==='functioning').length,count);
  assert.equal(counts(g.length,current.mix[id])[2],count);
  for(let k=0;k<=count;k++){
   const next=adjust(current.mix[id],2,share(k,g.length));
   assert.equal(counts(g.length,next)[2],k);
   assert.deepEqual(settings({mix:{[id]:next}},limits).mix[id],next);
   for(const i of [0,1])for(let n=0;n<=100;n++){
    const values=adjust(next,i,n);
    assert(values[2]<=limits[id].percent&&counts(g.length,values)[2]<=count);
   }
  }
 }
 assert(vehicles.some(p=>p.type==='fallenBike'));
 assert(vehicles.every(p=>p.pose==='upright'||p.condition!=='functioning'));
 assert.equal(groups.quads.find(p=>p.area==='north-store').condition,'fixable');
});

test('a vehicle lying on its side or roof cannot run even with intact paint',()=>{
 for(const pose of ['side','roof'])assert(!canRun({pose,damage:'intact'}));
 for(const damage of ['burned','dented','impact','disabled',undefined])assert(!canRun({pose:'upright',damage}));
 assert(!canRun({damage:'worn'}));
 assert.deepEqual(runningLimit([]),{count:0,percent:0});
 const disabled=[{pose:'upright',damage:'disabled'}];
 const limit=runningLimit(disabled);
 assert.deepEqual(settings({mix:{quads:[30,0,70]}},{quads:limit}).mix.quads,[30,70,0]);
});
