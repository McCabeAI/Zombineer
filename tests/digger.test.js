import test from 'node:test';
import assert from 'node:assert/strict';
import {Euler,Vector3} from 'three';
import {createDigger} from '../src/digger.js';
import {BOOM,STICK,TOOTH_Y,TOOTH_Z} from '../src/digger-parts.js';
import {REACH_MIN,REACH_MAX,BUCKET_KG} from '../src/soil.js';

function world(p,y=0,z=0){
 return new Vector3(0,y,z).applyEuler(new Euler(p.pitch,p.yaw,0,'YXZ'))
  .add(new Vector3(p.x,p.lift,p.z));
}
test('the teeth follow a tap with both arm pins connected and the tracks still',()=>{
 const x=-1721.21,z=25021.5,rig=createDigger(x,z);
 const part=name=>rig.parts.find(p=>p.type===name);
 const tracks=structuredClone(part('digTracks'));
 for(const yaw of [-2.3,0,1.47,Math.PI])
 for(const radius of [REACH_MIN,5.35,REACH_MAX])
 for(const height of [-2.25,0,4])
 for(const curl of [0,.52,1]){
  rig.pose({yaw,radius,height,curl,kg:BUCKET_KG*curl});
  const boom=part('digBoom'),stick=part('digStick'),bucket=part('digBucket');
  const target=new Vector3(x+Math.sin(yaw)*radius,height,z+Math.cos(yaw)*radius);
  assert(world(boom,0,BOOM).distanceTo(world(stick))<1e-8);
  assert(world(stick,0,STICK).distanceTo(world(bucket))<1e-8);
  assert(world(bucket,TOOTH_Y,TOOTH_Z).distanceTo(target)<1e-8);
  assert(Math.abs(part('digLoad').scale**3-curl)<1e-8);
  assert.deepEqual(part('digTracks'),tracks);
 }
});
