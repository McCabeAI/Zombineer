import {openStorage} from '../src/world-save.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorksite} from '../src/worksite.js';
import {createRidgeDozer} from '../src/ridge-dozer.js';
import {planRaise,rehearse} from '../src/raise.js';
import {paint,planDig} from '../src/earthwork.js';
import {digSite,x,z} from '../src/dig-site.js';
import {createSoil} from '../src/soil.js';
import {clash,depth,freeSpot,heapAt,overlaps,person,vehicle,walkPath} from '../src/solids.js';
import {memory} from './memory-store.js';
import {drawn,faults} from './solid-check.js';

const clear=(site,when)=>assert.deepEqual(faults(site),[],when);
const open=async(disk=memory())=>{const w=createWorksite(Promise.resolve(disk)),d=createRidgeDozer(w);await d.ready;return {w,d}};
const strip=(a,b)=>{const c=new Map();paint(c,a,b,.25);return c};
const wall=()=>strip({x:-5.5,z:-2},{x:-5.5,z:2}),no=()=>false;
const patch=()=>{const c=new Map();for(let u=-7.25;u<=7.25;u+=.25)for(let v=0;v<=7.25;v+=.25){const r=Math.hypot(u,v);if(r>=3.3&&r<=7.2&&Math.abs(Math.atan2(u,v))<=.5)c.set(u+','+v,{x:u,z:v})}return c};
const truck=w=>(p,m)=>w.haulFor(p,m,null);
function fill(w){
 const c=patch();for(const p of c.values())w.soil.cutTo(p.x,p.z,.6,1e9);w.soil.dump(8,8,3000);
 const p=planRaise(w.soil,c,0),r=rehearse(w.soil,p,w.rig.yard.home,w.rig.yard);while(!r.advance(60));
 assert.equal(p.crew.name,'Bulldozer');return p;
}
const area=()=>{const c=new Map();for(const v of [4.2,5.2,6.3])paint(c,{x:-2,z:v},{x:2,z:v},.25);return c};
function tried(w,p){const r=rehearse(w.soil,p,w.rig.yard.home,w.rig.yard);while(!r.advance(60));assert.equal(p.crew.name,'Bulldozer');return p}
// Work a whole job and look at every moment of it.
function work({w,d},plan,each=()=>{}){
 assert.equal(plan.error,undefined);plan.ft=3;w.begin(plan);w.setSpeed(1);let n=0;
 for(;(!w.job.done||w.truck||w.boarding)&&n<40000;n++){w.tick(.05);d.tick(.05);each(n);clear(w.site,plan.crew.name+' at step '+n)}
 assert(n<40000,'the crew waited for ever');assert.equal(w.job.note,'');
}

test('overlap is measured the same way round for boxes and circles',()=>{
 const a={x:0,z:0,yaw:.4,w:1,d:3,lo:0,hi:2},b={x:1.5,z:0,yaw:-.7,w:1,d:1,lo:0,hi:2},c={x:2,z:1,r:1,lo:0,hi:2};
 assert(Math.abs(depth(a,b)-depth(b,a))<1e-9&&depth(a,b)>0);assert(Math.abs(depth(a,c)-depth(c,a))<1e-9);
 assert(depth(a,{...b,x:9})<0);assert.equal(depth(a,{...b,lo:2,hi:3}),0);
});

test('nothing is ever drawn on top of anything else before a save has loaded, or without one',async()=>{
 clear(digSite(createSoil()),'the moment it is made');
 const w=createWorksite(Promise.resolve(null));clear(w.site,'before loading');await w.ready;clear(w.site,'saving is unavailable');
 const bad=createWorksite(Promise.reject(Error('blocked')));await bad.ready;clear(bad.site,'the browser refuses storage');
});

// The check has to be able to fail.
test('the check sees the truck standing in the excavator',()=>{
 const site=digSite(createSoil());Object.assign(site.parts.find(p=>p.type==='dumpTruck'),{x,z});
 assert(faults(site).some(s=>/truck/.test(s)&&/excavator/.test(s)));
});

const jobs={
 'digging with the excavator':w=>planDig(w.soil,wall(),3,null,'all'),
 'digging with shovels':w=>planDig(w.soil,wall(),1,null,'shovels'),
 'digging by hand':w=>planDig(w.soil,strip({x:3,z:3},{x:4,z:3}),1,null,'hands'),
 'raising with the excavator':w=>planRaise(w.soil,wall(),3),
 'raising with shovels':w=>planRaise(w.soil,wall(),1,null,'shovels'),
 'a steep wall':w=>planRaise(w.soil,wall(),5,null,'all',no,true),
 'a steep wall by hand':w=>planRaise(w.soil,wall(),1,null,'shovels',no,true),
 'the truck bringing dirt':w=>planRaise(w.soil,wall(),3,{x:-12,z:3},'all',no,true,truck(w)),
 'the truck taking dirt away':w=>planDig(w.soil,wall(),3,{x:-12,z:4},'all',truck(w)),
 'filling a hole with the bulldozer':fill,
 'building up a wide area with the bulldozer':w=>tried(w,planRaise(w.soil,area(),2,null,'all',no,true)),
 // On level ground: beside the creek the excavator is the better choice.
 'building a wall with the bulldozer':w=>w.soil.layers.cut.fill(0)&&tried(w,planRaise(w.soil,wall(),3,null,'all',no,true))};
