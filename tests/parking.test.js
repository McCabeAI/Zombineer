// A pickup crew finds its own parking anywhere on the map.
import test from 'node:test';
import assert from 'node:assert/strict';
import {surroundings} from '../src/map-solids.js';
import {findParking,timed,ahead,bodyOf} from '../src/park.js';
import {createOuting} from '../src/outing.js';
import {waterline} from '../src/region.js';
import {vehicleSizes} from '../src/fleet.js';
import {inspect,places} from './parking-check.js';

const [W,D]=vehicleSizes.pickup,{abs,sin,cos,hypot}=Math;
// One of each kind of place, and two more.
const some=[...places(1,1),...places(1,2).filter(p=>p.kind==='Eastport'||p.kind==='village')];
const looks=new Map(),look=p=>{const id=p.x+','+p.z;if(!looks.has(id)){const land=surroundings(p);looks.set(id,inspect(p,{land}))}return looks.get(id)};
const streets=[{x:39100,z:-7000},{x:39160,z:-7000},{x:39120,z:-7000}];

test('most places get a truck, and no drive to or from one touches anything',()=>{
 const bad=[];let parked=0;
 for(const p of some){const r=look(p);if(r.error)continue;parked++;if(r.faults.length)bad.push(p.kind+' '+p.x+','+p.z+': '+r.faults.join(', '))}
 assert(parked>=some.length*.8,'only '+parked+' of '+some.length+' parked');
 assert.deepEqual(bad,[]);
});

test('a job in open water or in solid rock is turned down, not thrown',()=>{
 for(const p of [{x:-10000,z:-35000},{x:-39951.35611591395,z:-46990.86628202349}]){
  if(p.x===-10000)assert(waterline(p.x,p.z)<-50);
  const r=findParking(surroundings(p),{...p,r:2});
  assert(['blocked','cut off'].includes(r.error),JSON.stringify(p)+' gave '+r.error);
 }
});

test('the same job gets the same spot and the same drive every time',()=>{
 const p={x:39160,z:-6960},once=()=>{const land=surroundings(p),r=findParking(land,{...p,r:2});return {spot:r.spot,into:timed(land,r.into).frames,away:timed(land,r.away).frames}};
 const a=once(),b=once();assert(a.spot);assert.deepEqual(a,b);
});

test('parked in an Eastport street, the truck is not across the road',()=>{
 let seen=0;
 for(const p of [...streets,...some.filter(p=>p.kind==='Eastport')]){
  const {error,spot,land}=look(p);if(error)continue;
  const k=land.at(spot.x,spot.z);if(!land.pace[k])continue;
  seen++;assert(abs(sin(spot.yaw-land.lie[k]))<.2,'crosswise at '+p.x+','+p.z);
 }
 assert(seen>=2,'only '+seen+' parked in a street');
});

test('the doors and the tailgate are clear of walls',()=>{
 for(const p of [...some,...streets]){
  const {error,spot,land,door,tail}=look(p);if(error)continue;
  const open=q=>{const k=land.at(q.x,q.z);return k>=0&&!land.wall[k]&&land.berth[k]>=.4},when=' at '+p.x+','+p.z;
  assert(open(tail)&&open(ahead(spot,-D/2-1.3)),'tailgate'+when);
  assert(door.length,'no door'+when);
  for(const side of door)for(const f of [.45,-.4])assert(open(ahead(spot,f,side*(W/2+.75))),'door'+when);
 }
});

// Everything wrong with where the people on foot are at this moment.
function wrong(trip,land){
 const t=trip.truck,people=trip.parts().filter(p=>p.type==='driver'&&!(p.lift>.05)),list=[];
 for(const [i,p] of people.entries()){
  const dx=p.x-t.x,dz=p.z-t.z,side=dx*cos(t.yaw)-dz*sin(t.yaw),along=dx*sin(t.yaw)+dz*cos(t.yaw),k=land.at(p.x,p.z);
  if(abs(side)<W/2-.15&&abs(along)<D/2-.15)list.push(['inside the truck',`side ${side.toFixed(2)} along ${along.toFixed(2)}`]);
  if(k<0||land.wall[k])list.push(['in a wall',p.x.toFixed(2)+','+p.z.toFixed(2)]);
  for(const q of people.slice(i+1)){const d=hypot(p.x-q.x,p.z-q.z);if(d<.7)list.push(['on top of each other',d.toFixed(2)+' m apart'])}
 }
 return list;
}

