import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoil,REACH_MAX} from '../src/soil.js';

function close(a,b){
 assert(Math.abs(a-b)<1e-8,`${a} should be near ${b}`);
}

test('marked depths are absolute, with partial loads and repeated strokes',()=>{
 const s=createSoil(),ft=.3048,column=s.step**2*1650;
 for(const feet of [1,2,3,5,7]){
  const depth=ft*feet,kg=(depth-s.depth(-5,0))*column;
  const before=s.revision;
  close(s.quoteCut(-5,0,depth),kg);
  assert.equal(s.revision,before);
  const first=s.cutTo(-5,0,depth,kg/3);
  assert.equal(first,kg/3);
  close(s.quoteCut(-5,0,depth),kg-first);
  const rest=s.cutTo(-5,0,depth,kg);
  close(first+rest,kg);
  close(s.dugKg,depth*column);
  assert.equal(s.depth(-5,0),depth);
  assert.equal(s.depth(-5+s.step,0),0);
  assert.equal(s.cutTo(-5,0,depth,kg),0);
  assert.equal(s.cutTo(-5,0,ft,kg),0);
  assert.equal(s.revision,before+2);
  s.dump(5,0,first+rest);
  close(s.dugKg,s.looseKg);
  close(s.loose(5,0),s.dugKg);
 }
});

test('an editor cut in a refilled trench removes loose soil before compact earth',()=>{
 const s=createSoil(),area=s.step**2;
 const dug=s.cutTo(5,0,1,500);
 s.dump(5,0,dug);
 const fill=s.looseHeight(5,0);
 assert(fill>.5);
 const skim=(fill-.5)*area*1300;
 close(s.quoteCut(5,0,.5),skim);
 close(s.cutTo(5,0,.5,500),skim);
 close(s.dugKg,dug);
 assert.equal(s.depth(5,0),.5);
 assert.equal(s.quoteCut(5,0,.5),0);
 const loose=.5*area*1300,native=.25*area*1650;
 close(s.quoteCut(5,0,1.25),loose+native);
 const partial=s.cutTo(5,0,1.25,loose/2);
 close(s.dugKg,dug);
 close(s.looseHeight(5,0),.25);
 const last=s.cutTo(5,0,1.25,500);
 close(last,loose/2+native);
 close(s.dugKg,dug+native);
 assert.equal(s.looseHeight(5,0),0);
 assert.equal(s.depth(5,0),1.25);
 s.dump(-5,0,skim+partial+last);
 close(s.dugKg,s.looseKg);
 close(s.loose(-5,0)+s.loose(5,0),s.dugKg);
});

test('off-grid, unreachable and invalid cuts never change the surface',()=>{
 const s=createSoil();
 for(const args of [[0,0,1],[5.01,0,1],[5,.1,1],[7.5,0,1],[5,0,-1],
                    [5,0,s.maxDepth+.01],[5,0,NaN],[NaN,0,1],[5,Infinity,1]]){
  assert.equal(s.quoteCut(...args),0);
  assert.equal(s.cutTo(...args,100),0);
 }
 for(const kg of [0,-1,NaN,undefined,Infinity])assert.equal(s.cutTo(5,0,1,kg),0);
 assert.equal(s.revision,0);
 assert.equal(s.dugKg,0);
 assert(s.cutTo(REACH_MAX,0,s.maxDepth,500)>0);
 assert.equal(s.depth(REACH_MAX,0),s.maxDepth);
});
