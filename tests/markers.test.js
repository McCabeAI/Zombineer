import test from 'node:test';
import assert from 'node:assert/strict';
import {annotations,pinAt} from '../src/atlas.js';
import {inside,preset} from '../src/camera.js';
import {landings} from '../src/region.js';

// Exercise the real label placement and gesture hit regions. Test different
// text widths because browsers use different system fonts for map labels.
for(const [w,h] of [[320,568],[390,844],[430,932],[667,375],[844,390],[768,1024],[1280,800]]){
 test(`region pins and labels select all destinations at ${w}×${h}`,()=>{
  const cam=inside(preset('valley',w,h),w,h);
  for(const advance of [6.1,7.6]){
   const g=new Proxy({measureText:text=>({width:text.length*advance})},{
    get:(o,k)=>o[k]??(()=>{})
   });
   const hits=annotations(g,cam,w,h);
   assert.equal(hits.length,landings.length);
   for(const {id,x,y,cx,cy,width} of hits){
    assert(width>0,id+' label is missing');
    assert.equal(pinAt(hits,x,y),id);
    assert.equal(pinAt(hits,cx,cy),id);
    assert.equal(pinAt(hits,cx+width*.38,cy),id);
    const dest=inside(preset(id,w,h),w,h);
    const site=landings.find(p=>p.id===id);
    assert(Math.abs(dest.x-site.x)<12&&Math.abs(dest.z-site.z)<12);
   }
   assert.equal(pinAt(hits,-5,-5),undefined);
  }
 });
}
