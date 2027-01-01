// node compare.mjs [rapier|bounce]
// Runs the same trials in both engines without drawing. Times here are for this computer, not a phone.
import {loadRapier,loadBounce} from './engines.js';
import {createWorld,createTrials,createDozer,DOZER,PIT,DITCH} from './world.js';
import {bodyCrowd} from './crowd.js';
const ms=()=>performance.now();
for(const load of [loadRapier,loadBounce].filter(l=>!process.argv[2]||l.name.toLowerCase().endsWith(process.argv[2]))){
 const engine=await load();console.log('\n'+engine.name);
 const runs=[];
 for(let n=0;n<2;n++){
  const w=createWorld(engine),t=createTrials(w),s=ms();
  for(let i=0;i<14*60;i++)t.step();
  const took=(ms()-s)/840,r=t.result();runs.push(JSON.stringify(w.bodies.map(b=>[b.x,b.y,b.z])));
  if(!n)console.log(r,'ms per step',took.toFixed(3));
  w.free();
 }
 console.log('repeats exactly',runs[0]===runs[1]);
 {const w=createWorld(engine);let s=ms();for(let n=0;n<40;n++)w.dig(20,20,2,.02);console.log('one dig on one tile',((ms()-s)/40).toFixed(2),'ms');
  s=ms();for(let n=0;n<40;n++)w.dig(16,16,2,.02);console.log('one dig across four tiles',((ms()-s)/40).toFixed(2),'ms');w.free()}
 {// A shallower ditch with the same machine and throttle, so stuck comes from the shape of the hole.
  const w=createWorld(engine);w.dig(0,18,3,.6);const d=createDozer(w,0,26,Math.PI);
  for(let i=0;i<600;i++){d.left=d.right=i>60?2.2:0;d.drive();w.physics.step()}w.read();
  console.log('crosses a shallow dip',d.body.z<14,d.body.z.toFixed(1));w.free()}
 for(const count of [100,400,1000]){
  const w=createWorld(engine),d=createDozer(w,-2,18,0),crowd=bodyCrowd(w,d.body);crowd.resize(count);
  for(let i=0;i<90;i++){crowd.step(d.body);w.physics.step()}
  const s=ms();for(let i=0;i<60;i++){crowd.step(d.body);d.left=2;d.right=1.4;d.drive();w.physics.step();w.read()}
  const fell=w.bodies.filter(b=>b.y<w.height(b.x,b.z)-.5).length;
  console.log(count,'walkers',((ms()-s)/60).toFixed(2),'ms per step, fell through',fell);w.free();
 }
 {const w=createWorld(engine);
  for(let i=0;i<20;i++)w.add('shell',{parts:DOZER,at:[i%2?PIT.x-2.4:DITCH.x+(i%3-1)*4,2+i*.9,-6+(i*3.7)%12],yaw:i,mass:13500});
  for(let i=0;i<480;i++)w.physics.step();w.read();
  console.log('dozer shells dropped on ditch edges that fell through the ground',w.bodies.filter(b=>b.y<-3).length,'of 20');w.free()}
}
