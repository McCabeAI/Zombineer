import assert from 'node:assert/strict';
import test from 'node:test';
import {Mesh,MeshBasicMaterial,Raycaster,DoubleSide,Vector3} from 'three';
import {createKit} from '../src/kit.js';
import {mesaPlan,mesaModels,approach} from '../src/mesa.js';
import {south,eachLink,byLink,routeNodes,tracks,distance} from '../src/region.js';
import {bend,mainStreet} from '../src/southern.js';
import {plots,landmarks,landmarkBuildings,populateSites,paintLandmarks} from '../src/landmarks.js';
import {annotations} from '../src/atlas.js';

test('the southern drive crosses the dam and shares exactly one arc with the lake loop',()=>{
 const {road,crest,rim,lakeRoad,feeder,east}=south;
 assert.deepEqual(road[0],bend);
 assert.deepEqual(road.at(-1),crest[0]);
 assert.deepEqual(crest.at(-1),east);
 assert(byLink(mainStreet.x,mainStreet.z,eachLink,0));
 assert(distance(road)>70000);
 const ends=(p,[a,b,c,d])=>a===p[0]&&b===p[1]||c===p[0]&&d===p[1];
 for(const [p,n] of [[bend,2],[east,3],[crest[0],2],[feeder[0],3],[feeder.at(-1),3],
  [lakeRoad[0],3],[lakeRoad.at(-1),3]])assert.equal(eachLink.filter(link=>ends(p,link)).length,n,String(p));
 for(const [i,p] of rim.entries()){
  const q=rim[(i+1)%rim.length];
  assert.equal(eachLink.filter(link=>ends(p,link)&&ends(q,link)).length,1,'shore segment '+i);
 }
 assert(tracks.includes(road)&&tracks.includes(lakeRoad)&&tracks.includes(crest));
 // The old cut across the woods is gone. Preserve the original driveway.
 for(const [x,z] of [[-8900,26000],[-13300,36500],[-3950,56300]])
  assert(!byLink(x,z,eachLink,500));
 const shop=landmarks.find(p=>p.id==='dunes-store');
 assert(Math.hypot(shop.x+20854.8862,shop.z-54136.901)<.01);
});

test('temporary labels identify southern sites without revealing their ground plans',()=>{
 const menu={};populateSites(menu);
 const pen=new Proxy({measureText:t=>({width:t.length*7})},{get:(o,k)=>o[k]??(()=>{})});
 for(const id of ['junction','midway','cutover','landing','shore-0']){
  const p=plots.find(q=>q.id===id);
  assert(p&&!p.name);
  assert(menu.innerHTML.includes('value="'+id+'"'));
  assert(![...routeNodes,...landmarks].includes(p));
  const models=landmarkBuildings.filter(q=>q.site===id);
  assert(models.length>0&&models.every(q=>q.unlisted));
  for(const zoom of [.01,.11,.59]){
   const hits=annotations(pen,{x:p.x,z:p.z,zoom},390,844);
   assert.equal(hits.some(q=>q.id===id),zoom<.58&&(!['landing','shore-0'].includes(id)||zoom>=.019));
   let count=0;
   const g=new Proxy({},{get:()=>()=>count++});
   paintLandmarks(g,{x0:p.x-185,x1:p.x+185,z0:p.z-180,z1:p.z+180},zoom);
   assert.equal(count,0);
  }
 }
});

test('stepped rock screens the road at driver height while leaving a six-metre pass clear',()=>{
 const material=new MeshBasicMaterial({side:DoubleSide});
 const shapes=new Map();
 const cliffs=mesaPlan().items.filter(p=>p.type==='mesaWall').map(p=>{
  if(!shapes.has(p.variant)){
   const kit=createKit();mesaModels.mesaWall(kit,2,p.variant);shapes.set(p.variant,kit.finish());
  }
  const m=new Mesh(shapes.get(p.variant),material);
  m.position.set(p.x,0,p.z);m.scale.setScalar(p.scale);m.rotation.y=p.yaw;m.updateMatrixWorld();
  return m;
 });
 const hit=(a,b)=>{
  const ray=new Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b));
  return ray.intersectObjects(cliffs,false).length>0;
 };
 const targets=[[-7,8,-13],[-48,8,-13],[41,6,-5],[60,5,0],[-12,7,21],
  [47,4,55],[-69,4,53],[0,4,67],[0,18,-40]].map(p=>new Vector3(...p));
 const blocked=(x,z)=>targets.every(p=>hit(new Vector3(x,1.6,z),p));
 let hidden=0;
 for(let i=0;i<72;i++){
  const angle=i*Math.PI/36;
  if(blocked(380*Math.cos(angle),380*Math.sin(angle)))hidden++;
 }
 assert(hidden>=68,'obstructed bearings: '+hidden+'/72');
 assert(!blocked(83,.3));
 for(let i=1;i<approach.length;i++){
  const [a,b]=approach[i-1],[c,d]=approach[i],n=Math.ceil(Math.hypot(c-a,d-b));
  for(let j=0;j<=n;j++){
   const x=a+(c-a)*j/n,z=b+(d-b)*j/n;
   if(x>=158)assert(blocked(x,z),'visible on approach at '+[x,z]);
   for(const side of [-3,0,3]){
    const u=x+side*(d-b)/Math.hypot(c-a,d-b),v=z-side*(c-a)/Math.hypot(c-a,d-b);
    assert(!hit(new Vector3(u,90,v),new Vector3(u,0,v)),'blocked road at '+[u,v]);
   }
  }
 }
 for(const geo of shapes.values())geo.dispose();
 material.dispose();
});
