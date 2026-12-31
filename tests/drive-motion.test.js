import test from 'node:test';
import assert from 'node:assert/strict';
import {journey} from '../src/drive-motion.js';

const start=()=>({x:0,z:0,yaw:0});
const road=z=>({metres:Math.abs(z),points:[start(),{x:0,z,speed:8}]});

test('motion is independent of frame rate, brakes, and stops exactly on the tap',()=>{
 const a=journey(road(60),start()),b=journey(road(60),start());
 for(let i=0;i<120;i++)assert.equal(a.advance(1/60),false);
 b.advance(2);
 assert(Math.abs(a.pose.z-b.pose.z)<1e-8);
 assert(a.speed>0&&a.speed<8);
 a.advance(3);
 assert.equal(a.speed,8);
 a.advance(a.seconds-.2);
 assert(a.speed<1&&a.remaining>0);
 assert(a.advance(2));
 assert.deepEqual(a.pose,{x:0,z:60,yaw:0});
 assert.equal(a.remaining+a.speed+a.seconds,0);
});

test('a sharp corner slows a car even when the road speed stays the same',()=>{
 const route=road(30);
 route.metres+=30;
 route.points.push({x:30,z:30,speed:8});
 const trip=journey(route,start());
 while(trip.pose.z<30)trip.advance(.01);
 assert(trip.speed<2);
 assert(trip.advance(100));
 assert.equal(trip.pose.yaw,Math.PI/2);
});

test('short backing manoeuvres keep the nose forward and long trips turn around',()=>{
 const back=journey(road(-5),start());
 assert(back.reverse);
 back.advance(1);
 assert(back.pose.z<0&&Math.cos(back.pose.yaw)>.99);
 const turn=journey(road(-30),start());
 assert(!turn.reverse);
 turn.advance(10);
 assert(Math.cos(turn.pose.yaw)<-.99);
 const walk=journey(road(-1.5),start(),true);
 walk.advance(.5);
 assert(walk.pose.step>0&&!walk.reverse);
 assert(walk.advance(2));
 assert.equal(walk.pose.step,0);
});
