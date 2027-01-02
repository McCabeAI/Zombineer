import test from 'node:test';
import assert from 'node:assert/strict';
import {tracks,groundRoads,spans} from '../src/region.js';
import {byways,wheelRuts,shadows} from '../src/landmarks.js';
import {parkPaths} from '../src/campground.js';
import {drives} from '../src/lakeshore.js';
import {cabinLinks,hillDrive} from '../src/mirror-shore.js';
import {scenery} from '../src/scenery.js';
import {riverBridges,deckHeight} from '../src/river-bridges.js';
import {land,footing,shore} from '../src/land.js';

const {cos,sin,abs,ceil,hypot}=Math;
const links=list=>list.map(([x,z,u,v])=>[[x,z],[u,v]]);
const routes=[...tracks,...links(groundRoads),...byways.roads.map(r=>r.path),...parkPaths.map(p=>p.line),
 ...links(drives),...links(cabinLinks),hillDrive,wheelRuts.points];
// Every deck that carries a way: a rectangle, and how high its ends stand.
const deck=(x,z,yaw,length,width,end)=>({x,z,yaw,length,width,end});
const decks=[
 ...riverBridges.map(b=>deck(b.x,b.z,b.yaw,b.length,b.width,deckHeight(b,b.length/2))),
 ...spans.map(p=>deck(p.x,p.z,p.yaw,p.count*8,7.1,.14)),
 // The timber bridge at Camp.
 ...scenery.filter(p=>p.type==='bridge').map(p=>deck(p.x,p.z,p.yaw,14.16,3.56,.06)),
 // The road along the top of the dam, which has ramps of its own.
 ...scenery.filter(p=>p.type==='sluice').map(p=>deck(p.x,p.z,p.yaw,16,8,null))
];
const on=(d,x,z)=>{
 const u=(x-d.x)*cos(d.yaw)-(z-d.z)*sin(d.yaw),v=(x-d.x)*sin(d.yaw)+(z-d.z)*cos(d.yaw);
 return abs(u)<=d.length/2&&abs(v)<=d.width/2;
};

test('every road that crosses water has a deck over it',()=>{
 const bare=[];
 for(const path of routes)for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i],n=ceil(hypot(u-x,v-z)/.5)||1;
  for(let k=0;k<=n;k++){
   const a=x+(u-x)*k/n,b=z+(v-z)*k/n;
   if(shore(a,b).d<0&&!decks.some(d=>on(d,a,b)))bare.push([Math.round(a),Math.round(b)]);
  }
 }
 assert.deepEqual(bare.slice(0,8),[]);
});

test('deck ends are dry and meet the land',()=>{
 for(const d of decks){
  if(d.end===null)continue;
  for(const s of [-1,1]){
   const x=d.x+s*d.length/2*cos(d.yaw),z=d.z-s*d.length/2*sin(d.yaw);
   assert(shore(x,z).d>0,'wet end at '+[x,z].map(Math.round));
   const step=land(x,z)-(footing(d.x,d.z)+d.end);
   assert(abs(step)<=.15,'step of '+step.toFixed(2)+' at '+[x,z].map(Math.round));
  }
 }
});

test('only piers, decks and waterworks stand in the water',()=>{
 const over=new Set(['timberPier','lakePier','pier','slips','light','sluice','penstock','valveHouse',
  'turbineHall','streamTurbine','lakeSpan','riverBridge','bridge','mill',
  // Rock shelves are meant to run down into the water.
  'rockBank','bankStone']);
 for(const p of scenery){
  const size=shadows[p.type];
  if(!size||over.has(p.type))continue;
  const c=cos(p.yaw),s=sin(p.yaw),
   // The soft shadow spreads a little past the walls.
   [w,d]=size.map(v=>v*p.scale-1.2);
  for(const [u,v] of [[0,0],[-w,-d],[w,-d],[-w,d],[w,d]]){
   const x=p.x+u*c+v*s,z=p.z-u*s+v*c;
   assert(shore(x,z).d>=0,p.type+' stands wet at '+[x,z].map(Math.round));
  }
 }
});
