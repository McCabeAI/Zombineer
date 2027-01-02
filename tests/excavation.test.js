import test from 'node:test';
import assert from 'node:assert/strict';
import {excavation} from '../src/excavation.js';
import {pickSoil} from '../src/dig-field.js';
import {RISE,RUN} from '../src/camera.js';

const pit={x:-5,z:3.25},pile={x:5,z:3.25},other={x:0,z:-5.75};
function conserved(j){
 const balance=j.soil.dugKg-j.soil.looseKg-j.bucket-j.air;
 assert(Math.abs(balance)<1e-6,'lost or created '+balance+' kg');
 assert(j.bucket>=0&&j.bucket<=1500.000001&&j.air>=0);
 assert(Number.isFinite(j.arm.height));
}
function cycle(j,step=.029){
 let airborne=false;
 for(let n=0;n<600/step;n++){
  j.advance(step);
  conserved(j);
  if(j.air>0){
   assert(j.fall.length>0);
   airborne=true;
  }
  if(j.phase==='idle')return airborne;
 }
 assert.fail('order failed to finish');
}

test('a full bucket waits for a valid tap, lands in stages, then moves to a third spot',()=>{
 const j=excavation();
 assert(!j.scoop({x:0,z:0}));
 assert(j.scoop(pit));
 j.advance(20);
 assert.equal(j.phase,'hold');assert.equal(j.bucket,1500);
 assert(!j.scoop(pile));
 assert(!j.send({x:8,z:5}));
 assert.equal(j.soil.looseKg,0);
 j.advance(60);conserved(j);
 assert(j.send(pile));assert(!j.send(other));
 assert(cycle(j));
 assert(Math.abs(j.last.pile-1500)<1e-6);
 assert(j.scoop(pile));assert(j.send(other));
 assert(cycle(j));
 assert.equal(j.last.kg,1300);
 assert(Math.abs(j.soil.loose(pile.x,pile.z)-200)<1e-7);
 j.repeat=true;j.again();cycle(j,.12);
 assert.equal(j.repeat,false);
 assert.equal(j.soil.loose(pile.x,pile.z),0);
 assert.equal(j.soil.height(pile.x,pile.z),0);
 assert.equal(j.soil.dugKg,1500);
 assert(Math.abs(j.last.pile-1500)<1e-6);
});

test('repeat reaches the cut limit, then backfills without cutting below loose dirt',()=>{
 const j=excavation();
 j.scoop(pit);j.send(pile);j.repeat=true;
 assert(cycle(j,.12));
 assert.equal(j.repeat,false);
 assert.equal(j.soil.depth(pit.x,pit.z),2.25);
 const kg=j.soil.dugKg;
 assert(kg>9000);
 assert(Math.abs(j.last.pile-kg)<1e-6);
 j.scoop(pile);j.send(pit);j.repeat=true;
 assert(cycle(j,.016));
 assert.equal(j.repeat,false);
 assert.equal(j.soil.dugKg,kg);
 assert.equal(j.soil.depth(pit.x,pit.z),0);
 assert.equal(j.soil.loose(pile.x,pile.z),0);
 assert(Math.abs(j.soil.loose(pit.x,pit.z)-kg)<1e-6);
});

test('stopping repeat finishes exactly the current bucket, independent of update interval',()=>{
 for(const dt of [.016,.12,1.2]){
  const j=excavation();
  j.scoop(pit);j.send(pile);j.repeat=true;
  while(!j.last)j.advance(dt);
  while(j.phase==='park')j.advance(dt);
  j.repeat=false;
  cycle(j,dt);
  assert.equal(j.soil.dugKg,3000);
  assert.equal(j.soil.looseKg,3000);
 }
});

test('touch projects to raised soil and the cut floor after camera changes',()=>{
 const job=excavation(),site={x:-33974,z:-28989,job,soil:job.soil};
 for(let n=0;n<4;n++){
  job.scoop(pit);job.send(pile);cycle(job);
 }
 for(const [w,h,zoom] of [[320,568,16],[844,390,21],[1280,800,48]]){
  const cam={x:site.x+1.1,z:site.z+.53,zoom};
  for(const p of [pit,pile]){
   const u=w/2+(site.x+p.x-cam.x)*zoom;
   for(const y of [0,site.soil.height(p.x,p.z)]){
    const v=h/2+((site.z+p.z-cam.z)*RISE-y*RUN)*zoom;
    assert.deepEqual(pickSoil(site,{cam,w,h},u,v),p);
   }
  }
 }
});
