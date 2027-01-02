import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorksite} from '../src/worksite.js';
import {armAt,clash,scenery} from '../src/solids.js';
import {bed,fixtures} from '../src/ridge-water.js';
import {createKit} from '../src/kit.js';
import {ridgeWaterModels} from '../src/ridge-water.js';
import {soilPatch} from '../src/soil-render.js';
import {waterPatch} from '../src/water-render.js';
import {memory} from './memory-store.js';

const open=async disk=>{const r=createWorksite(Promise.resolve(disk));await r.ready;r.setSpeed(0);return r};
const run=(r,s,dt=1)=>{for(let t=0;t<s;t+=dt)r.tick(dt)};
const level=(r,x,z)=>{const n=x*4+40+(z*4+40)*81;return r.water.depth[n]};
// A pit beside the creek, and a cut through the bank between them.
function dig(r,gap=true){
 for(let x=-2;x<=2;x+=.25)for(let z=-5;z<=-3.5;z+=.25)r.soil.cutTo(x,z,1.2,1e9);
 if(gap)for(let z=-6.5;z<=-5;z+=.25)for(const x of [-.25,0,.25])r.soil.cutTo(x,z,.8,1e9);
}
const adds=r=>{const a=r.water.audit();assert(Math.abs(a.adrift)<.001,'adrift '+a.adrift);return a};

test('the creek runs in its bed, settles, and every gallon is counted',async()=>{
 const r=await open(null),start=r.water.audit().held;run(r,200);
 const a=adds(r);
 assert(r.water.asleep);assert(Math.abs(a.held-start)<.1);assert(a.made>11&&a.piped>.99*a.made);assert.equal(a.soaked,0);
 r.water.depth.forEach((d,n)=>{if(d>.01)assert(bed[n]>0)});
});
test('a pit stays dry until the bank is cut, then fills to the creek',async()=>{
 const r=await open(null);dig(r,false);run(r,120);assert(level(r,0,-4)<.001);
 dig(r);run(r,400);assert(level(r,0,-4)>.5);adds(r);
});
test('dirt in the way holds water back, and it goes round or over, never away',async()=>{
 const r=await open(null),before=r.water.audit().held;
 for(let x=3;x<=6;x+=.25)for(let z=-7.5;z<=-5;z+=.25)r.soil.fillTo(x,z,.6);
 run(r,900);const a=adds(r);assert(a.held>before+3);assert(a.soaked>1);
});
test('leaving and coming back gives the same water as staying',async()=>{
 const disk=memory(),a=await open(disk);dig(a);a.keep();run(a,90);
 // Closing the game part way through filling.
 a.rest();await a.settled();
 const b=await open(disk);
 assert(b.water.depth.every((d,n)=>Math.abs(d-a.water.depth[n])<.0006));
 // One watches every frame. The other is caught up in long strides.
 run(a,240,1/30);run(b,240,5);
 let worst=0;for(let n=0;n<6561;n++)worst=Math.max(worst,Math.abs(a.water.depth[n]-b.water.depth[n]));
 assert(worst<.02,'apart by '+worst);adds(a);adds(b);
});
test('time a slow phone cannot keep up with is owed, not lost',async()=>{
 const a=await open(null),b=await open(null);dig(a);dig(b);
 run(a,60);for(let t=0;t<60;t++)b.tick(1,0);
 assert(b.water.owed>10);while(b.water.owed>1e-6)b.water.tick(b.soil,0);
 assert(Math.abs(a.water.audit().held-b.water.audit().held)<.01);
});
test('the bed is part of the map: only changes are saved, and older saves get the creek',async()=>{
 const disk=memory();let r=await open(disk);run(r,60);r.rest();await r.settled();assert.equal(disk.disk.size,0);
 dig(r);r.keep();await r.settled();assert([...disk.disk.keys()].some(k=>k.startsWith('water/')));
 for(const k of [...disk.disk.keys()])if(/water/.test(k))disk.disk.delete(k);
 r=await open(disk);assert(level(r,-2.75,-6)>.05);assert(Math.abs(r.soil.depth(0,-4)-1.2)<1e-3);
 r.reset();await r.settled();assert.equal(disk.disk.size,0);assert(level(r,0,-4)<.001);
});
test('the stone walls touch nothing, and the arm can never reach them',async()=>{
 const r=await open(null);
 assert.equal(clash(fixtures,scenery(r.site).filter(s=>!fixtures.includes(s))),null);
 for(let yaw=0;yaw<6.28;yaw+=.1)for(const radius of [3.2,5,7.25])for(const height of [-1,.3,3])
  assert.equal(clash(armAt({yaw,radius,height,curl:.5}),fixtures),null);
 for(const lod of [0,1]){const k=createKit();ridgeWaterModels.headwall(k,lod);assert(k.finish().attributes.position.count>50)}
});
test('water is drawn on the soil, never above dry ground beside it',async()=>{
 const r=await open(null);dig(r);run(r,300);
 const soil=soilPatch()(r.soil),geo=waterPatch()(r.water,soil),{deep,position:p}=geo.attributes;
 assert(geo.drawRange.count>3000);
 for(let o=0;o<geo.drawRange.count;o++){const k=geo.index.array[o];assert(Number.isFinite(p.getY(k)));
  if(deep.getX(k)>.02)assert(soil.attributes.position.getY(k)<.03)}
});
