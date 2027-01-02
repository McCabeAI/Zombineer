import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPhysics} from '../src/physics.js';
import {createCrawler} from '../src/crawler.js';
import {createBlade} from '../src/blade.js';
import {createSoil} from '../src/soil.js';

await loadPhysics();
const near=(a,b,e=.01)=>assert(Math.abs(a-b)<e,a+' vs '+b);
// West of the excavator, driving toward the viewer.
function make(soil,mode,from={x:-6,z:-7,yaw:0}){
 const blade=createBlade(soil);blade.mode=mode;
 const c=createCrawler({start:from,height:soil.height,loose:soil.looseHeight,size:soil.size,cell:soil.step,blade});
 return {c,blade,drive(p,s=14,fps=60){
  blade.aim(soil.height(c.pose.x,c.pose.z));c.order(p);let top=0,slow=9;
  for(let i=0;i<s*fps;i++){c.advance(1/fps);top=Math.max(top,blade.load);if(blade.load>500&&c.goal)slow=Math.min(slow,c.pose.speed)}
  return {top,slow};
 }};
}
const weigh=s=>{let f=0,d=0;for(let n=0;n<s.layers.fill.length;n++){f+=s.layers.fill[n];d+=s.layers.cut[n]}return {loose:f*81.25,dug:d*103.125}};
function heap(kg,x=-6,z=0){const s=createSoil();for(let k=0;k<kg;k+=500)s.dump(x,z,500);return s}

test('with the blade up the dirt is left alone',()=>{
 const s=heap(3000),before=s.revision,m=make(s,'up');m.drive({x:-6,z:7});
 assert.equal(s.revision,before);m.c.free();
});

test('the blade carries a pile away and keeps every pound',()=>{
 const s=heap(3000),was=s.looseHeight(-6,0),m=make(s,'push');const {top}=m.drive({x:-6,z:3});
 assert(was>.8&&s.looseHeight(-6,0)<.1,'left '+s.looseHeight(-6,0));
 assert(top>1000);assert(s.looseHeight(-6,6)>.3,'heap ahead '+s.looseHeight(-6,6));
 near(s.looseKg,3000);near(weigh(s).loose,3000);near(s.dugKg,0,40);m.c.free();
});

test('cutting digs about six inches of firm earth and accounts for it',()=>{
 const s=createSoil(),m=make(s,'cut');m.drive({x:-6,z:2});
 const d=s.depth(-6,-1);assert(d>.1&&d<.25,'cut '+d);
 const w=weigh(s);near(w.loose,w.dug);near(w.dug,s.dugKg);assert(w.dug>500);m.c.free();
});

test('pushed dirt drops into a ditch and fills it',()=>{
 const s=heap(5000,-6,-1);
 for(let x=-7.5;x<=-4.5;x+=.25)for(let z=2.5;z<=3.25;z+=.25)s.cutTo(x,z,.9,1e9);
 const was=s.depth(-6,3),m=make(s,'push');m.drive({x:-6,z:2.5});
 assert(was>.8&&s.depth(-6,3)<.35,'still '+s.depth(-6,3));m.c.free();
});

test('a load slows the machine and a big enough heap stops it',()=>{
 const a=heap(3000),m=make(a,'push');const light=m.drive({x:-6,z:3});
 assert(light.slow<2.4);assert(!m.c.pose.stuck);
 const b=heap(60000,-6,1),n=make(b,'push');n.drive({x:-6,z:8},20);
 assert(n.c.pose.stuck&&n.c.pose.heavy,'speed '+n.c.pose.speed+' z '+n.c.pose.z);near(weigh(b).loose,b.looseKg,.1);
 n.c.backup();for(let i=0;i<300;i++)n.c.advance(1/60);assert(!n.c.pose.stuck);m.c.free();n.c.free();
});

test('pushing gives the same ground at 30 and 120 frames',()=>{
 const at=fps=>{const s=heap(3000),m=make(s,'push');m.drive({x:-6,z:3},12,fps);m.c.free();return s.layers.fill};
 const a=at(30),b=at(120);for(let n=0;n<a.length;n++)near(a[n],b[n],1e-9);
});

test('dirt at the edge of the worksite stays on the map',()=>{
 const s=heap(3000,-6,4),m=make(s,'push',{x:-6,z:-3,yaw:0});m.drive({x:-6,z:14});
 near(weigh(s).loose,s.looseKg);near(s.looseKg-s.dugKg,3000);m.c.free();
});

test('the blade comes down to work, lifts to reverse and carries high',()=>{
 const s=createSoil(),m=make(s,'up');m.c.advance(1/60);near(m.blade.raise,.45);
 m.blade.mode='push';m.drive({x:-6,z:2},1);near(m.blade.raise,-.1,.06);
 m.blade.mode='cut';m.blade.aim(0);let low=9;m.c.order({x:-6,z:4});
 for(let i=0;i<60;i++){m.c.advance(1/60);low=Math.min(low,m.blade.raise)}assert(low<-.18,'cut '+low);
 m.c.backup();for(let i=0;i<50;i++)m.c.advance(1/60);near(m.blade.raise,.45);m.c.free();
});
