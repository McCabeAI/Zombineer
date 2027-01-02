import test from 'node:test';
import assert from 'node:assert/strict';
import {treesIn,grown} from '../src/canopy.js';

test('real trees grow in a few at a time between the wide map and close up, and never leave again',()=>{
 const spots=[];for(let i=0;i<2000;i++)spots.push([(i*37.17)%900-450,(i*91.31)%700-350]);
 const sizes=near=>spots.map(([x,z])=>grown(x,z,treesIn(near).real));
 assert.deepEqual(treesIn(1),{real:1,symbols:0});assert.deepEqual(treesIn(.3),{real:0,symbols:1});
 assert(sizes(.42).every(s=>s===0)&&sizes(1).every(s=>s===1));
 let last=sizes(.42),all=0;
 for(let near=.43;near<=1.0001;near+=.01){
  const now=sizes(Math.min(1,near)),sum=now.reduce((n,s)=>n+s,0)/now.length;
  assert(now.every((s,i)=>s>=last[i]),'a tree shrank on the way in');
  assert(sum-all<.05,'too many at once: '+(sum-all));last=now;all=sum;
 }
});
