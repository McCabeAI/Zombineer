import test from 'node:test';
import assert from 'node:assert/strict';
import {annotations} from '../src/atlas.js';
import {plots,landmarks,landmarkBuildings,wheelRuts,populateSites,paintLandmarks} from '../src/landmarks.js';
import {hydro,channel,bank,sites,byLink,eachLink,distance,waterline,routeNodes} from '../src/region.js';
import {biome} from '../src/relief.js';
import {regionChunk} from '../src/wilds.js';
import {TILE} from '../src/valley.js';

const at=id=>plots.find(p=>p.id===id);
const measure=new Proxy({measureText:v=>({width:7*v.length})},{get:(o,k)=>o[k]??(()=>{})});
test('the sand track joins the mart at its western drive and stays in the dunes',()=>{
 const here=at('cutover'),mart=at('dunes-store');
 const {points,segments}=wheelRuts;
 assert(distance(points)>21000&&distance(points)<26000);
 assert(here.x< -42000&&here.x> -43500&&here.z>46700&&here.z<54000);
 assert(byLink(...points[0],[mart.link],-2.85));
 assert(Math.hypot(points[0][0]-mart.x,points[0][1]-mart.z)<26);
 assert.deepEqual(points.at(-1),[here.x+here.w/2,here.z]);
 for(const [i,[x,z,u,v]] of segments.entries()){
  assert(x>u&&Math.hypot(u-x,v-z)<55);
  assert.equal(biome(x,z),'desert');
  assert(waterline(x,z)>10);
  if(i>1)assert(!byLink(x,z,eachLink,2));
 }
});
test('the temporary pin targets the site without painting buildings or tracks on the atlas',()=>{
 const site=at('cutover'),menu={};populateSites(menu);
 assert(menu.innerHTML.includes(site.id));
 assert(![...routeNodes,...landmarks].some(p=>p.id===site.id));
 for(const [x,z] of [[site.x,site.z],wheelRuts.points[450]]){
  for(const zoom of [.019,.048,.14,.59]){
   const hits=annotations(measure,{x,z,zoom},390,844);
   assert.equal(hits.some(p=>p.id===site.id),x===site.x&&zoom<.58);
   let calls=0;
   const context=new Proxy({},{get:()=>()=>{calls++}});
   paintLandmarks(context,{x0:x-115,x1:x+115,z0:z-90,z1:z+90},zoom);
   assert.equal(calls,0);
  }
 }
});
test('local terrain leaves the paired ruts visible through the entire crossing',()=>{
 const tiles=new Set();
 for(const [x,z,u,v] of wheelRuts.segments){
  for(let i=Math.floor((u-14)/TILE);i<=Math.floor((x+14)/TILE);i++)
   for(let j=Math.floor((Math.min(z,v)-14)/TILE);j<=Math.floor((Math.max(z,v)+14)/TILE);j++){
    const key=i+','+j;
    if(tiles.has(key))continue;
    tiles.add(key);
    const nearby=wheelRuts.segments.filter(([a,b,c,d])=>a>i*TILE-20&&c<(i+1)*TILE+20);
    for(const p of regionChunk(i,j)){
     const r=({mesa:6.4,cactus:1.31,sandstone:2.12,drybrush:.87,pebble:.39}[p.type]||0)*p.scale;
     assert(!byLink(p.x,p.z,nearby,r),p.type+' on track');
    }
   }
 }
});
test('industrial scenery follows the two loops, inland from the coast',()=>{
 const lumber=at('northwood'),a=at('north-rest'),works=at('works');
 assert(lumber.x>sites.mill.x&&lumber.z<sites.mill.z);
 assert(lumber.x>a.x&&lumber.link===a.link);
 for(let dx=-4000;dx<=4000;dx+=1000)
  assert.equal(biome(lumber.x+dx,lumber.z),'forest');
 for(const p of [works,hydro])assert(p.x>sites.ford.x&&p.z>sites.ford.z);
 assert(Math.hypot(works.x-hydro.x,works.z-hydro.z)<3000);
 assert.equal(channel(hydro.z),hydro.x);
 assert(bank(hydro.z-700)>3*bank(hydro.z+90));
 for(const z of [-32,51])assert(byLink(hydro.x+134,hydro.z+z,eachLink,-2.85));
 for(let z=-100;z<=100;z++)assert(waterline(hydro.x+134,hydro.z+z)>10);
 const dam=landmarkBuildings.filter(p=>p.site==='dam');
 assert.equal(dam.filter(p=>p.type==='sluice').length,7);
 const hall=dam.find(p=>p.type==='turbineHall');
 for(const p of dam.filter(p=>p.type==='penstock')){
  assert(Math.abs(p.x-hall.x)<17);
  assert(p.z+16.4>=hall.z-10&&p.z-14.5<=hydro.z-2.5);
 }
});