for(const [name,plan] of Object.entries(jobs))test('nothing overlaps while '+name,async()=>{const g=await open();work(g,plan(g.w))});

test('nothing overlaps while the player drives the bulldozer through the work',async()=>{
 const g=await open();await g.d.bring();let n=0,tows=0;
 const spots=[[-3,8],[-7,2],[5,5],[-9,-4],[0,7],[8,0],[6.5,10.6],[10,9]];
 const p=planRaise(g.w.soil,wall(),2,null,'all',no,true);
 work(g,p,i=>{if(i%90===0){const s=spots[Math.min(n++,spots.length-1)];g.d.order({x:x+s[0],z:z+s[1]})}
  // Left stuck in a pit under the arm, it holds the crew up until the player
  // does what the message asks and moves it.
  if(g.w.held>7&&g.d.pose.stuck&&i>700){g.d.tow();tows++}
 });
 assert(tows<3,'towed '+tows+' times');
});

test('a save with the bulldozer inside the excavator is pulled apart when it loads',async()=>{
 const disk=memory();let g=await open(disk);await g.d.bring();await g.w.settled();
 const key='thing/iron-ridge-dozer',r=disk.disk.get(key);
 disk.disk.set(key,{pose:{...r.pose,x:x+.5,z:z+.5},body:{...r.body,x:.5,z:.5}});
 g=await open(disk);clear(g.w.site,'after loading');assert(Math.hypot(g.d.spot.x,g.d.spot.z)<9);
 await g.d.bring();for(let i=0;i<40;i++)g.d.tick(.05);clear(g.w.site,'once it is running');
});

test('a blocked truck stops and carries on once the way is clear',async()=>{
 const {w,d}=await open();await d.bring();
 const p=planDig(w.soil,wall(),3,{x:-12,z:4},'all',truck(w));assert(p.haul);p.ft=3;w.begin(p);w.setSpeed(1);
 const {stop}=p.haul;d.machine.pose.x=x+stop.x;d.machine.pose.z=z+stop.z;
 for(let i=0;i<900;i++){w.tick(.05);clear(w.site)}
 assert(w.held>20);assert.equal(w.truck.phase,'there');
 d.machine.pose.x=x+10;d.machine.pose.z=z+11;
 for(let i=0;i<9000&&!w.job.done;i++)w.tick(.05);assert(w.job.done);
});

test('the heap grows away from the truck, and people walk round what is solid',()=>{
 for(const kg of [3000,45000,120000]){const h=heapAt(kg);assert(h.z-h.r>13.4)}
 const block=vehicle('bulldozer',{x:0,z:5,yaw:1.57,lift:0}),path=walkPath({x:0,z:0},{x:0,z:10},block);
 assert(path.length>1);let a={x:0,z:0};
 for(const b of path){for(let t=0;t<=1;t+=.02)assert(!clash(person({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t},'p'),block));a=b}
 const q=freeSpot(p=>person(p,'p'),{x:0,z:5},block);assert(q&&!clash(person(q,'p'),block));
 assert.equal(overlaps([...block,...person({x:0,z:5},'p')]).length>0,true);
});

test('a browser that will not even let storage be named still opens the game',async()=>{
 const was=Object.getOwnPropertyDescriptor(globalThis,'indexedDB');
 Object.defineProperty(globalThis,'indexedDB',{configurable:true,get(){throw Error('blocked')}});
 try{assert.equal(await openStorage(),null)}
 finally{if(was)Object.defineProperty(globalThis,'indexedDB',was);else delete globalThis.indexedDB}
});

test('the people who pack walk on, pack each load and walk off',async()=>{
 const g=await open(),p=planRaise(g.w.soil,wall(),1,null,'shovels',no,true);let far=0,last=null,inside=0,start=null;
 work(g,p,()=>{
  const now=g.w.space.gang;if(!now)return;start??=now;
  if(last)now.forEach((q,i)=>{far=Math.max(far,Math.hypot(q.x-last[i].x,q.z-last[i].z))});last=now;
  if(now.some(q=>p.points.some(s=>Math.hypot(s.x-q.x,s.z-q.z)<1.25)))inside++;
 });
 assert(far<.6,'nobody jumps: '+far);assert(inside>60,'they go in to pack: '+inside);
 for(let i=0;i<900;i++){g.w.tick(.05);clear(g.w.site)}
 assert.equal(g.w.space.gang.length,2,'nobody vanishes');
 for(const q of [...start,...g.w.space.gang])assert(Math.hypot(q.x,q.z)>11,'they come from and go back to the side');
});
