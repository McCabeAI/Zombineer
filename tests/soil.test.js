import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoil,BUCKET_KG,REACH_MIN,REACH_MAX} from '../src/soil.js';

function close(actual,expected){
 assert(Math.abs(actual-expected)<1e-6,`${actual} should be near ${expected}`);
}

// Independently integrate the visible columns. Counters alone would miss
// material accidentally duplicated or dropped by a slope relaxation.
function checkMass(s,bucket=0){
 const half=(s.size-1)/2;
 let cut=0,fill=0;
 for(let i=-half;i<=half;i++)for(let j=-half;j<=half;j++){
  const x=i*s.step,z=j*s.step,h=s.looseHeight(x,z),y=s.height(x,z);
  assert(h>=0&&y>=-2.25&&y<=h);
  if(Math.hypot(x,z)<=2.2||Math.abs(i)===half||Math.abs(j)===half)assert.equal(y,0);
  fill+=h;cut+=h-y;
 }
 close(cut*s.step**2*1650,s.dugKg);
 close(fill*s.step**2*1300,s.looseKg);
 close(s.dugKg,s.looseKg+bucket);
}

test('a cut, a loose pile and a second move conserve mass across both bucket limits',()=>{
 const s=createSoil(),kg=s.scoop(-5,0);
 assert.equal(kg,BUCKET_KG);
 assert(s.depth(-5,0)>.45);
 checkMass(s,kg);
 s.dump(5,0,kg);
 assert(s.height(5,0)>.6);
 close(s.loose(5.75,0),kg);
 checkMass(s);
 const first=s.scoop(5,0);
 assert.equal(first,1300);
 checkMass(s,first);
 s.dump(0,5,first);
 close(s.loose(0,5),first);
 close(s.loose(5,0),200);
 const last=s.scoop(5,0);
 close(last,200);
 assert.equal(s.height(5,0),0);
 assert.equal(s.scoop(5,0,true),0);
 s.dump(0,5,last);
 close(s.loose(0,5),kg);
 checkMass(s);
});

test('a growing mound slumps, runs into a cut and can be returned to the original hole',()=>{
 const s=createSoil();
 for(let n=0;n<5;n++)s.dump(5,0,s.scoop(-5,0));
 assert(s.height(5,0)>1.2&&s.height(6.25,0)>.2);
 for(let x=3;x<7;x+=s.step)for(let z=-2;z<2;z+=s.step){
  const y=s.height(x,z);
  assert(Math.abs(s.height(x+s.step,z)-y)<.71*s.step);
  assert(Math.abs(s.height(x,z+s.step)-y)<.71*s.step);
 }
 checkMass(s);
 s.dump(-3.8,0,s.scoop(5,0));
 assert(s.looseHeight(-4.75,0)>0,'soil should spill over the lip');
 for(let i=0;i<6;i++)s.dump(-5,0,s.scoop(5,0,true));
 assert.equal(s.loose(5,0),0);
 assert.equal(s.depth(-5,0),0);
 assert(s.loose(-5,0)>0);
 for(let x=0;x<=10;x+=s.step)for(let z=-10;z<=10;z+=s.step)assert.equal(s.looseHeight(x,z),0);
 checkMass(s);
});

test('reach, the track pad and the bottom of a pit bound the work at both extremes',()=>{
 const s=createSoil();
 assert.equal(s.scoop(REACH_MAX+.1,0),0);
 assert.equal(s.dump(0,REACH_MIN-.1,100),0);
 assert.equal(s.revision,0);
 for(const x of [REACH_MIN,REACH_MAX]){
  for(let n=0;n<14;n++){
   const kg=s.scoop(x,0);
   if(!kg)break;
   const revision=s.revision;
   assert.equal(s.dump(-x,0,kg),kg);
   assert.equal(s.revision,revision+1);
  }
  close(s.depth(x,0),2.25);
  assert.equal(s.scoop(x,0),0);
  checkMass(s);
 }
});

test('fractional discharges and overlapping stockpiles preserve the measured dirt',()=>{
 const s=createSoil();
 for(let i=0;i<20;i++){
  const x=4.7+Math.sin(i),z=Math.cos(i*1.7)*2;
  const kg=s.scoop(i%3?x:-x,z);
  for(const part of [.2,.3,.5])s.dump(i%3?-x:x,z+.135,part*kg);
 }
 checkMass(s);
});
