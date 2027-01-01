import test from 'node:test';
import assert from 'node:assert/strict';
import {fleet} from '../src/fleet.js';
import {vehicleNames,vehicleSpeeds} from '../src/vehicle-speeds.js';

test('every powered body has a design speed and a display name, including wreck variants',()=>{
 const unpowered=new Set(['flatbed','cultivator','turret']);
 for(const p of fleet.vehicles){
  assert(vehicleNames[p.body]?.trim(),p.type);
  assert.equal(p.topKph,vehicleSpeeds[p.body],p.type);
  assert(Number.isFinite(p.topKph),p.type);
  if(unpowered.has(p.body))assert.equal(p.topKph,0,p.type);
  else assert(p.topKph>0,p.type);
  if(p.pose!=='upright')assert.notEqual(p.condition,'functioning',p.type);
 }
});

test('heavy tracked equipment, farm vehicles and road vehicles have distinct capabilities',()=>{
 const {bulldozer,farmTractor,taxi,sedan,motorbike}=vehicleSpeeds;
 assert(bulldozer<farmTractor&&farmTractor<taxi);
 assert(taxi<sedan&&sedan<motorbike);
});
