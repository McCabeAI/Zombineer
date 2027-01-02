import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPhysics} from '../src/physics.js';
import {createCrawler} from '../src/crawler.js';
import {pushTrial} from '../src/dozer.js';

await loadPhysics();
const flat=()=>0,ahead={x:0,z:7},start={x:0,z:-7,yaw:0};
const cone=(h,s=.7)=>(x,z)=>Math.max(0,h-s*Math.hypot(x,z));
const ditch=(half,d)=>(x,z)=>Math.abs(z)<=half?-d:0;
function make(height=flat,loose=flat,from=start,more={}){
 return createCrawler({start:from,height,loose,size:81,cell:.25,...more});
}
function run(c,seconds,dt=1/60){
 const seen={high:-9,tilt:0,slow:9};
 for(let t=0;t<seconds;t+=dt){
  c.advance(dt);const p=c.pose;
  seen.high=Math.max(seen.high,p.lift);seen.tilt=Math.max(seen.tilt,p.tilt);
  if(Math.abs(p.z)<1&&c.goal)seen.slow=Math.min(seen.slow,Math.abs(p.speed));
 }
 return seen;
}

test('crosses flat ground, stops where asked and goes to sleep',()=>{
 const c=make();c.order(ahead);const s=run(c,12),p=c.pose;
 assert(Math.hypot(p.x,p.z-7)<.6);assert(!p.stuck&&!c.moving);
 assert(Math.abs(p.lift)<.1&&s.tilt<.1);c.free();
});

test('climbs a loose pile, tilting and slowing on the way',()=>{
 const level=make();level.order(ahead);const easy=run(level,12);
 const h=cone(2),c=make(h,h);c.order(ahead);const s=run(c,18);
 assert(s.high>.9,'rose '+s.high);assert(s.tilt>.25);assert(s.slow<easy.slow*.6);
 assert(c.pose.z>6);level.free();c.free();
});

test('a shallow narrow ditch is crossed, a deep wide one holds it',()=>{
 const a=make(ditch(.8,.9));a.order(ahead);run(a,16);assert(a.pose.z>6);
 const b=make(ditch(3.5,2.1));b.order(ahead);run(b,18);
 assert(b.pose.stuck&&!b.pose.blocked);assert(b.pose.z<4&&b.pose.lift<-1);a.free();b.free();
});

test('digging the bank down lets a stuck machine out',()=>{
 let bank=(x,z)=>ditch(3.5,2.1)(x,z);
 const c=make((x,z)=>bank(x,z));c.order(ahead);run(c,18);assert(c.pose.stuck);
 bank=(x,z)=>z>0?-Math.max(0,Math.min(2.1,(7.5-z)*.45)):ditch(3.5,2.1)(x,z);
 c.reshape();c.order({x:0,z:9});run(c,20);
 assert(c.pose.z>8&&!c.pose.stuck,'z '+c.pose.z);c.free();
});

test('ground dug away beneath a parked machine drops it',()=>{
 let depth=0;const c=make(()=>-depth);run(c,2);assert(!c.moving);
 depth=1;c.reshape();run(c,3);
 assert(Math.abs(c.pose.lift+1)<.1);assert(!c.moving);c.free();
});

const drop=d=>(x,z)=>x>0&&x<4?-d:0,astride=x=>({x,y:.76,z:0,q:{x:0,y:0,z:0,w:1}});
test('with its middle past the edge of a deep drop it rolls over and stays over',()=>{
 const c=make(drop(3),flat,astride(.25));run(c,10);
 assert(c.pose.tipped);c.order(ahead);run(c,3);assert(c.pose.tipped&&!c.goal);c.free();
});

// It used to sit on its belly here with no way to move, whatever was tapped.
test('with one track over an edge it can still drive on, back up and turn away',()=>{
 for(const [x,d] of [[-.1,.9],[-.4,1.5],[-.7,2.1]])for(const go of [c=>c.order({x:x-.3,z:7}),c=>c.backup(),c=>c.order({x:-8,z:3})]){
  const c=make(drop(d),flat,astride(x));run(c,2);assert(c.pose.tilt>.15,'leans '+c.pose.tilt);
  const from={...c.pose};go(c);run(c,8);
  const far=Math.hypot(c.pose.x-from.x,c.pose.z-from.z);assert(far>3,x+' moved only '+far);c.free();
 }
});

test('the same order gives the same result at 30, 60 and 120 frames',()=>{
 const h=cone(1.5),at=fps=>{const c=make(h,h);c.order(ahead);for(let i=0;i<15*fps;i++)c.advance(1/fps);const p={...c.pose};c.free();return p};
 const [a,b,d]=[30,60,120].map(at);
 for(const k of ['x','z','lift','yaw','pitch'])for(const q of [b,d])assert(Math.abs(a[k]-q[k])<1e-9,k+' '+a[k]+' '+q[k]);
});

test('a saved machine comes back at rest exactly where it stopped',()=>{
 const h=ditch(3.5,2.1),c=make(h);c.order(ahead);run(c,18);assert(!c.moving);
 const r=make(h,flat,structuredClone(c.save()));
 for(const k of ['x','z','lift','yaw','pitch','roll'])assert(Math.abs(r.pose[k]-c.pose[k])<1e-4,k);
 run(r,3);assert(Math.hypot(r.pose.x-c.pose.x,r.pose.z-c.pose.z)<.05);c.free();r.free();
});

test('a solid machine in the way stops it',()=>{
 const c=make(flat,flat,start,{blocks:[{x:0,z:0,w:6,h:3,d:2,yaw:0}]});
 c.order(ahead);run(c,14);assert(c.pose.blocked&&c.pose.z<-3);c.free();
});

// The port bulldozer is the reference for how driving feels.
test('on flat ground it drives like the port bulldozer, move for move',()=>{
 for(const goal of [{x:0,z:14},{x:10,z:2},{x:6,z:9},{x:0,z:-10},{x:1.5,z:1.5}]){
  const a=pushTrial({start:{x:0,z:0,yaw:0,roadZ:999},vehicles:[]}),b=make(flat,flat,{x:0,z:0,yaw:0});
  run(b,1);a.order(goal);b.order(goal);assert.equal(a.reverse,b.reverse);
  for(let i=0;i<720;i++){
   a.advance(1/60);b.advance(1/60);const p=a.pose,q=b.pose;
   assert(Math.hypot(p.x-q.x,p.z-q.z)<.15,'apart at '+i/60);
   assert(Math.abs(Math.sin(p.yaw-q.yaw))<.08);assert(Math.abs(p.speed-q.speed)<.25);assert(q.tilt<.01);
  }
  assert(!b.goal&&!b.pose.stuck);b.free();
 }
});

test('it stays put when parked on a slope',()=>{
 const c=make((x,z)=>-.5*z,flat,{x:0,z:0,yaw:.6});run(c,2);const p={...c.pose};run(c,5);
 assert(Math.hypot(c.pose.x-p.x,c.pose.z-p.z)<.03);assert(!c.moving);c.free();
});
