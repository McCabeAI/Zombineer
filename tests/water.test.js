import test from 'node:test';
import assert from 'node:assert/strict';
import {createWater} from '../src/water.js';
import {finish} from '../src/water-away.js';
import {createReach,createBasin} from '../src/river-network.js';
import {createWorld} from '../src/world-save.js';
import {createSite,dig,pile,NORMAL,SIZE,plans} from '../trials/water/site.js';
import {createValley} from '../trials/water/valley.js';

const none=new Float32Array(SIZE*SIZE),sum=a=>a.reduce((n,v)=>n+v,0);
const ditch=s=>{for(let x=14;x<46;x+=.5)dig(s,x,30,1.83,none)};
const dam=s=>{const c=plans.bend.river(36);for(let x=c-7;x<=c+7;x+=.5)pile(s,x,36,.45,1e9)};

test('water finds its level in a pit and none is lost',()=>{
 const n=32,ground=new Float32Array(n*n).fill(1);
 for(let z=8;z<24;z++)for(let x=8;x<24;x++)ground[x+z*n]=0;
 const w=createWater({nx:n,nz:n,ground});
 for(let z=8;z<24;z++)for(let x=8;x<12;x++)w.depth[x+z*n]=2;
 const v=w.volume();w.run(120);
 assert.ok(Math.abs(w.volume()-v)<1e-3*v);
 const a=w.depth[9+10*n],b=w.depth[22+20*n];
 assert.ok(Math.abs(a-b)<.005,`${a} ${b}`);
});
test('a very deep pit beside the river stays calm',()=>{
 const s=createSite('bend');
 for(let z=28;z<33;z++)for(let x=12;x<18;x++){const i=x*4+z*4*SIZE;for(let b=0;b<4;b++)for(let a=0;a<4;a++)s.cut[i+a+b*SIZE]=2.25}
 s.touched();s.water.run(90);
 const was=s.water.depth.slice();s.water.run(1);
 let most=0;for(let i=0;i<was.length;i++)most=Math.max(most,Math.abs(was[i]-s.water.depth[i]));
 assert.ok(most<.02,'moved '+most);
});
test('a ditch fills, a dam turns the river, and leaving gives the same answer as staying',()=>{
 const stay=createSite('bend'),leave=createSite('bend');
 for(const s of [stay,leave]){s.water.takeOut();ditch(s);dam(s)}
 const start=stay.water.volume(),T=320,a=[0,0];
 for(let k=0;k<T/20;k++){stay.water.run(20);stay.water.takeOut().forEach((v,i)=>a[i]+=v)}
 assert.ok(Math.abs(stay.water.volume()-start+sum(a)-NORMAL*T)<1,'every drop is accounted for');
 const b=finish(leave.away.pass(T,NORMAL));
 assert.ok(a[1]>5*a[0],'most of the river goes down the ditch');
 a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<.01*NORMAL*T,`${a} ${b}`));
 let off=0,wet=0;
 for(let i=0;i<SIZE*SIZE;i++)if(stay.water.depth[i]>.02){wet++;off+=Math.abs(stay.water.depth[i]-leave.water.depth[i])}
 assert.ok(off/wet<.01,'average gap '+off/wet);
 finish(leave.away.pass(900,NORMAL));
 assert.ok(leave.away.asleep,'a settled place costs nothing');
});
test('a change upstream reaches the miles below late, and no water is lost',()=>{
 const r=createReach({length:3200,width:8,slope:.003,flow:7.5}),before=r.volume();
 let out=r.pass(0,300);
 assert.ok(out>7*300,'the far end has not noticed yet');
 out+=r.pass(0,7200);
 assert.ok(r.flowAt(1)<.4);
 assert.ok(Math.abs(before-out-r.volume())<1e-6*before);
 const b=createBasin({area:1000,lip:.5,width:3});
 assert.equal(b.pass(400,600),0);
 const over=b.pass(6000,6000);
 assert.ok(Math.abs(b.stored+over-6400)<1e-6&&b.depth>.5);
});
test('only changed tiles are saved and a diverted river comes back',async()=>{
 const db=new Map(),storage={read:async k=>k.map(x=>structuredClone(db.get(x))),write:async b=>{for(const [k,v] of b)v===undefined?db.delete(k):db.set(k,structuredClone(v))}};
 const world=createWorld(storage),v=createValley(world);
 v.visit('bend');v.save();await world.flush();
 assert.equal(db.size,0,'an untouched river saves nothing');
 ditch(v.sites.bend);dam(v.sites.bend);
 finish(v.pass(300));v.save();await world.flush();
 const w=createValley(createWorld(storage));
 assert.ok(await w.load());
 assert.ok(!w.sites.ford.changed&&w.clock===300);
 let off=0,wet=0;
 const a=v.sites.bend.water.depth,b=w.sites.bend.water.depth;
 for(let i=0;i<a.length;i++)if(a[i]>.02){wet++;off+=Math.abs(a[i]-b[i])}
 assert.ok(off/wet<.03,'average gap '+off/wet);
});
