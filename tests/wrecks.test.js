import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPhysics} from '../src/physics.js';
import {createCrawler} from '../src/crawler.js';
import {createSoil} from '../src/soil.js';
import {createBlade} from '../src/blade.js';
import {createWrecks} from '../src/wrecks.js';
import {wreckShapes} from '../src/wreck-shapes.js';
import {createWorksite} from '../src/worksite.js';
import {createRidgeDozer} from '../src/ridge-dozer.js';
import {x,z} from '../src/dig-site.js';
import {memory} from './memory-store.js';
import R from '@dimforge/rapier3d-simd-compat';
import {createTrouble,trouble} from '../src/trouble.js';

await loadPhysics();
const across=Math.PI/2,near=(a,b,e,why='')=>assert(Math.abs(a-b)<=e,why+' '+a+' vs '+b);
const ditch=s=>{for(let x=-7;x<=-3.25;x+=.25)for(let z=-3;z<=4.5;z+=.25)s.cutTo(x,z,2.1,1e9)};
const pile=s=>{for(let i=0;i<12;i++)s.dump(-5,2,1000)};
// Drive straight at a wreck from behind and keep pushing. Every run here also
// checks that nothing overlaps and that no dirt is lost.
function push({type='roofCar',yaw=0,to=-4,seconds,prep,fps=60,at=7.6,from:start=14,wait=1,more=[]}){
 const soil=createSoil();prep?.(soil);
 const wrecks=createWrecks(()=>soil),w=wrecks.add({type,x:-5,z:at,y:.02,yaw});for(const m of more)wrecks.add(m);
 const kg=soil.looseKg-soil.dugKg,blade=createBlade(soil);
 const c=createCrawler({start:{x:-5,z:start,yaw:Math.PI},height:soil.height,loose:soil.looseHeight,size:soil.size,cell:soil.step,riders:wrecks,blade});
 const run=s=>{for(let i=0;i<s*fps;i++){c.advance(1/fps);if(i%6===0)assert(wrecks.closest>-.02,type+' overlaps by '+-wrecks.closest)}};
 run(wait);const from=w.t.z;c.order({x:-5,z:to});run(seconds);
 near(soil.looseKg-soil.dugKg,kg,.01,'dirt');
 near(soil.layers.fill.reduce((a,b)=>a+b)*soil.step**2*1300,soil.looseKg,.1,'loose dirt');
 return {soil,wrecks,w,c,run,moved:from-w.t.z};
}

test('a box truck is much harder to shove than a car',()=>{
 const car=push({seconds:5}),truck=push({type:'sideTruck',seconds:5}),broadside=push({type:'sideTruck',yaw:across,seconds:5});
 assert(car.moved>6,'car '+car.moved);assert(truck.moved>.5&&truck.moved<car.moved/3,'truck '+truck.moved);
 assert(broadside.moved<car.moved*.7,'broadside '+broadside.moved);
 assert(car.wrecks.load.tonnes===1.55&&truck.wrecks.load.tonnes===5.9);
});

test('a pile slows a car down and stops a truck',()=>{
 const flat=push({seconds:4}),up=push({seconds:4,prep:pile});
 assert(up.moved<flat.moved*.75,up.moved+' vs '+flat.moved);
 const truck=push({type:'sideTruck',yaw:across,seconds:9,prep:pile});
 assert(truck.c.pose.stuck&&truck.moved<4,'truck '+truck.moved);
});

test('pushed over the edge of a ditch, each one tips, falls and comes to rest',()=>{
 for(const [type,yaw,to,seconds] of [['roofCar',0,4,16],['roofCar',across,4,16],['smashedCar',0,4,16],['sideTruck',0,4,24]]){
  const g=push({type,yaw,to,seconds,prep:ditch}),down=g.w.shape.centre.y-g.w.body.worldCom().y;
  assert(down>1,type+' fell '+down);assert(!g.wrecks.moving,type+' is at rest');
  const t={...g.w.t};g.run(3);near(Math.hypot(g.w.t.x-t.x,g.w.t.y-t.y,g.w.t.z-t.z),0,.05,type);
 }
});

test('a truck longer than the ditch bridges it',()=>{
 const g=push({type:'sideTruck',yaw:across,to:3,seconds:14,prep:ditch});assert(g.w.t.y>-.1,'at '+g.w.t.y);
});