test('a crew gets out, works and gets back in without walking through each other, the truck or a wall',()=>{
 const trip=createOuting(),bad=new Map();let n=0,land,most=0,was='idle',aboard=[],starts=0;
 const step=()=>{
  trip.tick(1/30);n++;assert.equal(trip.error,'','job refused');assert(n<60000,'stuck '+trip.phase);
  if(trip.plan)land=trip.plan.land;
  if(!trip.truck){was=trip.phase;return}
  const out=trip.parts().filter(p=>p.type==='driver').length;most=Math.max(most,out);
  // Setting off, whether for the road or straight to the next job.
  if(was==='boarding'&&trip.phase!=='boarding'){
   assert(aboard.length===3&&aboard.every(w=>w.step==='back'&&w.time>=w.total),'left somebody behind');assert.equal(out,0);
   if(trip.phase==='coming')starts++;
  }
  if(trip.phase==='boarding')aboard=[...trip.crew];
  if(trip.phase==='coming'||trip.phase==='leaving')assert.equal(out,0,'on foot while the truck drives');
  else for(const [kind,how] of wrong(trip,land))if(!bad.has(kind))bad.set(kind,`${kind}: ${how}, ${trip.phase} at ${trip.job.x},${trip.job.z}, tick ${n}`);
  was=trip.phase;
 };
 const until=done=>{while(!done())step()};
 const working=p=>until(()=>trip.phase==='working'&&trip.job.x===p.x&&!trip.thinking);
 const job=p=>{trip.send(p);working(p);for(let i=0;i<90;i++)step()};
 const home=()=>{trip.recall();until(()=>trip.phase==='idle')};
 job({x:28,z:-44});home();
 job({x:39160,z:-6960});job({x:39190,z:-6950});home();
 assert.equal(most,3,'the whole crew got out');assert.equal(starts,1,'the second job is driven to straight from the first');
 assert.deepEqual([...bad.values()],[]);
});

test('on a hillside the truck parks close to level and keeps off ground too steep to drive',()=>{
 const job={x:-2107,z:-228},height=(x,z)=>5*Math.sin((x-job.x)/9)+.05*(z-job.z),land=surroundings(job,64,{height}),r=inspect(job,{land});
 assert(!r.error,r.error);assert.deepEqual(r.faults,[]);
 const tilt=(p,f,s)=>{const a=ahead(p,f,s),b=ahead(p,-f,-s);return Math.abs(height(a.x,a.z)-height(b.x,b.z))/Math.hypot(f,s)/2};
 assert(tilt(r.spot,2.5,0)<.19);assert(tilt(r.spot,0,1)<.13);
 for(const leg of [r.in,r.out])for(const p of leg.frames)assert(land.grade[land.at(p.x,p.z)]<=.42);
});

test('a crew feels its way into thick woods, and out again',()=>{
 const r=inspect({x:-7911.744862794876,z:13610.319148283452});assert(!r.error,r.error);assert.deepEqual(r.faults,[]);
});

test('a truck drives round somebody who stays in its way, both coming and leaving',()=>{
 const man={x:1e6,z:0},half=bodyOf('pickup'),off=p=>{const dx=man.x-p.x,dz=man.z-p.z,c=cos(p.yaw),s=sin(p.yaw);return hypot(Math.max(0,abs(dx*c-dz*s)-half.w),Math.max(0,abs(dx*s+dz*c)-half.d))};
 const trip=createOuting({busy:p=>off(p)<.7,others:()=>[{...man,r:.9}]});let near=9,held=0;
 const step=()=>{trip.tick(1/30);if(trip.truck)near=Math.min(near,off(trip.truck));held=trip.held?held+1:0;assert(held<1500,'still waiting, '+trip.phase)};
 const block=leg=>{const p=leg.at(leg.seconds*.45);man.x=p.x;man.z=p.z};
 trip.send({x:28,z:-44});while(trip.phase!=='coming')step();
 block(trip.plan.into);while(trip.phase!=='working')step();
 man.x=1e6;trip.recall();while(trip.phase!=='leaving')step();
 block(trip.plan.away);while(trip.phase!=='idle')step();
 assert(near>.3,'passed '+near.toFixed(2)+' m from them');
});
