import test from 'node:test';
import assert from 'node:assert/strict';
import {feet,feetLeft,depthLabel,miles,mph,speedLabel,pounds,bladeLoad,scaleBar} from '../src/units.js';
import {speedSteps} from '../src/drive-motion.js';
import {vehicleSpeeds} from '../src/vehicle-speeds.js';

test('the vehicle list, driving controls and impact speeds agree in mph',()=>{
 assert.deepEqual(speedSteps(vehicleSpeeds.taxi).map(mph),[19,28,37,56,75]);
 assert.equal(speedLabel(92/3.6),'57 mph');
 assert.equal(speedLabel(-vehicleSpeeds.bulldozer/3.6),'7 mph');
 for(const kph of Object.values(vehicleSpeeds)){
  assert.equal(speedLabel(kph/3.6),mph(kph)+' mph');
 }
});

test('close distances and loads use feet, pounds and 2,000-pound US tons',()=>{
 assert.equal(feet(1609.344),5280);
 assert.equal(feetLeft(.1),'1 ft left');
 assert.equal(feetLeft(0),'0 ft left');
 assert.equal(depthLabel(.546689),'1.79 ft');
 assert.deepEqual([1500,1300,200].map(pounds),['3,307 lb','2,866 lb','441 lb']);
 assert.equal(bladeLoad(.21),'463 lb');
 assert.equal(bladeLoad(.90718474),'1 ton');
 assert.equal(bladeLoad(3.9),'4.3 tons');
});

test('the map ruler spans its labeled distance at street and region zoom',()=>{
 assert.deepEqual([40000,80000,120000].map(miles),['25 mi','50 mi','75 mi']);
 for(const width of [320,390,844,1440]){
  for(const zoom of [.002,.004,.02,.048,.2,.5,1,4,13,22,62,130]){
   const bar=scaleBar(zoom,width);
   const [n,unit]=bar.label.replaceAll(',','').split(' ');
   assert(['ft','mi'].includes(unit));
   const realFeet=Number(n)*(unit==='mi'?5280:1);
   assert(Math.abs(realFeet-bar.width/zoom/.3048)<1e-6);
   assert(bar.width>0&&bar.width<=Math.min(94,width*.21));
  }
 }
});
