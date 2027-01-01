import assert from 'node:assert/strict';
import test from 'node:test';
import {createKit} from '../src/kit.js';
import {fairModels,fairPlan,fairShadows} from '../src/fair.js';
import {byLink} from '../src/region.js';

test('the open trestles leave the pond unshaded and planting keeps to the verges',()=>{
 const {items,links}=fairPlan();
 assert(items.find(p=>p.type==='switchback').w>80);
 assert.equal(fairShadows.switchback,undefined);
 const trees=items.filter(p=>p.type==='fairGrove');
 assert(trees.length>0);
 for(const p of trees){
  assert(!byLink(p.x,p.z,links,p.w+1),`planting reaches a path at ${p.x},${p.z}`);
 }
});

test('both forecourt drives meet the same highway and avoid the ride pads',()=>{
 const {items,links,clear,d}=fairPlan();
 const roads=links.filter(q=>q[4]===4);
 const joins=roads.flatMap(([x,z,u,v])=>[[x,z],[u,v]]).filter(q=>q[1]===d/2+4);
 assert.equal(joins.length,2);
 assert(joins[0][0]<0&&joins[1][0]>0);
 for(const [a,b,c,e,r] of roads){
  const n=Math.ceil(Math.hypot(c-a,e-b));
  for(let j=0;j<=n;j++){
   const x=a+(c-a)*j/n,z=b+(e-b)*j/n;
   assert(clear(x,z));
   for(const p of items){
    const u=Math.abs((x-p.x)*p.c-(z-p.z)*p.s);
    const v=Math.abs((x-p.x)*p.s+(z-p.z)*p.c);
    assert(u>p.w+r||v>p.d+r,p.type+' encroaches on access road');
   }
  }
 }
});
test('fairground buildings have separate foundations with stable silhouettes at each zoom',()=>{
 const {items}=fairPlan();
 const seen=new Set();
 for(const [i,p] of items.entries()){
  for(const q of items.slice(i+1)){
   const axes=[[p.c,-p.s],[p.s,p.c],[q.c,-q.s],[q.s,q.c]];
   assert(axes.some(([x,z])=>{
    const span=m=>m.w*Math.abs(m.c*x-m.s*z)+m.d*Math.abs(m.s*x+m.c*z);
    return span(p)+span(q)<Math.abs(x*(p.x-q.x)+z*(p.z-q.z));
   }),p.type+' intersects '+q.type);
  }
  const key=p.type+p.variant;
  if(seen.has(key))continue;
  seen.add(key);
  const heights=[0,1,2].map(l=>{
   const k=createKit();fairModels[p.type](k,l,p.variant);
   const g=k.finish();g.computeBoundingBox();
   const {min,max}=g.boundingBox;
   assert(Math.max(-min.x,max.x)*p.scale<=p.w+.1,p.type+' width');
   assert(Math.max(-min.z,max.z)*p.scale<=p.d+.1,p.type+' depth');
   assert(Math.abs(min.y)*p.scale<.4,p.type+' ground');
   g.dispose();return max.y*p.scale;
  });
  assert(Math.max(...heights)-Math.min(...heights)<1.5,p.type);
 }
});
