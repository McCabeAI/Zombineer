import test from 'node:test';
import assert from 'node:assert/strict';
import {roughGround} from '../src/rough-ground.js';
import {roughRide,slides} from '../src/rough-ride.js';
import {journey} from '../src/drive-motion.js';
import {vehicleSizes} from '../src/fleet.js';
import {wreckMotion} from '../src/crash.js';
import {shaped} from './rough-world.js';

const {abs,max,min,sin,cos}=Math,unit=v=>max(0,min(1,v));
// Drive sixty metres along +z over `f(z,x)`, between 20 and 40 m out.
function drive(f,{type='taxi',speed=8.33,level=0,each=()=>{},blocked,length=60}={}){
 const world=shaped((x,z)=>f(z,x),{x0:-8,x1:8,z0:10,z1:length+10}),ground=roughGround(()=>world),pose={x:0,z:0,yaw:0};
 const trip=journey({points:[{x:0,z:0},{x:0,z:length,speed}],metres:length},pose,false,{topKph:120,level,random:()=>.999999}),ride=roughRide(pose,type,ground);
 let t=0;for(;t<60;t+=1/60){const over=ride.advance(trip,1/60,blocked);each(pose,ride,trip,ground,t);if(over)break}
 const moving=pose.z;for(let n=0;n<600&&ride.settle(1/60);n++);assert(abs(moving-pose.z)<1e-9);
 return {pose,ride,trip,t,ground};
}
// No part of the floor of the car is under the dirt.
function dry(pose,type,ground,slack){
 const [w,d]=vehicleSizes[type],p=pose.pitch??0,r=pose.roll??0;
 for(const a of [-.4,0,.4])for(const b of [-.45,-.2,0,.2,.45]){
  const y=.3-.74,x=a*w*cos(r)-y*sin(r),h=a*w*sin(r)+y*cos(r),z=b*d*cos(p)+h*sin(p);
  const low=.74+(pose.lift??0)+ground.at(pose.x,pose.z)+h*cos(p)-b*d*sin(p),wx=pose.x+x*cos(pose.yaw)+z*sin(pose.yaw),wz=pose.z-x*sin(pose.yaw)+z*cos(pose.yaw);
  assert(ground.at(wx,wz)<low+slack,`${(ground.at(wx,wz)-low).toFixed(2)} m under at z ${pose.z.toFixed(1)}`);
 }
}

test('on ground nobody has touched a car drives exactly as it always has',()=>{
 for(const level of [0,2,4]){
  const a={x:0,z:0,yaw:0},b={x:0,z:0,yaw:0},route={points:[{x:0,z:0},{x:0,z:30,speed:8},{x:25,z:40,speed:6}],metres:57};
  const make=p=>journey(route,p,false,{topKph:120,level,random:()=>.999999}),plain=make(a),trip=make(b),ride=roughRide(b,'taxi',roughGround(()=>shaped((x,z)=>-2,{x0:60,x1:70,z0:0,z1:9})));
  for(let n=0;n<2000;n++){const dt=.01+.02*(n%3),x=plain.advance(dt),y=ride.advance(trip,dt);assert.equal(x,y);assert.deepEqual(b,a);assert.equal(trip.speed,plain.speed);if(x)break}
  assert.equal(b.x,25);
 }
});

test('a car climbs over a mound, leaning with it, and is level again on the other side',()=>{
 for(const type of ['taxi','pickup']){
  let up=0,nose=0,tail=0;
  const {pose,ride}=drive(z=>min(unit((z-20)*.3),unit((40-z)*.3)),{type,speed:3.6,each(p,r,t,g){up=max(up,r.up);nose=min(nose,p.pitch??0);tail=max(tail,p.pitch??0);dry(p,type,g,.03)}});
  assert(up>.9&&up<1.15,'up '+up);assert(nose<-.22&&tail>.22);
  assert.equal(pose.z,60);assert(!ride.on);assert.deepEqual(Object.keys(pose).sort(),['x','yaw','z']);
 }
});

test('a hill costs speed, and loose dirt too steep to climb from a standstill stops it',()=>{
 let slow=99;drive(z=>1.5*min(unit((z-20)*.5/1.5),unit((40-z)*.5/1.5)),{speed:2.2,each(p,r,t){if(p.z>20&&p.z<24)slow=min(slow,t.speed)}});
 assert(slow<2,'slowest '+slow);
 const {ride,pose}=drive(z=>3*unit((z-20)*.9/3),{speed:1.2});
 assert.equal(ride.state,'stuck');assert(pose.z>17&&pose.z<24);
});

test('a car drops into a steep pit, cannot drive out of it, and never sinks through',()=>{
 for(const type of ['taxi','pickup'])for(const [speed,level] of [[1.5,0],[3.6,0],[8.33,2],[8.33,4]]){
  const {pose,ride,ground}=drive(z=>z>20&&z<32?-1.2:0,{type,speed,level,each(p,r,t,g){dry(p,type,g,.25)}});
  assert(['stuck','hit'].includes(ride.state),ride.state);assert(pose.z<31);
  // The face of the pit is steep: this much down is an inch or two in.
  dry(pose,type,ground,.2);assert(ride.up<-.1,type+' '+speed+' '+level+' rests at '+ride.up+' z '+pose.z+' pitch '+pose.pitch+ride.state);
  if(level)assert.equal(ride.state,'hit');
 }
});

