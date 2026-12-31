import test from 'node:test';
import assert from 'node:assert/strict';
import {exposure,journey,speedSteps} from '../src/drive-motion.js';
import {vehicleSpeeds} from '../src/vehicle-speeds.js';

const start=()=>({x:0,z:0,yaw:0});
const straight=(metres=600,flags={})=>({metres:Math.abs(metres),
 points:[start(),{x:0,z:metres,speed:30/3.6,...flags}]});
const ride=(opts={},route=straight())=>journey(route,start(),false,
 {topKph:vehicleSpeeds.taxi,random:()=>.99999,...opts});

test('every powered body has increasing orders and respects its top speed',()=>{
 assert.deepEqual(speedSteps(120),[30,45,60,90,120]);
 for(const topKph of Object.values(vehicleSpeeds)){
  if(!topKph)continue;
  const steps=speedSteps(topKph);
  assert(steps.length>=3&&steps.every((v,i)=>v>0&&(!i||steps[i-1]<v)));
  const trip=ride({topKph,level:99});
  assert.equal(trip.target,topKph);
  let peak=0;
  while(!trip.advance(.25))peak=Math.max(peak,trip.speed*3.6);
  assert(Math.abs(peak-topKph)<1e-5);
  assert.equal(trip.pose.z,600);
 }
 assert.throws(()=>ride({topKph:0}),/unpowered/);
});

test('orders change ETA without moving the car, skipping braking or rerolling risk',()=>{
 let draws=0;
 const trip=ride({random:()=>{draws++;return .999}});
 trip.advance(6);
 const z=trip.pose.z,v=trip.speed,eta=trip.seconds;
 for(const n of [1,2,3,4,5])trip.setLevel(n);
 assert.equal(trip.speed,v);
 assert.equal(trip.pose.z,z);
 assert(trip.seconds<eta/2);
 trip.advance(5);
 const fast=trip.speed;
 trip.setLevel(-1);
 assert.equal(trip.speed,fast);
 trip.advance(.1);
 assert(trip.speed<fast&&trip.speed>fast-1);
 assert(trip.risk>0);
 trip.advance(6);
 assert.equal(trip.risk,0);
 trip.setLevel(4);
 trip.advance(trip.seconds-.05);
 trip.setLevel(1);
 assert(trip.advance(.1));
 assert.equal(trip.pose.z,600);
 assert.equal(draws,1);
});

test('cruise, walking and reversing remain safe and never roll for a crash',()=>{
 const opts={random:()=>assert.fail('unexpected roll')};
 const route=straight(30,{offroad:true,avoiding:true});
 for(const trip of [ride(opts,route),ride({...opts,level:4},straight(-4)),
  journey(route,start(),true,{...opts,level:4})]){
  assert.equal(trip.risk,0);
  assert(trip.advance(100));
  assert.equal(trip.crashed,false);
 }
});

test('crash exposure grows with speed, tight turns, rough ground and dodging',()=>{
 const segment={limit:8,turn:0,offroad:false,avoiding:false};
 const rate=(n,v=10,flags={})=>exposure(n,v,{...segment,...flags});
 for(let i=1;i<=4;i++)assert(rate(i)>rate(i-1));
 assert(rate(4,3)<rate(4));
 for(const flags of [{turn:.5},{avoiding:true},{offroad:true}])assert(rate(4,10,flags)>rate(4));
 const corner=straight(60);
 corner.points.push({x:60,z:60,speed:30/3.6});
 const trip=ride({level:4},corner);
 let turning=false;
 while(!trip.advance(.02))if(trip.segment.turn)turning=true;
 assert(turning&&!trip.segment.turn);
});

test('the same driver crashes at the same metre across frame rates, sooner in danger',()=>{
 function stop(dt,flags){
  const trip=ride({level:4,random:()=>.08},straight(600,flags));
  while(!trip.advance(dt))assert(trip.remaining>0);
  assert(trip.crashed&&trip.pose.crashed&&trip.remaining>0);
  const z=trip.pose.z;
  trip.setLevel(0);
  assert(trip.advance(dt));
  assert.equal(trip.pose.z,z);
  assert.equal(trip.speed,0);
  return z;
 }
 const smooth=stop(1/60);
 for(const dt of [1/24,1,120])assert(Math.abs(smooth-stop(dt))<1e-6);
 assert(stop(1,{offroad:true})<smooth);
 assert(stop(1,{avoiding:true})<smooth);
});
