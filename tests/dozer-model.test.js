import test from 'node:test';
import assert from 'node:assert/strict';
import {createKit} from '../src/kit.js';
import {machineModels} from '../src/machinery.js';
import {bladeModel} from '../src/dozer-model.js';

const lowest=(geo,from)=>{const p=geo.attributes.position;let y=9;for(let i=0;i<p.count;i++)if(p.getZ(i)>from)y=Math.min(y,p.getY(i));return y};
test('the moving blade is the same bulldozer, and only the blade moves',()=>{
 const k=createKit();machineModels.bulldozer(k,0,0);const still=k.finish(),at=bladeModel();
 const a=at(0,0,0).attributes.position.array.slice(),b=still.attributes.position.array;
 assert.equal(a.length,b.length);
 for(let i=0;i<a.length;i++)assert.ok(Math.abs(a[i]-b[i])<.05);
 const low=lowest(at(0,0,0),2.3);
 for(const h of [-.4,-.15,.45,.6])assert.ok(Math.abs(lowest(at(0,0,h),2.3)-low-h)<.09,h+' '+(lowest(at(0,0,h),2.3)-low));
 const up=at(0,0,.6).attributes.position.array;let moved=0;
 for(let i=0;i<a.length;i+=3)if(Math.abs(up[i+1]-a[i+1])>.01){moved++;assert.ok(a[i+2]>-1.1)}
 assert.ok(moved>50&&moved<a.length/6);
});
