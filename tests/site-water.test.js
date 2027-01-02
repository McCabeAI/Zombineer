import test from 'node:test';
import assert from 'node:assert/strict';
import {createSiteWater,SITE_NODES} from '../src/site-water.js';
import {createSoil} from '../src/soil.js';
import {createWorld} from '../src/world-save.js';
import {channel} from '../src/region.js';
import {land,waterLevel} from '../src/land.js';
import {waterPatch} from '../src/water-render.js';
import {memory} from './memory-store.js';

const {max,min,abs,hypot}=Math,N=SITE_NODES,HALF=(N-1)/2;
const Z=300,PLACE={x:channel(Z),z:Z};
const at=(w,x,z)=>Math.round(x/.25)+HALF+(Math.round(z/.25)+HALF)*w.size;
// Dig or raise every soil node to a height over the datum, where `to` gives one.
function shape(w,soil,to){
 const {cut,fill}=soil.layers;
 for(let j=0,m=0;j<81;j++)for(let i=0;i<81;i++,m++){
  const x=(i-40)*.25,z=(j-40)*.25,y=to(x,z);
  if(y===null||hypot(x,z)>10)continue;
  const d=y-w.lie[at(w,x,z)];
  fill[m]=max(0,d);cut[m]=max(0,-d);
 }
 soil.settle();
}
const run=(w,soil,s)=>{for(let t=0;t<s;t+=5)w.tick(soil,5)};
const adds=w=>{const a=w.audit();assert(abs(a.adrift)<max(.001,1e-6*(a.made+a.held)),'adrift '+a.adrift);return a};
// Level of the water over the map's own, in metres.
const over=(w,x,z)=>{const n=at(w,x,z);return w.ground[n]+w.depth[n]-w.lie[n]-w.rest[n]};
// Directions down the river and across it at the middle of the window.
const turn=(channel(Z+3)-channel(Z-3))/6,tz=1/hypot(1,turn),tx=turn*tz;
const down=(x,z)=>x*tx+z*tz,across=(x,z)=>x*tz-z*tx;
const level=waterLevel(PLACE.x,PLACE.z)-land(PLACE.x,PLACE.z);

