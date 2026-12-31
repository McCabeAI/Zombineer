import test from 'node:test';
import assert from 'node:assert/strict';
import {annotations,pinAt} from '../src/atlas.js';
import {inside,preset} from '../src/camera.js';
import {landings,countySites} from '../src/region.js';
import {temporarySites,populateSites} from '../src/landmarks.js';
import {groundDetail} from '../src/sand-track.js';
const overview=[...landings,...temporarySites.filter(p=>['hill','junction','midway','cutover','lake-loop'].includes(p.id))];

// Exercise the real label placement and gesture hit regions. Test different
// text widths because browsers use different system fonts for map labels.
for(const [w,h] of [[320,568],[390,844],[430,932],[568,320],[667,375],[844,390],[768,1024],[1024,600],[1280,800]]){
 test(`region pins and labels select all destinations at ${w}×${h}`,()=>{
  const cam=inside(preset('valley',w,h),w,h);
  for(const advance of [6.1,7.6]){
   const g=new Proxy({measureText:text=>({width:text.length*advance})},{
    get:(o,k)=>o[k]??(()=>{})
   });
   const hits=annotations(g,cam,w,h);
   const signs=hits.filter(q=>overview.some(p=>p.id===q.id));
   assert.deepEqual(signs.map(q=>q.id).sort(),overview.map(p=>p.id).sort());
   for(const {id,x,y,cx,cy,width} of hits){
    const county=countySites.find(p=>p.id===id);
    if(!county)assert(width>0,id+' label is missing');
    assert.equal(pinAt(hits,x,y),id);
    assert.equal(pinAt(hits,cx,cy),id);
    assert.equal(pinAt(hits,cx+width*.38,cy),id);
    const dest=inside(preset(id,w,h),w,h);
    const site=county||overview.find(p=>p.id===id);
    assert(Math.abs(dest.x-site.x)<12&&Math.abs(dest.z-site.z)<12);
   }
   assert.equal(pinAt(hits,-5,-5),undefined);
  }
 });
}

test('Sites reaches every temporary label and zooms close enough to see the scenery',()=>{
 const menu={};populateSites(menu);
 assert.equal(temporarySites.filter(p=>p.kind==='estate').length,31);
 for(const p of temporarySites){
  assert(menu.innerHTML.includes('value="'+p.id+'"'));
  for(const [w,h] of [[320,568],[390,844],[844,390],[1280,800]]){
   const cam=inside(preset(p.id,w,h),w,h);
   assert(Math.abs(cam.x-p.x)<1&&Math.abs(cam.z-p.z)<6);
   if(!['lake-loop','mirror'].includes(p.id))assert(cam.zoom>=groundDetail,p.id);
  }
 }
});

test('every lake house and bridge has a selectable shoreline marker when zoomed in',()=>{
 const pen=new Proxy({measureText:t=>({width:t.length*7})},{get:(o,k)=>o[k]??(()=>{})});
 for(const p of temporarySites.filter(p=>['estate','landing','span','cabin'].includes(p.kind))){
  const hits=annotations(pen,{x:p.x,z:p.z,zoom:.27},390,844);
  assert.equal(pinAt(hits,195,422),p.id);
 }
});
