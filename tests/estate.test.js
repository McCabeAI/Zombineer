import test from 'node:test';
import assert from 'node:assert/strict';
import {createKit} from '../src/kit.js';
import {estateModels,estatePlan} from '../src/estate.js';

// In local space +Z is toward the lake. Check the baked geometry, including
// overhanging roofs and the rotated motor court, rather than just lot centers.
test('all twelve waterfront plans keep the drive, terrace and private pier clear at each LOD',()=>{
 for(let v=0;v<12;v++){
  const {items,clear}=estatePlan(v);
  assert(clear(0,-75));
  for(const type of ['lakePier','lakeManor','lakePool','lakePavilion','lakeGarage'])
   assert.equal(items.filter(p=>p.type===type).length,1);
  for(let l=0;l<3;l++){
   const boxes=[];
   for(const p of items){
    const k=createKit();
    estateModels[p.type](k,l,p.variant);
    const mesh=k.finish();mesh.computeBoundingBox();
    const {min,max}=mesh.boundingBox;
    mesh.dispose();
    const c=p.scale*Math.cos(p.yaw),s=p.scale*Math.sin(p.yaw);
    const xs=[],zs=[];
    for(const x of [min.x,max.x])for(const z of [min.z,max.z]){
     xs.push(p.x+x*c+z*s);
     zs.push(p.z+z*c-x*s);
    }
    const a=Math.min(...xs),b=Math.max(...xs),u=Math.min(...zs),t=Math.max(...zs);
    if(p.type==='lakePier')assert(u<=-8&&t>=23&&a<0&&b>0);
    else assert(t<=-8);
    assert(clear(p.x,p.z));
    for(const q of boxes)
     assert(a>q.b||b<q.a||u>q.t||t<q.u,'plan '+v+' overlap between '+q.type+' and '+p.type);
    boxes.push({a,b,u,t,type:p.type});
   }
  }
 }
});
