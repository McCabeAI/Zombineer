import test from 'node:test';
import assert from 'node:assert/strict';
import {createKit} from '../src/kit.js';
import {remnantModels} from '../src/remnants.js';

test('trail structures fit their clearings and simplify without losing their silhouette',()=>{
 for(const [type,variants] of [['burnout',4],['hillside',1]]){
  for(let v=0;v<variants;v++){
   let budget=Infinity,height;
   for(let level=0;level<3;level++){
    const k=createKit();
    remnantModels[type](k,level,v);
    const g=k.finish(),key=[type,v,level].join('/');
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    assert(min.x>=-7&&max.x<=7&&min.z>=-5.5&&max.z<=5.5,key);
    assert(Math.abs(min.y)<.01&&max.y>2,key);
    height??=max.y;
    assert(Math.abs(max.y-height)<.2,key);
    assert(g.index.count>0&&g.index.count<budget,key);
    assert(g.index.array.every(i=>i<g.attributes.position.count),key);
    for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite),key);
    budget=g.index.count;
    g.dispose();
   }
  }
 }
});
