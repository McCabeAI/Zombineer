import assert from 'node:assert/strict';
import test from 'node:test';
import {box,intersects} from '../src/districts.js';
import {byLink} from '../src/region.js';
import {worksPlan} from '../src/works.js';

test('Lowford factory streets join the highway or another street and pass clear of the buildings',()=>{
 const {d,items,links}=worksPlan(),access=new Set();
 const lots=items.map(p=>box(p.x,p.z,p.yaw,p.w,p.d));
 for(const [i,lot] of lots.entries()){
  for(let j=0;j<i;j++)assert(!intersects(lot,lots[j],.4),items[i].type+' overlaps '+items[j].type);
 }
 for(const link of links){
  const [x,z,u,v,r]=link;
  const lane=box((x+u)/2,(z+v)/2,-Math.atan2(v-z,u-x),Math.hypot(u-x,v-z)/2,r);
  for(const [i,lot] of lots.entries())assert(!intersects(lane,lot,.4),items[i].type+' over road');
  for(const [a,b] of [[x,z],[u,v]]){
   if(b===d/2+4)access.add(a);
   else assert(links.some(q=>q!==link&&byLink(a,b,[q],.05-q[4])),'unconnected lane at '+[a,b]);
  }
 }
 assert(access.size>=2,'no through route for deliveries');
});