test('a wreck shoved into another moves both and they never overlap',()=>{
 const g=push({seconds:7,at:8,more:[{type:'smashedCar',x:-5.2,z:2.5,y:.02,yaw:.4}]}),other=g.wrecks.list[1];
 assert(other.t.z<1,'the second car is at '+other.t.z);
});

test('the result hardly depends on how fast the phone draws',()=>{
 const runs=[30,60,120].map(fps=>push({seconds:12,to:4,prep:ditch,fps}).w.t);
 for(const t of runs)near(Math.hypot(t.x-runs[1].x,t.y-runs[1].y,t.z-runs[1].z),0,.15);
});

test('crushed between the blade and the wall of a pit, nothing is flung out',()=>{
 // Wedged and then left alone, resting against the bulldozer, is the hard case.
 const pit=s=>{for(let x=-6.75;x<=-2.75;x+=.25)for(let z=1;z<=5.25;z+=.25)s.cutTo(x,z,2.1,1e9)};
 for(const yaw of [.15,-.55]){
  const g=push({type:'smashedCar',yaw,at:6.8,from:12.9,wait:.5,to:6.2,seconds:5,prep:pit});
  for(const act of [()=>g.c.order({x:-5,z:3.5}),()=>{},()=>g.c.backup()]){
   act();
   for(let i=0;i<40;i++){
    g.run(.1);const v=g.w.body.linvel();
    assert(Math.hypot(v.x,v.y,v.z)<6,'car at '+Math.hypot(v.x,v.y,v.z));assert(Math.abs(g.c.pose.speed)<3.4,'bulldozer at '+g.c.pose.speed);
   }
  }
 }
});

test('weights differ and every outline is solid',()=>{
 assert(wreckShapes.sideTruck.mass>3*wreckShapes.roofCar.mass);
 for(const s of Object.values(wreckShapes))for(const h of s.hulls)for(const p of h.points)for(const f of h.faces)
  assert(f[0]*p[0]+f[1]*p[1]+f[2]*p[2]<=f[3]+1e-6);
});

const key='thing/iron-ridge-wrecks';
const open=async disk=>{const site=createWorksite(Promise.resolve(disk)),dozer=createRidgeDozer(site);await dozer.ready;return {site,dozer,ridge:dozer.wrecks}};
const run=({site,dozer},s)=>{for(let t=0;t<s;t+=.05){site.tick(.05);dozer.tick(.05)}};
const breathe=()=>new Promise(r=>setTimeout(r,20));
const poses=g=>g.ridge.wrecks.list.map(w=>({...w.t,q:w.q}));
// Push the nearest car west off its spot, as the player would.
async function shoved(disk){
 const g=await open(disk);await g.dozer.bring();g.ridge.tryOut();run(g,3);
 const was=poses(g);g.dozer.order({x:x-7,z:z+10.6});run(g,8);
 assert(Math.hypot(poses(g)[0].x-was[0].x,poses(g)[0].z-was[0].z)>1.5,'it moved');return g;
}

test('nothing is stored until wrecks are brought in, and clearing leaves nothing',async()=>{
 const disk=memory(),g=await open(disk);assert(!g.ridge.here&&!g.site.wrecks);
 g.ridge.tryOut();assert.equal(g.site.wrecks.list.length,3);await g.site.settled();assert(disk.disk.has(key));
 g.ridge.remove();await g.site.settled();assert(!disk.disk.has(key)&&!g.site.wrecks);
});

test('wrecks stay exactly where they were left, without physics running',async()=>{
 const disk=memory();let g=await shoved(disk);g.dozer.stop();run(g,6);assert(!g.ridge.moving);await g.site.settled();
 const was=poses(g),fill=g.site.soil.looseKg;
 g=await open(disk);assert.deepEqual(poses(g),was);near(g.site.soil.looseKg,fill,.5);
 assert(!g.dozer.tick(.1));await g.dozer.bring();run(g,2);
 for(const [i,p] of poses(g).entries())near(Math.hypot(p.x-was[i].x,p.y-was[i].y,p.z-was[i].z),0,.02);
});

test('closing in the middle of a push leaves no overlap',async()=>{
 const disk=memory();let g=await shoved(disk);await g.site.settled();
 g=await open(disk);await g.dozer.bring();run(g,.1);assert(g.ridge.wrecks.closest>-.02,'by '+g.ridge.wrecks.closest);
});