test('a bank or a wall of dirt is not driven into',()=>{
 for(const type of ['taxi','pickup'])for(const speed of [2,8.33]){
  const {pose,ride}=drive(z=>z>20&&z<30?1.5:0,{type,speed});
  assert.equal(ride.state,speed>5?'hit':'stuck');
  assert(pose.z+vehicleSizes[type][1]/2<20.45,'front at '+(pose.z+vehicleSizes[type][1]/2));
 }
});

test('one side in a trench tips the car to that side',()=>{
 let lean=0;const {ride}=drive((z,x)=>z>20&&z<50&&x>.35&&x<1.6?-.5:0,{speed:2.2,each(p){lean=min(lean,p.roll??0)}});
 assert(lean<-.15&&lean>-.8,'roll '+lean);assert(!['tipped'].includes(ride.state));
});

test('the ride is the same on a slow phone',()=>{
 const f=z=>min(unit((z-20)*.4),unit((40-z)*.4)),run=dt=>{
  const world=shaped((x,z)=>f(z),{x0:-8,x1:8,z0:10,z1:60}),ground=roughGround(()=>world),pose={x:0,z:0,yaw:0},trip=journey({points:[{x:0,z:0},{x:0,z:60,speed:5}],metres:60},pose),ride=roughRide(pose,'taxi',ground);
  let t=0,up=0;while(t<60){t+=dt;if(ride.advance(trip,dt))break;up=max(up,ride.on?ride.up:0)}return {t,up};
 };
 const a=run(1/60),b=run(1/10);assert(abs(a.t-b.t)<.4,a.t+' '+b.t);assert(abs(a.up-b.up)<.12);
});

test('it waits for somebody in the way and then goes on',()=>{
 let t=0,closest=99,at={z:0};const {pose}=drive(()=>0,{blocked:reach=>{const gap=30-2.16-at.z;return t<12&&gap<reach},each(p,r,trip,g,now){t=now;at=p;if(t<12)closest=min(closest,30-2.16-p.z)}});
 assert(closest>.5&&closest<3,'gap '+closest);assert.equal(pose.z,60);
});

test('when somebody digs under a parked car it comes down with the ground',()=>{
 let depth=0;const world=()=>shaped((x,z)=>-depth,{x0:-6,x1:6,z0:-6,z1:6}),ground=roughGround(world),pose={x:0,z:0,yaw:0},ride=roughRide(pose,'taxi',ground);
 assert.equal(ride.settle(.1),false);depth=.8;for(let n=0;n<400&&ride.settle(1/60);n++);
 assert(abs(ride.up+.8)<.03,'at '+ride.up);assert(abs(pose.lift)<.03);
});

test('a car rolled over across a pit or a mound always comes to rest, held up by the ground',()=>{
 const shapes={pit:(x,z)=>abs(x)<.6&&abs(z)<3?-1.5:0,edge:x=>x>.2?-2.5:0,mound:(x,z)=>1.5*unit(2.2-Math.hypot(x,z))};
 for(const [name,f] of Object.entries(shapes))for(const type of ['taxi','pickup','boxTruck'])for(const roll of [0,.9,1.4,2.2,3.1])for(const pitch of [0,.5]){
  const world=shaped(f,{x0:-9,x1:9,z0:-9,z1:9}),pose={x:.3,z:.4,yaw:.5,roll,pitch,lift:.9},ride=roughRide(pose,type,roughGround(()=>world));
  let t=0;while(t<12&&ride.settle(1/60))t+=1/60;
  const what=[name,type,roll,pitch].join(' ');assert(t<9.5,what+' still moving');
  const was={...pose};for(let n=0;n<12;n++)ride.settle(1/60);
  assert(abs(was.lift-pose.lift)<.15&&abs(was.roll-pose.roll)<.15&&abs(was.pitch-pose.pitch)<.15,what+' was not at rest');
 }
});

test('a wreck that slides into a pit or a bank does not end up inside the dirt',()=>{
 const shapes={pit:(x,z)=>abs(x)<3.5&&z>4&&z<12?-1.2:0,bank:(x,z)=>z>6&&z<9?1.2:0};
 for(const [name,f] of Object.entries(shapes))for(const type of ['taxi','pickup'])for(const launch of [true,false])for(const speed of [7,18])for(const skid of [.4,-.4]){
  const world=shaped(f,{x0:-12,x1:12,z0:-4,z1:20}),ground=roughGround(()=>world),pose={x:0,z:0,yaw:.3,skid};
  const wreck=wreckMotion(pose,{speed,heading:.1,launch,clear:slides(pose,type,ground)});
  for(let n=0;n<900&&!wreck.advance(1/60);n++);
  const ride=roughRide(pose,type,ground);let n=0;while(n<900&&ride.settle(1/60))n++;assert(n<600);
  dry(pose,type,ground,.3);
 }
});
