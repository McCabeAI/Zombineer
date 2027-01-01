import test from 'node:test';
import assert from 'node:assert/strict';
import {market} from '../src/rural-store.mjs';
import {fallow} from '../src/rural-field.mjs';
import {fieldPatches,fieldVariant} from '../src/regrowth.mjs';
import {createKit} from '../src/kit.js';
import {places} from '../src/valley.js';
import {orchard} from '../src/orchard.mjs';
import {paddock} from '../src/paddock.mjs';
import {orchardPatches} from '../src/regrowth.mjs';
import {cottage} from '../src/homes.js';

test('one roadside store and a small set of barns and abandoned fields', () => {
 const sites=name=>places.filter(p=>p.type===name&&p.x>41);
 assert.equal(sites('market').length,1);
 assert.equal(sites('shop').length,0);
 assert.equal(sites('barn').length,2);
 assert.ok(sites('barn').every(p=>p.scale>1.4));
 assert.equal(sites('fallow').length,3);
 assert.equal(new Set(sites('fallow').map(p=>p.variant)).size,3);
});
test('the field layout survives redraws, empty periods, and fresh growth', () => {
 let barren=false,fruit=false,grew=false;
 const xy=patches=>patches.map(({x,z})=>[x,z]);
 for(let id=0;id<256;id++){
   const field=fieldPatches(fieldVariant(id));
   const base=xy(field);
   assert.equal(base.length,9);
   for(const [i,[x,z]] of base.entries()){
     assert.ok(Math.abs(x)<=6&&Math.abs(z)<=3);
     for(const [a,b] of base.slice(i+1))assert.ok(Math.hypot(x-a,z-b)>=1.8);
   }
   let last=field;
   for(let period=0;period<16;period++){
     const variant=fieldVariant(id,period);
     const patches=fieldPatches(variant);
     assert.deepEqual(xy(patches),base);
     assert.deepEqual(fieldPatches(variant),patches);
     const count=patches.filter(p=>p.ripe).length;
     if(count===0)barren=true;
     if(count>0)fruit=true;
     if(last.every(p=>!p.ripe)&&count>0)grew=true;
     last=patches;
   }
 }
 assert.ok(fruit&&barren&&grew);
 assert.throws(()=>fieldVariant(256), RangeError);
 assert.throws(()=>fieldVariant(4,-1),RangeError);
});
test('store and fields have three decreasing levels of mesh detail',()=>{
 for(const [model,id] of [[market,0],[fallow,1],[fallow,2],[fallow,3]]){
   let prev=Infinity;
   for(const lod of [0,1,2]){
     const k=createKit();
     model(k,lod,id);
     const m=k.finish();
     assert.ok(m.index.count>0&&m.index.count%3===0&&m.index.count<prev);
     prev=m.index.count;
     assert.ok(m.index.array.every(i=>i<m.attributes.position.count));
     for(const a of Object.values(m.attributes))assert.ok(a.array.every(Number.isFinite));
     m.computeBoundingBox();
     const max=model===market?[4.6,4]:[7.5,5];
     for(const b of [m.boundingBox.min,m.boundingBox.max])assert.ok(Math.abs(b.x)<=max[0]&&b.y>=0&&Math.abs(b.z)<=max[1]);
   }
 }
});
test('the sampled crop changes while the field stays put',()=>{
 const count=day=>fieldPatches(fieldVariant(3,day)).filter(p=>p.ripe).length;
 assert.deepEqual([count(0),count(6),count(9)],[4,0,2]);
});


test('the two empty pens have a usable central entrance at every zoom',()=>{
 const pens=places.filter(p=>p.type==='paddock');
 assert.equal(pens.length,2);
 assert.ok(!places.some(p=>/horse|cow|pig|livestock|animal/i.test(p.type)));
 for(const p of pens)for(const lod of [0,1,2]){
   const k=createKit();paddock(k,lod,p.variant);
   const m=k.finish(),a=m.attributes.position;
   assert.ok(a.array.every(Number.isFinite)&&m.index.count>0);
   assert.ok(m.index.array.every(i=>i<a.count));
   for(let i=0;i<a.count;i++){
     if(a.getZ(i)>4.9)assert.ok(Math.abs(a.getX(i))>=2);
     assert.ok(Math.abs(a.getX(i))<=7&&Math.abs(a.getZ(i))<=5.5&&a.getY(i)>=0);
   }
 }
});
test('broken planting rows persist, only standing fruit trees bear apples',()=>{
 const groves=places.filter(p=>p.type==='orchard');
 assert.equal(groves.length,2);
 for(const p of groves){
   const whole=orchardPatches(p.variant);
   const layout=sites=>sites.map(({x,z,state})=>({x,z,state}));
   assert.ok(whole.some(t=>t.fruit>0)&&whole.some(t=>t.state!=='alive'));
   for(let t=0;t<100;t++){
     const sample=orchardPatches(fieldVariant(p.variant%256,t));
     assert.deepEqual(layout(sample),layout(whole));
     assert.ok(sample.every(s=>s.state==='alive'?s.fruit>=0&&s.fruit<=6:s.fruit===0));
   }
   for(const lod of [0,1,2]){
     const k=createKit();orchard(k,lod,p.variant);
     const m=k.finish();
     assert.ok(m.index.count&&m.attributes.position.array.every(Number.isFinite));
     assert.ok(m.index.array.every(i=>i<m.attributes.position.count));
   }
 }
});

test('the rural cottages retain the open yards in this layout', () => {
 const homes=places.filter(p=>p.type==='cottage' && p.x>41);
 assert.equal(homes.length,11);
 const boxes=homes.map(p=>{
   const k=createKit();
   cottage(k,0,p.variant);
   const mesh=k.finish();
   mesh.scale(p.scale,p.scale,p.scale);
   mesh.rotateY(p.yaw);
   mesh.translate(p.x,0,p.z);
   mesh.computeBoundingBox();
   return mesh.boundingBox;
 });
 const gaps=boxes.map(a=>Math.min(...boxes.filter(b=>b!==a).map(b=>{
   const gap=axis=>Math.max(0,a.min[axis]-b.max[axis],b.min[axis]-a.max[axis]);
   return Math.hypot(gap('x'),gap('z'));
 }))).sort((a,b)=>a-b);
 // Guard the current rural example, not the spacing of urban buildings.
 assert.ok(gaps[0]>0);
 assert.ok(gaps[Math.floor(gaps.length/2)]>=5.9);
});
