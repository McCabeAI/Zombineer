import test from 'node:test';
import assert from 'node:assert/strict';
import {mesaPlan,mesaModels} from '../src/mesa.js';
import {createKit} from '../src/kit.js';

test('solar rows keep their glazing clear of rocks and adjacent rows at every zoom',()=>{
 const {items,clear}=mesaPlan();
 const racks=items.filter(p=>p.type==='solarRack');
 assert(racks.length>=18&&racks.some(p=>p.variant===2));
 for(const level of [0,1,2]){
  const cache=new Map();
  const boxes=items.map(p=>{
   const key=p.type+':'+p.variant;
   if(!cache.has(key)){
    const kit=createKit();
    mesaModels[p.type](kit,level,p.variant);
    const g=kit.finish();g.computeBoundingBox();
    cache.set(key,g.boundingBox);g.dispose();
   }
   const {min,max}=cache.get(key);
   const c=Math.cos(p.yaw)*p.scale,s=Math.sin(p.yaw)*p.scale;
   const corners=[];
   for(const x of [min.x,max.x])for(const z of [min.z,max.z]){
    const u=p.x+x*c+z*s,v=p.z-x*s+z*c;
    if(p.type==='solarRack')assert(clear(u,v));
    corners.push([u,v]);
   }
   const xs=corners.map(a=>a[0]),zs=corners.map(a=>a[1]);
   return {p,left:Math.min(...xs),right:Math.max(...xs),back:Math.min(...zs),front:Math.max(...zs)};
  });
  for(const a of boxes)if(a.p.type==='solarRack')for(const b of boxes)if(a!==b)
   assert(a.right<b.left||b.right<a.left||a.front<b.back||b.front<a.back,
    'Rack at '+a.p.x+', '+a.p.z+' touches '+b.p.type+' at detail '+level);
 }
});
