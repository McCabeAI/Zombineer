import test from 'node:test';
import assert from 'node:assert/strict';
import {createSoil} from '../src/soil.js';
import {createWorksite} from '../src/worksite.js';
import {createRidgeDozer} from '../src/ridge-dozer.js';
import {paint} from '../src/earthwork.js';
import {planShape,smooth} from '../src/shape.js';
import {rehearse} from '../src/raise.js';
import {memory} from './memory-store.js';
import {faults} from './solid-check.js';

const P=(x,z)=>({x,z}),ft=.3048;
// Draw with the three tools, just as the editor does.
function draw(soil,strokes){
 const cells=new Map(),slopes=[];
 for(const [tool,h,a,b] of strokes){
  if(tool==='smooth'){const r=smooth(soil,cells,h,a);assert.equal(r.error,undefined);slopes.push(r)}
  else paint(cells,a,b,.25,false,(tool==='raise'?1:-1)*h*ft,q=>soil.height(q.x,q.z));
 }
 return {cells,slopes};
}
const open=async(disk=memory())=>{const w=createWorksite(Promise.resolve(disk)),d=createRidgeDozer(w);await d.ready;return {w,d}};
// `slow` is as if the excavator alone were far slower, so the bulldozer goes first.
function plan(w,{cells,slopes},tools='all',slow=false){
 const p=planShape(w.soil,cells,{tools,slopes,busy:()=>false,truck:(q,m)=>w.haulFor(q,m,null),yard:w.rig.yard});
 assert.equal(p.error,undefined);
 if(slow)p.crew={...p.crew,name:'Slow',minutes:999};
 if(p.checking){const r=rehearse(w.soil,p,w.rig.yard.home,w.rig.yard);while(!r.advance(60));}
 assert(!p.checking&&p.crew.minutes>0);p.ft??=3;return p;
}
const dirt=w=>w.soil.looseKg-w.soil.dugKg+w.heap.kg;
function build(w,p,check=true){
 const was=dirt(w);w.begin(p);w.setSpeed(2);
 for(let n=0;(!w.job.done||w.boarding)&&n<9000;n++){w.tick(.05);if(check&&n%3===0)assert.deepEqual(faults(w.site),[])}
 assert(w.job.done);assert.equal(w.job.note,'');assert(Math.abs(dirt(w)-was)<.05,'dirt changed by '+(dirt(w)-was));
}
const close=(w,cells,e=.2)=>{for(const q of cells.values())assert(Math.abs(w.soil.height(q.x,q.z)-q.top)<e,`${q.x},${q.z} is ${w.soil.height(q.x,q.z)}, drawn ${q.top}`)};

test('smoothing takes from high ground and fills low ground to one even slope',()=>{
 const soil=createSoil(),{cells}=draw(soil,[['raise',2,P(-4,4.8),P(-3,4.8)],['lower',2,P(-1,5),P(1,5)],['smooth',P(-3.5,5),P(4,5)]]);
 let up=0,down=0;
 for(const q of cells.values())if(q.x>=-3.5&&q.x<=4&&Math.abs(q.z-5)<1.6){assert(Math.abs(q.top-2*ft*(4-q.x)/7.5)<.01);up++}
 assert(up>200);
 // The other way: from a hole up to the flat, over a bump.
 const s=createSoil();for(const q of draw(s,[['lower',3,P(-3,5),P(-2,5)]]).cells.values())s.cutTo(q.x,q.z,-q.top,1e9);s.dump(1,5,1500);
 const d=draw(s,[['smooth',P(-2.5,5),P(4,5)]]).cells;up=down=0;
 for(const q of d.values())q.top>s.height(q.x,q.z)?up++:down++;
 assert(up>10&&down>40,up+' up, '+down+' down');
});

test('smoothing says so when there is nothing to do or no way through',()=>{
 const s=createSoil(),c=new Map();
 assert.match(smooth(s,c,P(-2,5),P(2,5)).error,/even/);assert.match(smooth(s,c,P(0,5),P(.2,5)).error,/farther/);
 assert.match(smooth(s,c,P(0,5),P(0,-5)).error,/excavator/);assert.match(smooth(s,c,P(0,5),P(12,5)).error,/rings/);assert.equal(c.size,0);
});

test('raise never lowers ground and lower never raises it',()=>{
 const s=createSoil(),c=new Map(),h=q=>s.height(q.x,q.z),line=[P(-2,5),P(2,5)];
 paint(c,...line,.25,false,3*ft,h);assert(!paint(c,...line,.25,false,1*ft,h));assert(paint(c,...line,.25,false,-1*ft,h));assert(!paint(c,...line,.25,false,-.5*ft,h));
});

