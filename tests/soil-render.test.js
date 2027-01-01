import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoil,REACH_MAX} from '../src/soil.js';
import {soilPatch} from '../src/soil-render.js';
import {raster} from '../src/bake.js';

test('both views reuse the bed and show a full-depth cut and loose fill at maximum reach',()=>{
 const soil=createSoil(),update=soilPatch(),bed=update(soil);
 assert.equal(update(soil),null);
 for(let i=0;i<10;i++)soil.dump(REACH_MAX,0,soil.scoop(-REACH_MAX,0));
 assert.equal(update(soil),bed);
 const {position:p,color:c}=bed.attributes;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),z=p.getZ(i),y=soil.height(x,z);
  assert.ok(Math.abs(p.getY(i)-y)<1e-5);
  if(y!==0)assert.equal(c.getW(i),1);
 }
 const {pixels,width,x,y}=raster(bed,0,12);
 for(let i=-98;i<=98;i++)assert.equal(pixels[(x+i+y*width)*4+3],255);
 assert.equal(pixels[3],0);
 // A reset creates a fresh field that can have the same revision.
 assert.equal(update(createSoil()),bed);
 assert.equal(update(createSoil()),bed);
 for(let i=0;i<p.count;i++)assert.equal(p.getY(i),0);
});
