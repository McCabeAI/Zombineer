import test from 'node:test';
import assert from 'node:assert/strict';
import {bank,byLink,channel,eachLink,extent,lakes,mirror,sites,tracks,waterline} from '../src/region.js';
import {houseHill,turbine} from '../src/headwaters.js';
import {approachSegments,cabins,cabinLinks,hillDrive,hillLinks} from '../src/mirror-shore.js';

const lake=lakes[0];
const rim=new Set(mirror.rim.map(String));

test('the northern inlet passes the estate turbine and opens into Mirror Lake',()=>{
 // The clearing marked on the map lies above Millbank between two pine stands.
 const {x,z}=houseHill;
 assert(x>7000&&x<19000&&z< -49000&&z>extent.north&&waterline(x,z)>50);
 assert(turbine.x<x&&Math.hypot(x-turbine.x,z-turbine.z)<200);
 assert.equal(channel(turbine.z),turbine.x);
 let last=channel(extent.north);
 for(let v=extent.north;v<=lake.z;v+=3){
  const u=channel(v),r=bank(v);
  // Successive wet cross sections must overlap. Check both banks until
  // the lake's own shoreline starts to replace the river banks.
  assert(r>0&&Math.abs(u-last)<r&&waterline(u,v)<0,'broken channel at '+v);
  if(v<lake.z-1.3*lake.h)for(const side of [-1,1]){
   assert(waterline(u+side*(r-1),v)<0);
   assert(waterline(u+side*(r+1),v)>0);
  }
  last=u;
 }
 assert(waterline(last,lake.z)< -1000,'inlet misses the lake');
});

test('both Mirror Lake shores connect to the roads through Northpine and Millbank',()=>{
 const {loop,west,east}=mirror;
 assert(tracks.includes(loop));
 assert.deepEqual(loop,[...mirror.rim,mirror.rim[0]]);
 assert.equal(rim.size,mirror.rim.length);
 for(const [road,town] of [[west,sites.pine],[east,sites.mill]]){
  assert(tracks.includes(road)&&rim.has(String(road.at(-1))));
  assert(tracks.some(path=>path!==road&&path.some(p=>String(p)===String(road[0]))&&
   path.some(([x,z])=>Math.hypot(town.x-x,town.z-z)<5)),town.name+' junction');
 }
 assert(west.at(-1)[0]<lake.x&&east.at(-1)[0]>lake.x);
});

test('the private drive leaves the loop, stays off the atlas and reaches the gate',()=>{
 assert(rim.has(String(hillDrive[0])));
 assert.deepEqual(hillDrive.at(-1),[houseHill.x,houseHill.z+90]);
 assert.equal(hillLinks.length,hillDrive.length-1);
 for(const [i,[x,z,a,b]] of hillLinks.entries()){
  assert.deepEqual([x,z],hillDrive[i]);
  assert.deepEqual([a,b],hillDrive[i+1]);
  assert(z>b,'drive segment reversed');
  // The drive starts on the public centreline. Its first half-segment still lies on the asphalt.
  assert(!byLink(a,b,eachLink,0),'public road along the private drive');
  if(i)assert(!byLink((x+a)/2,(z+b)/2,eachLink,0));
 }
});

test('each cottage faces water and its shared approach connects back to the lake road',()=>{
 const next=new Map(),sectors=new Set();
 for(const [x,z,a,b] of cabinLinks)next.set(String([x,z]),String([a,b]));
 const used=new Set();
 for(const {x,z,yaw,start} of cabins){
  assert(Math.abs(waterline(x,z))<.01);
  assert(waterline(x+10*Math.sin(yaw),z+10*Math.cos(yaw))< -5,'pier points inland');
  assert(Math.hypot(start[0]-x+34*Math.sin(yaw),start[1]-z+34*Math.cos(yaw))<.01);
  sectors.add(Math.floor(4*Math.atan2(z-lake.z,x-lake.x)/Math.PI));
  let node=String(start);
  const seen=new Set();
  while(!rim.has(node)){
   assert(next.has(node)&&!seen.has(node),'disconnected driveway at '+node);
   seen.add(node);used.add(node);node=next.get(node);
  }
 }
 assert.equal(sectors.size,8,'cottages should surround the lake');
 assert.equal(used.size,cabinLinks.length,'unused driveway branches');
});

test('the approach index covers every private segment and both shoulders stay dry',()=>{
 for(const link of [...hillLinks,...cabinLinks]){
  const [x,z,a,b,r]=link,dx=a-x,dz=b-z,len=Math.hypot(dx,dz);
  assert(len>0&&r>0);
  const n=Math.ceil(len/3);
  for(let i=0;i<=n;i++){
   const u=x+dx*i/n,v=z+dz*i/n;
   if(i===0||i===n)assert(approachSegments(u-1,v-1,u+1,v+1).includes(link));
   for(const side of [-1,0,1])
    assert(waterline(u+side*r*dz/len,v-side*r*dx/len)>0,'submerged approach at '+[u,v]);
  }
 }
});