test('raise, then smooth from the top down: one person builds it with the bulldozer',async()=>{
 const {w}=await open(),d=draw(w.soil,[['raise',3,P(-2.8,4.4),P(-2.8,6)],['smooth',P(-2.3,5.2),P(1.9,5.2)]]),p=plan(w,d);
 assert.equal(p.crew.name,'Bulldozer');assert.equal(p.crew.workers,1);assert.equal(p.crew.touch,false);build(w,p);close(w,d.cells,.35);
 let off=0,n=0;for(let x=-2;x<=1.75;x+=.25)for(let z=4;z<=6.5;z+=.25){off+=Math.abs(w.soil.height(x,z)-3*ft*(1.9-x)/4.2);n++}
 assert(off/n<.06,'out by '+off/n);
 // Nobody dug a pit within ten feet of the foot of it.
 for(let x=2;x<5.2;x+=.5)assert(w.soil.height(x,5.2)>-.1);
});

test('dirt from a trench goes into what is raised beside it, in one job',async()=>{
 const {w}=await open(),d=draw(w.soil,[['lower',3,P(4.2,-3),P(6,0)],['lower',3,P(6,0),P(4.4,3.4)],['raise',3,P(2.2,5.6),P(-2,5.9)]]),p=plan(w,d);
 assert(p.cuts.length>100&&!p.source.pits.length&&p.spoil);build(w,p);close(w,d.cells);
});

test('a mix of heights, a slope and a second ridge comes out as drawn',async()=>{
 const {w}=await open(),d=draw(w.soil,[['raise',3,P(-5,3),P(-3.5,4.8)],['lower',2,P(0,5.5),P(2.5,5)],['smooth',P(-3.2,4.8),P(2.5,5)],['raise',2,P(5,-2),P(5.6,1)]]);
 build(w,plan(w,d));close(w,d.cells);
});

test('levelling rough ground moves the high spots into the low ones',async()=>{
 const {w}=await open();for(const q of draw(w.soil,[['lower',1,P(-2,5),P(-1,5)]]).cells.values())w.soil.cutTo(q.x,q.z,-q.top,1e9);
 w.soil.dump(1.5,5,1800);const d=draw(w.soil,[['smooth',P(-3.5,5),P(3.5,5)]]),p=plan(w,d,'shovels');
 assert(p.cuts.length&&p.points.length&&p.crew.name==='Shovels');build(w,p);close(w,d.cells,.12);
});

test('low raises stay loose, tall ones are packed and take longer',()=>{
 const s=createSoil(),ask=h=>planShape(s,draw(s,[['raise',h,P(-5.5,-2),P(-5.5,2)]]).cells);
 const low=ask(1),tall=ask(3);assert(!low.steep&&tall.steep);assert(tall.crew.minutes>low.crew.minutes);assert.equal(tall.crew.workers,1);
});

test('a pile already in line is pushed up with the bulldozer',async()=>{
 const {w}=await open();for(let n=0;n<20;n++)w.soil.dump(4.5,5.3,1000);
 const d=draw(w.soil,[['raise',3,P(-3,4.5),P(-3,6.1)],["smooth",P(-2.6,5.3),P(.7,5.3)]]),p=plan(w,d);
 assert.equal(p.crew.name,'Bulldozer');assert(p.ramp&&!p.steep);build(w,p);
});

test('a shaped job carries on after the game closes, with the bulldozer and then with the excavator',async()=>{
 const disk=memory();let {w}=await open(disk);const d=draw(w.soil,[['raise',3,P(-4.4,-2),P(-4.4,2)],['raise',3,P(-5.4,-2),P(-5.4,2)],['raise',3,P(-6.4,-2),P(-6.4,2)]]);
 w.begin(plan(w,d,'all',true));w.setSpeed(2);const was=dirt(w);
 for(const when of [()=>w.job.passes>2,()=>w.job.touching&&!w.boarding&&w.job.machine.phase!=='stow'&&w.job.passes>2]){
  for(let n=0;!when()&&n<9000;n++)w.tick(.05);assert(when()&&!w.job.done);
  await w.settled();const late=!!w.job.touching;({w}=await open(disk));assert(w.job&&!w.job.done);assert.equal(!!w.job.touching,late);
 }
 for(let n=0;!w.job.done&&n<9000;n++)w.tick(.05);
 assert(w.job.done);assert.equal(w.job.note,'');assert(Math.abs(dirt(w)-was)<5);close(w,d.cells,.3);
});
