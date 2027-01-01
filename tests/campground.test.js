import test from 'node:test';
import assert from 'node:assert/strict';
import {parkPaths,parkLinks,parkClearance,parkPlaces} from '../src/campground.js';
import {regionChunk} from '../src/wilds.js';
import {scenery} from '../src/scenery.js';
import {sites,nearCamp,groundRoads,eachLink,byLink,waterline,tracks,distance,walkingDay} from '../src/region.js';
import {TILE,roads,campRoadCount} from '../src/valley.js';
import {preset,inside} from '../src/camera.js';
import {annotations,pinAt} from '../src/atlas.js';
import {populateSites,landmarkModels} from '../src/landmarks.js';
import {createKit} from '../src/kit.js';

const {sin,cos,hypot}=Math;
const drive=parkPaths.find(p=>p.kind==='drive').line;
const publicRoads=[...groundRoads,...eachLink];

test('the campground drive rejoins the bridge road at both ends and the trails make dry loops',()=>{
 const onRoad=([x,z])=>byLink(x,z,publicRoads,0);
 assert(onRoad(drive[0])&&onRoad(drive.at(-1)));
 assert(distance(drive)>90);
 const bays=parkPaths.filter(p=>p.kind==='bay');
 assert.equal(bays.length,7);
 for(const bay of bays)assert(drive.some(([x,z])=>x===bay.line[0][0]&&z===bay.line[0][1]));
 for(const {kind,line,width} of parkPaths){
  for(const [x,z] of line)assert(waterline(x,z)>width/2);
  if(kind==='trail')for(const point of [line[0],line.at(-1)]){
    assert(onRoad(point)||parkPaths.some(p=>p.line!==line&&p.line.some(q=>String(q)===String(point))));
  }
 }
 for(const {x,z,variant,scale,yaw} of parkPlaces.filter(p=>p.type==='fence')){
  const half=variant*.8*scale;
  for(let j=0;j<=50;j++){
   const d=half*(j/25-1),a=x+d*cos(yaw),b=z-d*sin(yaw);
   assert(!byLink(a,b,[...parkLinks,...publicRoads],.2),'a rail cuts through a route');
  }
 }
});

test('the only civilian lookout is at the park and the park meshes stay dry at every detail level',()=>{
 const group=type=>scenery.filter(p=>p.type===type);
 assert.deepEqual(group('fireLookout').map(p=>p.site),['park']);
 assert.equal(group('lodge').length,1);
 assert.equal(group('picnicTable').length,12);
 for(const p of [...group('fireLookout'),...group('lodge'),...group('picnicTable')]){
  for(let lod=0;lod<3;lod++){
   const kit=createKit();
   landmarkModels[p.type](kit,lod,p.variant);
   const geo=kit.finish();geo.computeBoundingBox();
   assert(geo.index.count>0&&geo.index.count%3===0);
   for(const attr of Object.values(geo.attributes))assert(attr.array.every(Number.isFinite));
   const {min,max}=geo.boundingBox;
   for(const x of [min.x,max.x])for(const z of [min.z,max.z]){
    assert(waterline(p.x+x*cos(p.yaw)+z*sin(p.yaw),p.z-x*sin(p.yaw)+z*cos(p.yaw))>0);
   }
   geo.dispose();
  }
 }
});

test('paths and pitches are clear of scatter and timber is available beside camp',()=>{
 const trees=[];
 for(let i=-4;i<=2;i++)for(let j=-2;j<=1;j++)for(const p of regionChunk(i,j)){
  assert(!parkClearance(p.x,p.z,0),p.type);
  if(['tree','fir','pine'].includes(p.type)&&p.x>16&&hypot(p.x,p.z)<2*TILE)trees.push(p);
 }
 assert(trees.length>25);
});

test('the nearby store and ore allow separate half-day trips including work and a slower return',t=>{
 const near=scenery.filter(p=>hypot(p.x-sites.brook.x,p.z-sites.brook.z)<80);
 for(const [type,n] of Object.entries({market:1,barn:2,paddock:2,orchard:2,fallow:3})){
  assert.equal(near.filter(p=>p.type===type).length,n,type);
 }
 const store=near.find(p=>p.type==='market');
 assert(scenery.some(p=>p.type==='ore'&&hypot(p.x-sites.seam.x,p.z-sites.seam.z)<3));
 const junction=[5,1],camp=roads.slice(0,campRoadCount);
 // Follow the authored lane from the fork by the cottages in each direction.
 function to(point){
  const queue=[[junction]],seen=new Set();
  for(const route of queue){
   const [x,z]=route.at(-1);
   if(x===point[0]&&z===point[1])return route;
   if(seen.has(String([x,z])))continue;
   seen.add(String([x,z]));
   for(const [a,b,c,d,w] of camp){
    if(w<.95)continue;
    if(x===a&&z===b)queue.push([...route,[c,d]]);
    if(x===c&&z===d)queue.push([...route,[a,b]]);
   }
  }
  assert.fail('missing junction to '+point);
 }
 const east=tracks[6],west=tracks[5];
 const corner=east.findIndex(([x])=>x>store.x);
 const turn=[sites.brook.x+.95,sites.brook.z+.8];
 assert(byLink(...turn,eachLink,-1));
 const shop=distance([...to(east[0]),...east.slice(1,corner),turn,[store.x,store.z]]);
 const [a,b]=west[2],[c,d]=west[3],cut=[sites.seam.x,b+(sites.seam.x-a)*(d-b)/(c-a)];
 const ore=distance([...to(west[0]),west[1],west[2],cut,[sites.seam.x,sites.seam.z]]);
 const porch=parkPaths.find(p=>p.kind==='walk').line;
 const lodge=distance([...to(porch[0]),...porch.slice(1)]);
 assert(lodge<80);
 t.diagnostic('Camp fork to lodge steps: '+lodge.toFixed(1)+' m');
 // Provisional test assumptions only, not simulation rules.
 for(const [name,length] of [['store',shop],['ore',ore]]){
  const hours=length/5000+1+length/3000;
  t.diagnostic(name+' '+length.toFixed(1)+' m each way, '+Math.round(hours*60)+' minutes total');
  assert(hours<=walkingDay/5000/2);
 }
});

test('nearby destinations open from Sites and have usable regional labels at local zoom',()=>{
 const menu={};populateSites(menu);
 for(const p of nearCamp){
  assert(menu.innerHTML.includes('value="'+p.id+'"'));
  for(const [w,h] of [[320,568],[390,844],[844,390],[1280,800]]){
   const cam=inside(preset(p.id,w,h),w,h);
   assert(hypot(p.x-cam.x,p.z-cam.z)<6&&cam.zoom>2);
   if(p.id==='park')continue; // At this map scale the bridge falls inside the Camp label.
   const g=new Proxy({measureText:t=>({width:t.length*7})},{get:(obj,k)=>obj[k]??(()=>{})});
   const hits=annotations(g,{x:p.x,z:p.z,zoom:.11},w,h);
   assert.equal(pinAt(hits,w/2,h/2),p.id);
  }
 }
});
