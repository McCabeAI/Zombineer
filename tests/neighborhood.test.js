import assert from 'node:assert/strict';
import test from 'node:test';
import {neighborhoodModels,neighborhoodPlan} from '../src/junction.js';
import {box,intersects} from '../src/districts.js';
import {byLink} from '../src/region.js';
import {createKit} from '../src/kit.js';

test('The local streets reach the highway on both sides and keep the crossing clear',()=>{
 const {items,links,walks,clear,w,d}=neighborhoodPlan();
 const highway=box(0,0,0,w/2,5);
 const joins=[new Set(),new Set()];
 for(const link of links){
  const [x,z,u,v,r]=link;
  const lane=box((x+u)/2,(z+v)/2,-Math.atan2(v-z,u-x),Math.hypot(u-x,v-z)/2,r);
  for(const p of items)assert(!intersects(lane,p,.4),p.type+' over road');
  for(const [a,b] of [[x,z],[u,v]]){
   if(b===0)joins[+(z+v>0)].add(a);
   else assert(links.some(q=>q!==link&&byLink(a,b,[q],.05-q[4])),'unconnected lane at '+[a,b]);
   assert(clear(a,b));
  }
 }
 for(const side of joins)assert(side.size>=2);
 for(const [x,z,u,v,r] of walks){
  assert(v===0||byLink(u,v,links,0),'disconnected footpath from '+[x,z]);
  const walk=box((x+u)/2,(z+v)/2,-Math.atan2(v-z,u-x),Math.hypot(u-x,v-z)/2,r);
  const doorstep=box(x,z,0,.2,.2);
  for(const p of items)if(intersects(walk,p))assert(intersects(doorstep,p),p.type+' obstructs the walk');
 }
 for(const [i,p] of items.entries()){
  assert(clear(p.x,p.z));
  assert(!intersects(p,highway),p.type+' on the highway');
  assert(Math.abs(p.x)+p.rad<w/2&&Math.abs(p.z)+p.rad<d/2,p.type+' too close to tile edge');
  for(let j=0;j<i;j++)assert(!intersects(p,items[j],.4),p.type+' overlaps '+items[j].type);
 }
});

test('Homes and civic buildings fit their reserved plots at every detail level',()=>{
 const {items}=neighborhoodPlan(),seen=new Set();
 const homes=items.filter(p=>p.type==='veranda'||p.type==='patioHouse');
 assert(homes.length>=40&&homes.length<=50);
 assert(new Set(homes.map(p=>p.variant)).size>=8);
 for(const p of items){
  const key=p.type+p.variant;
  if(seen.has(key))continue;
  seen.add(key);
  for(const level of [0,1,2]){
   const k=createKit();
   neighborhoodModels[p.type](k,level,p.variant);
   const geo=k.finish();
   geo.computeBoundingBox();
   const {min,max}=geo.boundingBox;
   assert(Math.max(-min.x,max.x)*p.scale<=p.w&&Math.max(-min.z,max.z)*p.scale<=p.d,key+' exceeds plot');
   geo.dispose();
  }
 }
});
