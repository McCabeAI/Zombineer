import test from 'node:test';
import assert from 'node:assert/strict';
import {byways,plots,wheelRuts,populateSites} from '../src/landmarks.js';
import {makeBackroads,paintBackroads} from '../src/backroads.js';
import {hillLinks} from '../src/mirror-shore.js';
import {biome} from '../src/relief.js';
import {groundDetail} from '../src/sand-track.js';
import {byLink,countySites,distance,eachLink,routeNodes,tracks,waterline} from '../src/region.js';
import {regionChunk} from '../src/wilds.js';
import {TILE} from '../src/valley.js';
import {preset,inside} from '../src/camera.js';
import {annotations,pinAt} from '../src/atlas.js';

const {roads,buildings}=byways;
const menu={};
populateSites(menu);

test('county destinations have local signs and direct phone navigation',()=>{
 const ctx=new Proxy({measureText:t=>({width:t.length*7})},{get:(o,k)=>o[k]??(()=>{})});
 assert.equal(countySites.filter(p=>p.kind==='town').length,3);
 assert.equal(countySites.filter(p=>p.kind==='village').length,8);
 for(const p of countySites){
  assert(menu.innerHTML.includes('value="'+p.id+'"'));
  for(const [w,h] of [[390,844],[844,390],[1365,768]]){
   const c=inside(preset(p.id,w,h),w,h);
   assert(Math.hypot(c.x-p.x,c.z-p.z)<8);
   const hits=annotations(ctx,{...p,zoom:.016},w,h);
   assert.equal(pinAt(hits,w/2,h/2),p.id);
   assert(hits.find(q=>q.id===p.id).width>0);
  }
 }
});

test('new through roads and minor lanes stay above the water between vertices',()=>{
 const dry=path=>{
  for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[u,v]=path[i],steps=Math.ceil(Math.hypot(x-u,z-v)/12);
   for(let j=0;j<=steps;j++)assert(waterline(x+(u-x)*j/steps,z+(v-z)*j/steps)>4);
  }
 };
 for(const route of tracks.slice(-13))dry(route);
 for(const r of roads)dry(r.path);
 for(const p of buildings)assert(waterline(p.x,p.z)>12);
});

test('lanes branch from travelled roads and trails, with returns and overgrown ends',()=>{
 const roots=[...eachLink,...hillLinks,...wheelRuts.segments];
 const touches=(r,links)=>byLink(...r.path[0],links,0);
 for(const [i,r] of roads.entries()){
  if(r.parent<0)assert(touches(r,roots));
  else{
   assert(r.parent<i&&roads[r.parent].path.includes(r.path[0]));
   if(roads[r.parent].hidden)assert(r.hidden);
  }
  if(r.foot)assert(r.hidden);
  if(r.returns)assert(!r.building&&byLink(...r.path.at(-1),roots,0));
  if(r.building){
   const [x,z]=r.path.at(-1),b=r.building;
   assert(Math.abs(Math.hypot(x-b.x,z-b.z)-5.5)<.01);
  }
 }
 for(const links of [hillLinks,wheelRuts.segments]){
  const forks=roads.filter(r=>r.parent<0&&touches(r,links));
  assert(forks.length>2&&forks.every(r=>r.hidden));
 }
 assert(roads.filter(r=>r.returns&&distance(r.path)>4500).length>=3);
 assert(roads.filter(r=>!r.returns&&!r.building).length>80);
 assert(roads.filter(r=>r.foot&&biome(...r.path.at(-1))==='forest').length>100);
 assert(buildings.filter(p=>p.type==='burnout').length>roads.length*.6);
 assert.equal(new Set(buildings.filter(p=>p.type==='burnout').map(p=>p.variant)).size,4);
});

test('the single intact site is stable across reloads and absent from the map and menu',()=>{
 const intact=buildings.filter(p=>p.reserve);
 assert.equal(intact.length,1);
 const [p]=intact,r=roads.find(q=>q.building===p);
 assert(r.foot&&r.depth>=2&&r.hidden&&p.unlisted);
 assert.equal(biome(p.x,p.z),'forest');
 assert(Math.hypot(p.x,p.z)>40000&&!byLink(p.x,p.z,eachLink,900));
 assert.deepEqual(p.reserve,{condition:'untouched',supplies:'abundant'});
 assert(!menu.innerHTML.includes(p.site)&&!routeNodes.some(q=>q.id===p.site));
 const again=makeBackroads(plots,wheelRuts).buildings;
 assert.deepEqual(again.filter(q=>q.reserve),intact);
});

test('private paths and footpaths leave no line at map zoom',()=>{
 let strokes=0;
 const g=new Proxy({stroke(){strokes++}},{get:(o,k)=>o[k]??(()=>{})});
 const box={x0:-60000,x1:68000,z0:-70000,z1:80000};
 paintBackroads(g,box,.02,roads);
 paintBackroads(g,box,groundDetail-.001,roads.filter(p=>p.hidden));
 assert.equal(strokes,0);
 paintBackroads(g,box,groundDetail,roads.filter(p=>p.hidden));
 assert(strokes>0);
});

test('tile boundaries keep growth off both ruts and foundations',()=>{
 for(const r of roads){
  const points=[r.path[Math.floor(r.path.length/2)]];
  if(r.building)points.push([r.building.x,r.building.z]);
  for(const [x,z] of points){
   assert(byLink(x,z,byways.near(x,z),0));
   for(const p of regionChunk(Math.floor(x/TILE),Math.floor(z/TILE))){
    const extra=({tree:2.55,pine:2,fir:2,peak:8.36,mesa:6.4}[p.type]||0)*p.scale;
    assert(!byLink(p.x,p.z,byways.near(p.x,p.z),extra));
   }
  }
 }
});
