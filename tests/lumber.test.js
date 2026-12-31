import assert from 'node:assert/strict';
import test from 'node:test';
import {createKit} from '../src/kit.js';
import {byLink} from '../src/region.js';
import {lumberModels,lumberPlan} from '../src/lumber.js';

test('the lumber haul loop connects both highway drives without clipping the loading bays',()=>{
 const {roads,items,d}=lumberPlan();
 const loop=roads[0];
 for(const end of [loop[0],loop.at(-1)])assert.equal(end[1],d/2+4);
 assert.notEqual(loop[0][0],loop.at(-1)[0]);
 const lanes=roads.flatMap(path=>path.slice(1).map(([x,z],i)=>[...path[i],x,z,3.9]));
 for(const p of items){
  const k=createKit();
  lumberModels[p.type](k,0,p.variant);
  const geo=k.finish(),v=geo.attributes.position;
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  for(let i=0;i<v.count;i++){
   if(v.getY(i)>4)continue;
   const x=v.getX(i),z=v.getZ(i);
   assert(!byLink(p.x+c*x+s*z,p.z-s*x+c*z,lanes,0),p.type);
  }
  geo.dispose();
 }
 const hall=items.find(p=>p.type==='sawHall');
 const decks=items.filter(p=>p.type==='logDeck'&&p.z===hall.z);
 for(const side of [-1,1])assert(decks.some(p=>Math.sign(p.x-hall.x)===side));
});
