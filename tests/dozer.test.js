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

test('a wreck shoves a loose rock without passing through it or counting it as a vehicle',()=>{
 const car=roof(),rock={type:'rock',x:0,z:15,scale:1,yaw:0},trial=push([car],[rock]);
 trial.order({x:0,z:23});
 const stone=trial.scenery.get(rock),pushed=trial.map.get(car);
 let loaded=false;
 for(let i=0;i<400&&trial.moving;i++){
  trial.advance(.05);
  assert(pushed.z+vehicleSizes[car.type][1]/2<=stone.z-.77+.03);
  if(trial.pose.rocks){
   loaded=true;
   assert.equal(trial.pose.pushing,1);
   assert.equal(trial.pose.tonnes,3.9);
  }
 }
 assert(loaded&&stone.z>rock.z+10&&!trial.moving&&!trial.pose.stalled);
});

test('the west shoulder rock moves and the east tree falls away from the blade on the real map',()=>{
 for(const [type,dx,dz] of [['rock',-29,0],['tree',30,1.5]]){
  const t=portTrial(),{x,z}=t.pose;
  const original=structuredClone([...t.scenery.keys()]);
  t.order({x:x+dx,z:z+dz});
  finish(t);
  assert(!t.pose.stalled&&Math.hypot(t.pose.x-x-dx,t.pose.z-z-dz)<.2);
  const moved=[...t.scenery].filter(([,q])=>q.loose);
  assert.equal(moved.length,1);
  const [[p,q]]=moved;
  assert.equal(p.type,type);
  assert((q.x-p.x)*Math.sign(dx)>6);
  if(type==='tree')assert(q.fallen&&Math.sin(q.yaw)>.9&&q.pitch>1.2);
  const settled={...q};
  t.backup();finish(t);
  assert(Math.hypot(settled.x-q.x,settled.z-q.z)<.03);
  assert.deepEqual([...t.scenery.keys()],original);
  for(const [initial,reset] of portTrial().scenery){
   assert.equal(reset.x,initial.x);assert.equal(reset.z,initial.z);assert.equal(reset.pitch,0);
  }
 }
});

test('an off-center stone spins away and heavier rocks slow the blade more',()=>{
 function drive(x,scale){
  const rock={type:'rock',x,z:6,scale,yaw:.3},t=push([],[rock]);
  t.advance(4);
  return {stone:t.scenery.get(rock),speed:t.pose.speed,load:t.pose.load};
 }
 const small=drive(0,.7),large=drive(0,1.16),glance=drive(2.15,1);
 assert(small.speed>large.speed&&large.load>small.load);
 assert(glance.stone.x>2.4&&glance.stone.yaw>.8);
});

test('a soft brush spares the roots and a falling trunk keeps tipping after braking',()=>{
 const grazing={type:'tree',x:1.98,z:6,scale:.7,yaw:.3};
 const light=push([],[grazing]);
 light.advance(5);
 const q=light.scenery.get(grazing);
 assert(!q.loose&&q.pitch<.01);
 for(const type of ['pine','fir','tree']){
  const tree={type,x:0,z:3.6,scale:1,yaw:1.2};
  const t=push([],[tree]),p=t.scenery.get(tree);
  for(let i=0;i<200&&!p.loose;i++)t.advance(1/60);
  assert(p.loose&&p.pitch>0&&p.pitch<.4);
  t.order(null);
  finish(t);
  assert(p.fallen&&p.pitch>1.2&&Math.abs(p.yaw)<.1);
 }
});

test('the blade can catch the far end of a fallen trunk on another pass',()=>{
 const tree={type:'tree',x:0,z:6,scale:1,yaw:0},t=push([],[tree]);
 const p=t.scenery.get(tree);
 // Fell it, reverse, then approach from the side clear of the root ball.
 for(const [x,z] of [[0,7],[0,1],[7,2],[7,13]]){
  t.order({x,z});finish(t);
 }
 assert(p.fallen&&Math.abs(p.x)<.1&&p.z<10.5);
 t.order({x:-4,z:13});finish(t);
 assert(p.x< -4&&Math.abs(p.yaw)>.25);
});

test('a broad trunk can hold the blade where a sapling gives way',()=>{
 const trunk={type:'tree',x:0,z:3.6,scale:1.8,yaw:0};
 const big=push([],[trunk]),small=push([],[{...trunk,scale:.68}]);
 for(const t of [big,small]){t.order({x:0,z:10});finish(t)}
 assert(big.pose.stalled&&big.pose.rooted&&!big.scenery.get(trunk).loose);
 assert(!small.pose.stalled&&small.pose.z>9.8);
});

test('the original gold-arrow push passes the roadside rock and tree at either frame rate',()=>{
 function run(fps){
  const t=portTrial();t.order(firstPush);
  for(let i=0;i<fps*15;i++)t.advance(1/fps);
  assert(!t.moving&&!t.pose.stalled);
  assert(Math.hypot(t.pose.x-firstPush.x,t.pose.z-firstPush.z)<.2);
  const entries=[...t.scenery];
  assert(entries.some(([p,q])=>p.type==='rock'&&q.loose));
  assert(entries.some(([,q])=>q.fallen));
  return [t.pose,...t.scenery.values()];
 }
 assert.deepEqual(run(10),run(60));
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
