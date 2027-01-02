import test from 'node:test';
import assert from 'node:assert/strict';
import {deckAt,standingOn} from '../src/decks.js';
import {riverBridges} from '../src/river-bridges.js';
import {spans,hydro,tracks} from '../src/region.js';
import {land,footing} from '../src/land.js';

const {cos,sin,hypot,abs,ceil}=Math;
test('a drive over any bridge or the dam stays on top of it, with no step on or off',()=>{
 const ways=[...riverBridges,...spans.map(p=>({...p,length:p.count*8})),{x:hydro.x,z:hydro.z-6,yaw:0,length:224}];
 for(const b of ways){
  let last=null,over=0;
  for(let u=-b.length/2-6;u<=b.length/2+6;u+=.1){
   const x=b.x+u*cos(b.yaw),z=b.z-u*sin(b.yaw),h=standingOn(x,z);
   if(deckAt(x,z)!==undefined){over++;assert(h>=land(x,z)-1e-9,'under the ground')}
   if(last!==null)assert(abs(h-last)<.05,`step of ${abs(h-last).toFixed(3)} at ${x.toFixed(0)},${z.toFixed(0)}`);
   last=h;
  }
  assert(over*.1>b.length-1);assert(standingOn(b.x,b.z)>=footing(b.x,b.z)+.06);
 }
 assert.equal(deckAt(0,0),undefined);
});

test('the trade route and the mountain pass climb 8.5% at most, and run smoothly',()=>{
 for(const path of [tracks[0],tracks[25]]){
  const at=[];for(let j=1;j<path.length;j++){const [x,z]=path[j-1],[u,v]=path[j],l=hypot(u-x,v-z),n=ceil(l/4)||1;for(let k=0;k<n;k++)at.push([x+(u-x)*k/n,z+(v-z)*k/n,l/n])}
  const h=at.map(([x,z])=>standingOn(x,z));
  for(let k=5;k<h.length;k++){let run=0;for(let i=k-5;i<k;i++)run+=at[i][2];if(run>15)assert(abs(h[k]-h[k-5])/run<.085,`${(abs(h[k]-h[k-5])/run).toFixed(3)} at ${at[k].slice(0,2).map(Math.round)}`)}
 }
});