test('digging beneath a wreck drops it, with nobody on the bulldozer',async()=>{
 const g=await open(memory());const w=g.ridge.wrecks.add({type:'smashedCar',x:0,z:5.5,y:.02,yaw:across});run(g,1);await breathe();run(g,5);assert(!g.ridge.moving);
 for(let i=-3;i<=3;i+=.25)for(let j=4;j<=7;j+=.25)g.site.soil.cutTo(i,j,1.2,1e9);
 run(g,.2);await breathe();run(g,8);assert(w.t.y<-.6,'at '+w.t.y);assert(!g.ridge.moving);
 g.site.reset();run(g,.1);await breathe();run(g,6);near(w.t.y,0,.1);
});

test('the crew and the bulldozer stay clear of wrecks',async()=>{
 const g=await open(memory());g.ridge.tryOut();
 const w=g.ridge.wrecks.list[1];assert(g.ridge.overlaps(w.t));assert(!g.ridge.overlaps({x:w.t.x,z:w.t.z-6}));
 assert(!g.site.space.stands({x:w.t.x,z:w.t.z}));
 await g.dozer.bring();g.dozer.tow();run(g,1);assert(g.ridge.wrecks.closest>-.02);
});

test('a damaged save is ignored and refused storage still plays',async()=>{
 for(const junk of [{list:'no'},{list:[{type:'roofCar',x:1}]},{list:[{type:'nothing'}]}]){
  const disk=memory();disk.disk.set(key,junk);const g=await open(disk);assert(!g.ridge.here);
 }
 const g=await shoved(Promise.reject(Error('refused')));assert(!g.site.saving);
});

test('one damaged wreck in a save does not cost the others, and wild numbers are refused',async()=>{
 const q={x:0,y:0,z:0,w:1},fine={type:'roofCar',variant:0,x:-5,y:.02,z:6,q,rest:true};
 for(const bad of [{...fine,x:NaN},{...fine,y:-4000},{...fine,x:1e9},{...fine,q:{x:0,y:0,z:0,w:0}},null]){
  const disk=memory();disk.disk.set(key,{list:[fine,bad]});const g=await open(disk);assert.equal(g.ridge.wrecks.list.length,1);
 }
 const disk=memory(),pose={x:1,z:1,yaw:0,pitch:0,roll:0,lift:0};
 disk.disk.set('thing/iron-ridge-dozer',{pose,body:{x:0,y:-900,z:0,q}});
 const g=await open(disk);assert(!g.dozer.here);await g.dozer.bring();run(g,1);assert(Math.abs(g.dozer.pose.lift)<.2);
});

// The engine is made to fail in the middle of a push, in each way it could.
test('when the physics fails, everything goes back a moment and the push goes on',async t=>{
 const step=R.World.prototype.step,say=console.warn;console.warn=()=>{};
 t.after(()=>{R.World.prototype.step=step;console.warn=say});
 const ways=[()=>{throw Error('unreachable')},w=>w.forEachRigidBody(b=>{if(b.isDynamic())b.setTranslation({x:NaN,y:0,z:0},true)}),w=>w.forEachRigidBody(b=>{if(b.isDynamic())b.setTranslation({x:0,y:0,z:900},true)})];
 for(const bad of ways){
  const disk=memory(),g=await shoved(disk);g.dozer.order({x:x-9,z:z+10.6});run(g,.5);const was=poses(g),at={...g.dozer.pose},kg=g.site.soil.looseKg-g.site.soil.dugKg,notes=trouble.list.length+(trouble.list.at(-1)?.times??0);
  R.World.prototype.step=function(){bad(this)};g.dozer.tick(1/60);R.World.prototype.step=step;
  assert(trouble.list.length+trouble.list.at(-1).times>notes,'noted');assert(/physics failed/.test(trouble.news||trouble.list.at(-1).what));
  for(const [i,p] of poses(g).entries())near(Math.hypot(p.x-was[i].x,p.y-was[i].y,p.z-was[i].z),0,.05);
  near(Math.hypot(g.dozer.pose.x-at.x,g.dozer.pose.z-at.z),0,.05);
  g.dozer.backup();run(g,3);assert(Math.hypot(g.dozer.pose.x-at.x,g.dozer.pose.z-at.z)>1.5,'it drives again');
  assert(g.ridge.wrecks.closest>-.02);near(g.site.soil.looseKg-g.site.soil.dugKg,kg,.01);
  await g.site.settled();const again=await open(disk);assert(again.dozer.here&&again.ridge.here);
 }
 // An engine that never recovers still can't stop the game.
 const g=await shoved(memory());R.World.prototype.step=()=>{throw Error('unreachable')};
 for(let i=0;i<30;i++){g.dozer.order({x:x+3,z});g.dozer.tick(1/60)}
 R.World.prototype.step=step;g.dozer.tow();run(g,1);g.dozer.order({x,z:z+10.6});run(g,3);assert(g.dozer.pose.x-x<5);
});

