import test from 'node:test';
import assert from 'node:assert/strict';
import {land,shore,waterLevel} from '../src/land.js';
import {settlements,sites,tracks,channel,bank} from '../src/region.js';
import {rng} from '../src/valley.js';

// Rivers, steep hills, mountains, towns and open country.
const spots=[[300,400],[60,300],[0,0],[-41000,-33000],[-11400,-42700],[-34000,-28800],
 [39100,-7000],[23000,-25900],[240,-18600],[40200,50350],[-31900,42800]];
function scatter(n,seed=5){
 const r=rng(seed);
 return Array.from({length:n},(_,k)=>{
  if(k%3===0)return [-60000+128000*r(),-70000+150000*r()];
  const [x,z]=spots[k%spots.length];return [x+600*(r()-.5),z+600*(r()-.5)];
 });
}

test('the land never jumps outside the waterline', () => {
 const r=rng(17);let steep=0,all=0;
 for(const [x,z] of scatter(120000)){
  const a=r()*6.283,u=x+.25*Math.cos(a),v=z+.25*Math.sin(a);
  if(shore(x,z).d<.3||shore(u,v).d<.3)continue;
  all++;
  const d=Math.abs(land(x,z)-land(u,v));
  if(d<=.35)continue;
  // A mountain face can climb this fast. A jump stays as big however closely
  // it is looked at; a slope shrinks with the step.
  steep++;
  let most=0,last=land(x,z);
  for(let i=1;i<=64;i++){const h=land(x+(u-x)*i/64,z+(v-z)*i/64);most=Math.max(most,Math.abs(h-last));last=h}
  assert(most<d/8,`jump of ${d} m at ${x},${z}`);
  assert(d<1.1,`cliff of ${d} m at ${x},${z}`);
 }
 assert(steep<all*.005,`${steep} of ${all} are that steep`);
});

// Highest less lowest dry ground within r metres.
function rise(x,z,r){
 let lo=1e9,hi=-1e9;
 for(let a=-r;a<=r;a+=3)for(let b=-r;b<=r;b+=3){
  if(a*a+b*b>r*r||shore(x+a,z+b).d<0)continue;
  const h=land(x+a,z+b);lo=Math.min(lo,h);hi=Math.max(hi,h);
 }
 return hi-lo;
}
test('Camp, the towns, the Eastport streets and the mine stand level', () => {
 // Only the bank of the creek dips at Camp.
 assert(rise(0,0,60)<.6);
 for(const p of settlements)assert(rise(p.x,p.z,p.kind==='village'?45:100)<.01,p.id);
 assert(rise(sites.city.x,sites.city.z,200)<.01);
 assert(rise(sites.mine.x,sites.mine.z,40)<.01);
});

test('a place is the same height in whatever order it is visited', async () => {
 const other=await import('../src/land.js?again');
 assert.notStrictEqual(other.land,land);
 const at=scatter(3000,29),first=at.map(([x,z])=>land(x,z));
 const back=at.map((_,i)=>{const [x,z]=at[at.length-1-i];return other.land(x,z)}).reverse();
 assert.deepEqual(back,first);
});

test('no road is too steep to drive', () => {
 for(const [i,path] of tracks.entries())for(let j=1;j<path.length;j++){
  const [x,z]=path[j-1],[u,v]=path[j],n=Math.max(1,Math.ceil(Math.hypot(u-x,v-z)/10));
  let last=null;
  for(let k=0;k<=n;k++){
   const a=x+(u-x)*k/n,b=z+(v-z)*k/n;
   // Bridges and fords are not the ground.
   const next=shore(a,b).d<5?null:[a,b,land(a,b)];
   if(next&&last){const slope=Math.abs(next[2]-last[2])/Math.max(1,Math.hypot(a-last[0],b-last[1]));assert(slope<.2,`road ${i} climbs ${slope} at ${a},${b}`)}
   last=next;
  }
 }
});

test('the river bed lies under the water and its banks above', () => {
 let banks=0;
 for(let z=-60000;z<70000;z+=97){
  const x=channel(z);
  if(shore(x,z).d>=0)continue;
  assert(land(x,z)<waterLevel(x,z),`dry bed at ${x},${z}`);
  for(const side of [-1,1]){
   const u=x+side*(bank(z)+12);
   if(shore(u,z).d<1)continue;
   banks++;
   assert(land(u,z)>waterLevel(u,z),`drowned bank at ${u},${z}`);
  }
 }
 assert(banks>1000);
});

// A patch at a time, as the ground is laid.
test('asking the height is cheap', () => {
 let best=1e9,sum=0;const n=spots.length*40000;
 for(let run=0;run<3;run++){
  const began=performance.now();
  for(const [x,z] of spots)for(let b=0;b<200;b++)for(let a=0;a<200;a++)sum+=land(x+a*.5,z+b*.5);
  best=Math.min(best,(performance.now()-began)*1000/n);
 }
 assert(Number.isFinite(sum));
 assert(best<3,`${best} microseconds a call`);
});
