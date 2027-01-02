import assert from 'node:assert/strict';
import test from 'node:test';
import {nearCamp,countySites} from '../src/region.js';
import {landmarks,temporarySites,plots,landmarkBuildings,landmarkModels,populateSites,inLot,builtGround} from '../src/landmarks.js';
import {sites,waterline,eachLink,byLink,crossing,hydro} from '../src/region.js';
import {TILE} from '../src/valley.js';
import {weather} from '../src/decay.js';
import {scenery} from '../src/scenery.js';
import {regionChunk} from '../src/wilds.js';
import {annotations,pinAt} from '../src/atlas.js';
import {preset,inside,pitchAt} from '../src/camera.js';
import {createKit} from '../src/kit.js';

test('roadside plots face their own highway without covering a through lane',()=>{
 const {mall,outpost,base,port}=Object.fromEntries(landmarks.map(p=>[p.id,p]));
 assert(outpost.x<sites.town.x);
 assert(mall.x>sites.mill.x&&mall.x<sites.city.x&&mall.z>sites.mill.z&&mall.z<sites.city.z);
 assert(mall.w*mall.d>25000);
 assert(base.x>sites.city.x&&base.x<port.x&&base.w*base.d>outpost.w*outpost.d*3);
 assert(port.x>sites.city.x&&inLot(port,...crossing.at(-1)));
 for(const k of ['store','fuel','rest'])assert(landmarks.filter(p=>p.kind===k).length>=2);
 for(const p of landmarks){
  if(p.kind==='port'||p.kind==='dam')continue;
  const t=p.d/2+4;
  assert(byLink(p.x+p.s*t,p.z+p.c*t,[p.link],-p.link[4]+1e-6),p.id);
  for(const u of [-p.w/2,0,p.w/2])for(const v of [-p.d/2,0,p.d/2]){
   const x=p.x+u*p.c+v*p.s,z=p.z-u*p.s+v*p.c;
   assert(waterline(x,z)>0&&!byLink(x,z,eachLink,0),p.id);
  }
 }
});

test('trees return outside the irregular footprints but never grow on the lots or approaches',()=>{
 for(const p of plots){
  const a=Math.floor((p.x-p.width/2)/TILE),b=Math.floor((p.x+p.width/2)/TILE);
  const c=Math.floor((p.z-p.depth/2)/TILE),d=Math.floor((p.z+p.depth/2)/TILE);
  let fringe=0;
  for(let i=a;i<=b;i++)for(let j=c;j<=d;j++)for(const q of regionChunk(i,j)){
   assert(!builtGround(p,q.x,q.z),q.type+' in '+p.name);
   if(inLot(p,q.x,q.z))fringe++;
  }
  if(p.clear)assert(fringe>0,p.name+' has a rectangular clearing');
  for(const q of landmarkBuildings.filter(q=>q.site===p.id&&waterline(q.x,q.z)>0))
   assert(builtGround(p,q.x,q.z),q.type+' missing its reserved footprint');

 }
});

// The dam is the one place where the road passes above other meshes.
// Clip each triangle to the two kerbs. Along an edge the ramp height is
// piecewise linear and concave, so only the clipped endpoints can be worst.
function belowCrest(p,geo){
 const s=Math.sin(p.yaw)*p.scale,c=Math.cos(p.yaw)*p.scale;
 const pos=geo.attributes.position.array,index=geo.index.array;
 const half=5.85/2;
 function check(x,y){
  const deck=16.459-Math.max(0,Math.abs(x)-56)*16.4/56;
  assert(Math.abs(x)<=112&&y<deck,p.type+' protrudes through crest at '+x);
 }
 const points=[];
 for(let i=0;i<pos.length;i+=3){
  const x=p.x-hydro.x+c*pos[i]+s*pos[i+2],y=p.scale*pos[i+1];
  const z=p.z-hydro.z+6-s*pos[i]+c*pos[i+2];
  points.push([x,y,z]);
  if(Math.abs(z)<=half)check(x,y);
 }
 for(let i=0;i<index.length;i+=3)for(let j=0;j<3;j++){
  const [x,y,z]=points[index[i+j]],[a,b,d]=points[index[i+(j+1)%3]];
  for(const edge of [-half,half]){
   const t=(edge-z)/(d-z);
   if(t>0&&t<1)check(x+t*(a-x),y+t*(b-y));
  }
 }
}