test('the map water is already there, and costs nothing until dirt moves by it',()=>{
 const w=createSiteWater(PLACE),soil=createSoil(),v=w.version;
 assert(w.asleep&&w.discharge>1&&w.discharge<12,'flow '+w.discharge);
 assert(abs(w.depth[at(w,0,0)]-(level-w.lie[at(w,0,0)]))<1e-5);
 assert.equal(w.tick(soil,60),false);assert.equal(w.version,v);assert.equal(w.audit().made,0);
 // Digging well up the bank is no business of the water's.
 shape(w,soil,(x,z)=>hypot(x-8*tz,z+8*tx)<1?level+.1:null);w.tick(soil,1);
 assert(w.asleep);
});
test('a river nobody has blocked stays where the map draws it, then sleeps',()=>{
 const w=createSiteWater(PLACE),soil=createSoil();
 // A scrape on the bed, too slight to matter, sets the solver going.
 shape(w,soil,(x,z)=>x===0&&z===0?w.lie[at(w,0,0)]-.001:null);
 w.tick(soil,1);assert(!w.asleep);run(w,soil,600);
 let sum=0,wet=0,far=0;
 for(let n=0;n<N*N;n++)if(w.rest[n]>0){const d=abs(w.depth[n]-w.rest[n]);sum+=d;wet++;if(d>.02)far++}
 // A few shallow nodes along the banks sit a couple of centimetres off.
 assert(sum/wet<.01&&far<.01*wet,[sum/wet,far/wet].join());
 for(const s of [-8,-4,0,4,8])assert(abs(over(w,s*tx,s*tz))<.01,'level at '+s+' '+over(w,s*tx,s*tz));
 assert(w.asleep);adds(w);
});
const dam=(w,soil)=>shape(w,soil,(x,z)=>abs(down(x,z))<.8&&abs(across(x,z))<7&&w.lie[at(w,x,z)]<level+.6?level+.6:null);
test('dirt across the river holds it back, it spreads round, and cut open it goes',()=>{
 const w=createSiteWater(PLACE),soil=createSoil(),up=[-4*tx,-4*tz],below=[5*tx,5*tz];
 const spread=()=>{let c=0;for(let n=0;n<N*N;n++)if(w.rest[n]===0&&w.depth[n]>.03)c++;return c};
 dam(w,soil);run(w,soil,40);const early=over(w,...up);
 assert(early>.15,'backs up '+early);
 run(w,soil,260);adds(w);
 assert(over(w,...up)>early&&over(w,...up)>.4,'rises '+over(w,...up));
 assert(spread()>400,'spreads '+spread());
 assert(over(w,...below)<over(w,...up)-.3,'lower below');
 assert(w.depth[at(w,...below)]>.05,'and it has found its way round');
 const held=w.audit().held;
 shape(w,soil,(x,z)=>abs(down(x,z))<.8&&abs(across(x,z))<7?w.lie[at(w,x,z)]:null);run(w,soil,600);
 assert(over(w,...up)<.08,'lets go '+over(w,...up));assert(w.audit().held<held-20);adds(w);
});
test('a ditch cut to the river fills the pit at the end of it',()=>{
 const w=createSiteWater(PLACE),soil=createSoil(),pit=[8*tz,-8*tx];
 const dig=gap=>shape(w,soil,(x,z)=>{const a=across(x,z),b=down(x,z);return hypot(a-8,b)<1.5?level-.8:gap&&abs(b)<.6&&a>2&&a<8?level-.4:null});
 dig(false);run(w,soil,60);assert(w.depth[at(w,...pit)]<.01,'dry until the bank is cut');
 dig(true);run(w,soil,300);
 const top=w.ground[at(w,...pit)]+w.depth[at(w,...pit)];
 assert(abs(top-level)<.05,'filled to '+(top-level));adds(w);
});
test('water in a trench on a hillside runs downhill',()=>{
 // The steepest dry ground of a few spots.
 let place,fall=0,dir;
 for(let x=600;x<2600;x+=100)for(let z=600;z<1400;z+=100){
  const dx=land(x+5,z)-land(x-5,z),dz=land(x,z+5)-land(x,z-5),s=hypot(dx,dz);
  if(s>fall&&s<4){fall=s;place={x,z};dir=[-dx/s,-dz/s]}
 }
 const w=createSiteWater(place),soil=createSoil(),[u,v]=dir;
 shape(w,soil,(x,z)=>abs(x*v-z*u)<.4&&abs(x*u+z*v)<6?w.lie[at(w,x,z)]-.4:null);
 for(let s=-5;s<=-3;s+=.25)w.depth[at(w,s*u,s*v)]=.4;
 const poured=-w.audit().adrift,where=()=>{let m=0,sum=0;for(let n=0;n<N*N;n++)if(w.depth[n]>0){const x=(n%N-HALF)*.25,z=((n/N|0)-HALF)*.25;m+=w.depth[n]*(x*u+z*v);sum+=w.depth[n]}return m/sum};
 assert(fall>.5&&poured>.1,[fall,poured].join());
 const was=where();w.tick(soil,.01);run(w,soil,60);
 assert(where()>was+2,`moved ${where()-was}`);
 assert(abs(w.audit().adrift+poured)<.001);
});
test('only disturbed water is saved, each site keeps its own, and it comes back the same',async()=>{
 const disk=memory(),world=createWorld(disk),w=createSiteWater(PLACE),near=createSiteWater({x:PLACE.x+12,z:Z+9});
 w.tick(createSoil(),5);w.save(world);await world.flush();assert.equal(disk.disk.size,0);
 const soil=createSoil();dam(w,soil);run(w,soil,60);w.save(world);await world.flush();
 assert(disk.disk.size>1);
 assert(w.keys().every(k=>!near.keys().includes(k)));
 near.save(world);await world.flush();assert(disk.disk.size>1,'a neighbour leaves it alone');
 const again=createWorld(disk);await again.load(w.keys());
 const b=createSiteWater(PLACE);b.restore(again);
 let worst=0;for(let n=0;n<N*N;n++)worst=max(worst,abs(b.depth[n]-w.depth[n]));
 assert(worst<.021,'apart by '+worst);
 assert(abs(b.audit().held-w.audit().held)<.5);adds(b);
 b.tick(soil,.01);assert(!b.asleep);
 b.reset();b.save(again);await again.flush();assert.equal(disk.disk.size,0);
});
test('the window is drawn whole, the map river not faded at its edge',()=>{
 const w=createSiteWater(PLACE),flat={attributes:{position:{array:new Float32Array(161*161*3)}}};
 const geo=waterPatch()(w,flat),{show,position:p}=geo.attributes,half=w.span/2;
 assert(geo.drawRange.count>3000);
 let edge=0;
 for(let o=0;o<geo.drawRange.count;o++){const k=geo.index.array[o];assert(Number.isFinite(p.getY(k)));
  if(abs(p.getZ(k))>half-.01&&w.depth[at(w,p.getX(k),p.getZ(k))]>.3){assert(show.getX(k)>.99);edge++}}
 assert(edge>10);
});
test('a big window all under water keeps up with a phone',()=>{
 const w=createSiteWater(PLACE),soil=createSoil();
 for(let n=0;n<N*N;n++){w.ground[n]=0;w.depth[n]=.5}
 w.tick(soil,.01);
 // Every node wet and moving.
 for(let n=0;n<N*N;n++)w.depth[n]=.5+.05*Math.sin(n%N/9);
 for(let k=0;k<60;k++)w.tick(soil,1/60,6);
 const t=performance.now();for(let k=0;k<240;k++)w.tick(soil,1/60,50);
 const ms=(performance.now()-t)/240;
 assert(w.busy>.9);
 // Generous, so that a busy test machine does not fail it.
 assert(ms<6,ms+' ms a frame');
 console.log('site water:',ms.toFixed(2),'ms a frame');
});
test('a small heap by the river wakes only the water round it',()=>{
 const w=createSiteWater(PLACE),soil=createSoil();
 shape(w,soil,(x,z)=>hypot(x-2*tz,z+2*tx)<.6?w.lie[at(w,x,z)]+.05:null);
 w.tick(soil,1);run(w,soil,20);
 const some=w.busy;let wet=0;for(let n=0;n<N*N;n++)if(w.depth[n]>.003)wet++;
 assert(w.asleep||some<.6*wet/(N*N)+.1,'works on '+some+' of '+wet/(N*N));adds(w);
});
