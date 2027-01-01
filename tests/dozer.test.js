import test from 'node:test';
import assert from 'node:assert/strict';
import {pushTrial} from '../src/dozer.js';
import {firstPush,portTrial} from '../src/port-trial.js';
import {vehicleSizes} from '../src/fleet.js';

const roof=(x=0,z=8)=>({x,z,yaw:0,type:'roofCar',body:'sedan',pose:'roof',damage:'burned'});
function push(vehicles=[],obstacles=[]){
 const trial=pushTrial({start:{x:0,z:0,yaw:0,roadZ:0},vehicles,obstacles});
 trial.order({x:0,z:40});
 return trial;
}
function finish(trial){
 for(let i=0;i<400&&trial.moving;i++)trial.advance(.05);
 assert(!trial.moving,'Order never settled');
}

test('the port push moves both overturned wrecks and leaves them behind on reverse',()=>{
 const trial=portTrial(),keys=[...trial.map.keys()].filter(k=>k!==trial.machine);
 const original=structuredClone(keys);
 trial.order(firstPush);
 for(let i=0;i<60;i++)trial.advance(.1);
 const moved=keys.filter(k=>trial.map.get(k).z<k.z-.5);
 assert(moved.some(k=>k.pose==='side'&&k.damage==='burned'));
 assert(moved.some(k=>k.pose==='roof'));
 assert(trial.pose.pushing>=2);
 const brakingAt=trial.pose.z;
 trial.order(null);
 finish(trial);
 const z=trial.pose.z;
 assert(z<brakingAt&&z>brakingAt-2);
 const settled=moved.map(k=>({...trial.map.get(k)}));
 trial.advance(.1);
 for(const [i,k] of moved.entries()){
  const p=trial.map.get(k);
  assert(Math.hypot(p.x-settled[i].x,p.z-settled[i].z)<.005);
 }
 trial.backup();
 finish(trial);
 assert(trial.pose.z>z+4);
 assert.equal(trial.pose.pushing,0);
 for(const k of moved)assert(trial.map.get(k).z<k.z-.5);
 assert.deepEqual(keys,original);
});

test('a second wreck slows the dozer and a glancing hit turns the wreck',()=>{
 const center=roof(),edge=roof(2.4);
 const free=push(),one=push([center]),two=push([roof(),roof(0,13)]),glance=push([edge]);
 for(const trial of [free,one,two,glance])for(let i=0;i<50;i++)trial.advance(.1);
 assert(free.pose.speed>one.pose.speed&&one.pose.speed>two.pose.speed);
 assert(two.pose.load>one.pose.load&&two.pose.tonnes>one.pose.tonnes);
 assert(Math.abs(one.map.get(center).yaw)<.05);
 assert(Math.abs(glance.map.get(edge).yaw)>.25);
});

test('a jam against a heavy bus stalls the tracks until the operator backs out',()=>{
 const bus={x:0,z:16,yaw:0,type:'rammedBus',body:'transitBus',pose:'upright',damage:'impact'};
 const trial=push([roof(),bus]);
 finish(trial);
 assert(trial.pose.stalled);
 assert.equal(trial.pose.pushing,2);
 assert(trial.pose.z<trial.map.get(bus).z-9);
 trial.backup();
 finish(trial);
 assert(!trial.pose.stalled);
 assert.equal(trial.pose.pushing,0);
});

test('a wreck pressed against a rock stays on the near side of it',()=>{
 const car=roof(),rock={x:0,z:15,r:1},trial=push([car],[rock]);
 finish(trial);
 assert(trial.pose.stalled);
 const pushed=trial.map.get(car);
 assert(pushed.z>car.z);
 assert(pushed.z+vehicleSizes[car.type][1]/2<=rock.z-rock.r+.03);
});

test('steering and contact agree at 10 and 60 frames a second',()=>{
 function drive(fps){
  const car=roof(2.4),trial=push([car]);
  for(let i=0;i<5*fps;i++)trial.advance(1/fps);
  trial.order({x:12,z:10});
  finish(trial);
  assert(Math.hypot(trial.pose.x-12,trial.pose.z-10)<.25);
  return [trial.pose,trial.map.get(car)];
 }
 assert.deepEqual(drive(10),drive(60));
});