test('landmark meshes render at every detail level inside their reserved sites',()=>{
 const bounds=new Map(),below=new Map();
 for(const p of landmarkBuildings){
  const site=plots.find(q=>p.site===q.id);
  for(let l=0;l<3;l++){
   const key=[p.type,p.variant,l].join('/');
   if(!bounds.has(key)){
    const k=createKit();landmarkModels[p.type](k,l,p.variant);
    const geo=k.finish();geo.computeBoundingBox();
    assert(geo.index.count>0&&geo.index.count%3===0,key);
    for(const a of Object.values(geo.attributes))assert(a.array.every(Number.isFinite),key);
    bounds.set(key,geo.boundingBox);
    if(p.site==='dam'&&['rockBank','penstock'].includes(p.type))below.set(key,geo);
    else geo.dispose();
   }
   const {min,max}=bounds.get(key);
   const buried=p.site==='dam'&&below.has(key);
   if(buried)belowCrest(p,below.get(key));
   const s=Math.sin(p.yaw)*p.scale,c=Math.cos(p.yaw)*p.scale;
   for(const x of [min.x,max.x])for(const z of [min.z,max.z]){
    const X=p.x+c*x+s*z,Z=p.z-s*x+c*z;
    assert(inLot(site,X,Z,.01),key+' outside '+p.site);
    if(buried&&Math.abs(X-hydro.x)<=112&&Math.abs(Z-hydro.z+6)<=2.925)continue;
    // The ramps run on to the road, and the right one's outer kerb meets the
    // bend onto the apron.
    if(p.site==='dam'&&p.type==='crestRamp'&&
       Math.abs(Math.abs(X-hydro.x)-112)<1.3&&Math.abs(Z-hydro.z+6)<3.8)continue;
    assert(!byLink(X,Z,eachLink,0),key+' on the road at '+p.site);
   }
  }
 }
 for(const geo of below.values())geo.dispose();
});

test('legacy props stay out of the new fleet and building damage persists at each address',()=>{
 assert(!scenery.some(p=>['car','tractor','logs','cargo','litter','lamp','bench','sign'].includes(p.type)));
 for(const id of ['town','mill','city','ford']){
  const homes=scenery.filter(p=>['residence','townhouse','highrise','cottage'].includes(p.type)&&
    Math.hypot(p.x-sites[id].x,p.z-sites[id].z)<300);
  const stages=new Set();
  for(const p of homes){
   stages.add(p.variant>>3);
   assert.deepEqual(weather({...p,variant:p.variant&7}),p);
  }
  assert.deepEqual(stages,new Set([1,2,3]));
 }
});

test('all site shortcuts and zoomed map targets lead to the actual lots',()=>{
 const select={};populateSites(select);
 const ids=[...select.innerHTML.matchAll(/<option value="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(ids).size,ids.length);
 assert.equal(ids.length,landmarks.length+nearCamp.length+temporarySites.length+countySites.length);
 for(const site of landmarks){
  assert(ids.includes(site.id));
  for(const [w,h] of [[320,568],[390,844],[844,390],[1280,800]]){
   const target=inside(preset(site.id,w,h),w,h);
   assert(Math.abs(target.x-site.x)<1&&Math.abs(target.z-site.z)<6);
   assert(site.width*target.zoom<w&&site.depth*target.zoom*pitchAt(target.zoom)<h);
   const ctx=new Proxy({measureText:v=>({width:7*v.length})},{get:(o,k)=>o[k]??(()=>{})});
   const hits=annotations(ctx,{x:site.x,z:site.z,zoom:.1},w,h);
   assert.equal(pinAt(hits,w/2,h/2),site.id);
  }
 }
});

test('both emergency compounds have an approach outside a town-sized enclosure',()=>{
 for(const [id,width,depth,length] of [['outpost',90,80,75],['base',275,220,125]]){
  const p=landmarks.find(p=>p.id===id);
  const local=landmarkBuildings.filter(o=>o.site===id).map(o=>({
   type:o.type,x:(o.x-p.x)*p.c-(o.z-p.z)*p.s,z:(o.x-p.x)*p.s+(o.z-p.z)*p.c
  }));
  const gate=local.find(o=>o.type==='fortGate');
  const walls=local.filter(o=>o.type==='fortWall'&&o.z<gate.z);
  assert(Math.max(...walls.map(o=>o.x))-Math.min(...walls.map(o=>o.x))>width);
  assert(gate.z-Math.min(...walls.map(o=>o.z))>depth);
  const posts=local.filter(o=>o.type==='fortWatch'&&o.z>gate.z);
  assert(posts.length>=6&&Math.max(...posts.map(o=>o.z))-gate.z>length);
  const spans=[...new Set(posts.map(o=>Math.round(o.z)))].sort((a,b)=>a-b).map(z=>{
   const pair=posts.filter(o=>Math.round(o.z)===z);
   assert.equal(pair.length,2);
   return Math.abs(pair[0].x-pair[1].x);
  });
  assert(spans.at(-1)>spans[0]*2);
 }
});

test('the port spans both sides of the highway and its piers follow the coast',()=>{
 const district=landmarkBuildings.filter(p=>p.site==='port');
 const [,shore]=crossing.at(-1);
 for(const type of ['pub','iceWorks','fishShop','autoSales','towShop','yardRail','harborOffice'])
  assert(district.some(p=>p.type===type),type);
 for(const side of [-1,1])assert(district.filter(p=>p.type==='saltHouse'&&(p.z-shore)*side>0).length>8);
 assert(new Set(district.filter(p=>p.type==='pier').map(p=>p.yaw)).size>=3);
});

test('the shopping center has varied frontages around a central arcade',()=>{
 const mall=landmarkBuildings.filter(p=>p.site==='mall');
 assert(new Set(mall.filter(p=>p.type==='outlet').map(p=>p.yaw)).size>4);
 assert(mall.some(p=>p.type==='outletDome'));
 assert(mall.filter(p=>p.type==='outletAnchor').length>=2);
});