test('faults are counted, kept between visits and told once',()=>{
 const kept=new Map(),was=globalThis.localStorage,say=console.warn;console.warn=()=>{};
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>kept.get(k)??null,setItem:(k,v)=>kept.set(k,v),removeItem:k=>kept.delete(k)}});
 try{
  let now=1e12;const a=createTrouble(()=>now);a.began();assert(!a.news);
  for(let i=0;i<9;i++)a.note('It broke',Error('why'),'here');
  assert.equal(a.list.length,1);assert.equal(a.list[0].times,9);assert.equal(a.news,'It broke: why');a.told();assert(!a.news);
  // Stopped dead, without being closed.
  a.alive(()=>'dozer at 1 2');const b=createTrouble(()=>now);b.began();assert(b.news.startsWith('The game stopped'));assert.equal(b.list.at(-1).where,'dozer at 1 2');
  // Closed the usual way.
  b.alive(()=>'x');b.closed();const c=createTrouble(()=>now);c.began();assert(!c.news);assert.equal(c.list.length,2);
 }finally{Object.defineProperty(globalThis,'localStorage',{configurable:true,value:was});console.warn=say}
});

// A long stretch of careless driving round dug holes: shoving the truck and the
// cars any way at all, backing up now and then, as a player would.
test('long random pushes round holes never fail, overlap, lose dirt or lock the bulldozer up',async()=>{
 const before=trouble.list.reduce((t,n)=>t+n.times,0);let tows=0,tries=0;
 for(let seed=1;seed<=3;seed++){
  let s=seed*7919;const R=()=>(s=s*16807%2147483647)/2147483647;R();
  const g=await open(memory()),{soil}=g.site;await g.dozer.bring();g.ridge.tryOut();run(g,1);
  const wide=2+R()*3,long=3+R()*5,deep=[.6,1.2,2.1][seed%3];
  for(let i=7-wide;i<=7;i+=.25)for(let j=1-long/2;j<=1+long/2;j+=.25)soil.cutTo(i,j,deep,1e9);
  const kg=soil.looseKg-soil.dugKg;
  for(let n=0;n<20;n++){
   const p=g.dozer.spot,t=g.ridge.wrecks.list[R()<.7?2:R()*2|0].t,k=1.3+R(),o=R()<.5?0:5;
   g.dozer.order({x:x+p.x+(t.x-p.x)*k+(R()-.5)*o,z:z+p.z+(t.z-p.z)*k+(R()-.5)*o});
   for(let i=0;i<9&&g.dozer.goal;i++){run(g,1);assert(g.ridge.wrecks.closest>-.03,'overlap '+g.ridge.wrecks.closest)}
   assert(soil.layers.fill.every(Number.isFinite));
   if(!g.dozer.pose.stuck)continue;
   // Whatever stopped it, Back up moves it, unless it has dropped into a hole.
   const a={...g.dozer.pose};tries++;g.dozer.backup();run(g,4);const b=g.dozer.pose;
   if(Math.hypot(b.x-a.x,b.z-a.z)<.5){assert(a.tipped||a.lift<-.35||a.tilt>.4,'locked up: '+g.dozer.brief());tows++;g.dozer.tow();run(g,.5)}
  }
  near(soil.looseKg-soil.dugKg,kg,.01,'dirt');
 }
 assert.equal(trouble.list.reduce((t,n)=>t+n.times,0),before,JSON.stringify(trouble.list.at(-1)));
 assert(tries>6,'it got stuck '+tries+' times');
});
