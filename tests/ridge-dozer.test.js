import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorksite} from '../src/worksite.js';
import {createRidgeDozer} from '../src/ridge-dozer.js';
import {paint,planDig} from '../src/earthwork.js';
import {x,z} from '../src/dig-site.js';
import {memory} from './memory-store.js';

const open=async disk=>{
 const site=createWorksite(Promise.resolve(disk)),dozer=createRidgeDozer(site);await dozer.ready;return {site,dozer};
};
const run=({site,dozer},s)=>{for(let t=0;t<s;t+=.05){site.tick(.05);dozer.tick(.05)}};
const breathe=()=>new Promise(r=>setTimeout(r,20));
const near=(a,b,e=.02)=>assert(Math.abs(a-b)<e,a+' vs '+b);
const key='thing/iron-ridge-dozer';

test('nothing is stored or drawn until the bulldozer is brought in',async()=>{
 const disk=memory(),g=await open(disk);
 assert(!g.dozer.here);assert.equal(g.site.shown,null);assert.equal(disk.disk.size,0);
 await g.dozer.bring();await g.site.settled();
 assert(g.dozer.here&&g.site.shown.dozer);assert(disk.disk.has(key));
});

test('it is where it was left after closing, without loading physics',async()=>{
 const disk=memory();let g=await open(disk);await g.dozer.bring();
 g.dozer.order({x:x-6,z:z+9});run(g,16);await g.site.settled();
 const p={...g.dozer.pose};near(p.x,x-6,.6);
 g=await open(disk);
 for(const k of ['x','z','yaw','lift'])near(g.dozer.pose[k],p[k],1e-6);
 assert.equal(g.dozer.tick(.1),false);
 await g.dozer.bring();run(g,2);near(g.dozer.pose.x,p.x);near(g.dozer.pose.z,p.z);
});

test('closing mid-drive keeps it within a moment of where it was',async()=>{
 const disk=memory();let g=await open(disk);await g.dozer.bring();
 g.dozer.order({x:x-10,z:z+10.6});run(g,4);await g.site.settled();
 const p={...g.dozer.pose};assert(g.dozer.moving);
 g=await open(disk);assert(Math.hypot(g.dozer.pose.x-p.x,g.dozer.pose.z-p.z)<3);
});

test('a parked machine settles when the crew digs or the ground is wiped',async()=>{
 const disk=memory();let g=await open(disk);await g.dozer.bring();run(g,1);
 const cells=new Map();paint(cells,{x:-5,z:-1},{x:-5,z:1},g.site.soil.step);
 const plan={...planDig(g.site.soil,cells,3,null,'all'),ft:3};
 g.site.begin(plan);g.site.setSpeed(3);run(g,60);assert(g.site.job.done);
 const spot=plan.to;g.dozer.order({x:x+spot.x,z:z+spot.z});run(g,25);await g.site.settled();
 g=await open(disk);assert(g.dozer.pose.lift>.1,'on the pile '+g.dozer.pose.lift);
 g.site.reset();g.dozer.tick(.05);await breathe();run(g,3);
 near(g.dozer.pose.lift,0,.1);
});

test('the excavator stops it, and it says so',async()=>{
 const g=await open(memory());await g.dozer.bring();
 g.dozer.order({x,z});run(g,20);assert(g.dozer.pose.blocked);
 g.dozer.backup();run(g,4);assert(!g.dozer.pose.blocked);
});

test('a damaged save is ignored',async()=>{
 const disk=memory();disk.disk.set(key,{pose:{x:1},body:'junk'});
 const g=await open(disk);assert(!g.dozer.here);await g.dozer.bring();assert(g.dozer.here);
});

test('knows what ground it covers and can be towed out',async()=>{
 const g=await open(memory());await g.dozer.bring();
 const p=g.dozer.pose;assert(g.dozer.overlaps({x:p.x-x,z:p.z-z}));assert(!g.dozer.overlaps({x:p.x-x,z:p.z-z-6}));
 const home={x:p.x,z:p.z};g.dozer.order({x:x-8,z:z+9});run(g,10);g.dozer.tow();
 near(g.dozer.pose.x,home.x);near(g.dozer.pose.z,home.z);
});

test('pushed ground and the bulldozer are saved together, and the blade waits for the crew',async()=>{
 const disk=memory();let g=await open(disk);await g.dozer.bring();
 g.dozer.blade='cut';g.dozer.order({x:x-9,z:z+9});run(g,12);await g.site.settled();
 const kg=g.site.soil.looseKg;assert(kg>100);
 assert(disk.writes.some(b=>b.includes(key)&&b.some(k=>k.startsWith('ground/'))));
 g=await open(disk);assert(Math.abs(g.site.soil.looseKg-kg)<.5);
 await g.dozer.bring();
 const cells=new Map();paint(cells,{x:-5,z:-3},{x:-5,z:-2},g.site.soil.step);
 g.site.begin({...planDig(g.site.soil,cells,3,null,'hands'),ft:3});
 assert(g.dozer.crew);const before=g.site.soil.revision;
 g.dozer.blade='cut';g.dozer.order({x:x-2,z:z+9});for(let i=0;i<60;i++)g.dozer.tick(.05);
 assert.equal(g.site.soil.revision,before);
});

test('the blade moves while parked and is carried high after closing',async()=>{
 const disk=memory();let g=await open(disk);await g.dozer.bring();run(g,1);
 near(g.dozer.pose.blade,.45);g.dozer.blade='push';
 assert.equal(g.dozer.tick(.05),true);run(g,1);near(g.dozer.pose.blade,-.1);assert.equal(g.dozer.tick(.05),false);
 assert.equal(g.site.soil.dugKg,0);
 await g.site.settled();g=await open(disk);near(g.dozer.pose.blade,.45);
});
