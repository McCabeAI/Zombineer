// Sends a pickup to many places nobody chose and looks at every moment of every
// drive. Slower than the tests, so run it by hand:
//   node tests/parking-check.js [how many of each kind] [seed]
import {surroundings} from '../src/map-solids.js';
import {findParking,timed,ahead} from '../src/park.js';
import {scenery,vehicle,clash} from '../src/solids.js';
import {landings,nearCamp,countySites,eachLink,waterline,extent} from '../src/region.js';
import {landmarks} from '../src/landmarks.js';
import {vehicleSizes} from '../src/fleet.js';
import {rng} from '../src/valley.js';
import {biome} from '../src/relief.js';
const {hypot,abs,sin,cos}=Math;

// Does any part of the truck, as drawn, share space with anything?
export function touching(land,p){
 const [w,d]=vehicleSizes.pickup;
 for(let f=-d/2;f<=d/2;f+=.2)for(let s=-w/2;s<=w/2;s+=.2){const q=ahead(p,f,s),k=land.at(q.x,q.z);if(k<0||land.bar[k])return true}
 return false;
}
export function inspect({x,z},{land=surroundings({x,z}),...opts}={}){
 const r=findParking(land,{x,z,r:2},opts);if(r.error)return r;
 const faults=[],others=scenery({x,z},70),local=p=>({x:p.x-x,z:p.z-z,yaw:p.yaw});
 for(const [name,runs] of [['in',r.into],['out',r.away]]){
  const leg=timed(land,runs);r[name]=leg;let last=null;
  for(const [i,p] of leg.frames.entries()){
   if(touching(land,p)){faults.push(name+' touches something');break}
   if(i%4===0&&clash(vehicle('pickup',local(p),'crew'),others,.02)){faults.push(name+' overlaps a solid');break}
   if(last&&hypot(p.x-last.x,p.z-last.z)>1.2){faults.push(name+' jumps');break}
   // A truck goes where its wheels point.
   if(last){const m=hypot(p.x-last.x,p.z-last.z);if(m>.04&&abs(sin(Math.atan2(p.x-last.x,p.z-last.z)-p.yaw))>.3){faults.push(name+' slides sideways');break}}
   last=p;
  }
  if(leg.seconds>240)faults.push(name+' takes '+leg.seconds.toFixed(0)+' s');
 }
 const end=r.in.frames.at(-1),out=r.out.frames[0];
 if(hypot(end.x-r.spot.x,end.z-r.spot.z)>.02||hypot(out.x-r.spot.x,out.z-r.spot.z)>.02||abs(sin((end.yaw-r.spot.yaw)/2))>.02)faults.push('does not stop on its spot');
 return {...r,faults,land};
}
export function places(each,seed=1){
 const rand=rng(seed),list=[],pick=a=>a[Math.floor(rand()*a.length)],add=(kind,x,z)=>list.push({kind,x,z});
 const wild=(kind,want)=>{for(let n=0,i=0;n<each&&i<9999;i++){const x=extent.west+rand()*(extent.east-extent.west),z=extent.north+rand()*(extent.south-extent.north);if(waterline(x,z)>40&&biome(x,z)===want){add(kind,x,z);n++}}};
 for(let i=0;i<each;i++){
  const a=rand()*6.28,near=(p,r)=>{const d=r*Math.sqrt(rand());return [p.x+d*sin(a),p.z+d*cos(a)]};
  add('Eastport',...near(landings.find(p=>p.id==='city'),170));
  add('town',...near(pick([...landings,...countySites].filter(p=>p.kind==='town')),110));
  add('village',...near(pick([...landings,...nearCamp,...countySites].filter(p=>p.kind==='village')),60));
  const l=pick(landmarks);add('landmark',...near(l,Math.min(l.width,l.depth)*.4));
  const [x,z,u,v]=pick(eachLink),t=rand();add('roadside',...near({x:x+(u-x)*t,z:z+(v-z)*t},25));
  add('near Camp',...near({x:25,z:-25},70));
  add('Iron Ridge',...near({x:-34000,z:-29000},70));
 }
 wild('forest','forest');wild('mountains','mountain');wild('desert','desert');wild('valley','valley');
 return list;
}
if(process.argv[1]?.endsWith('parking-check.js')){
 const sums={};let worst=0;
 for(const p of places(+process.argv[2]||5,+process.argv[3]||1)){
  const r=inspect(p),s=sums[p.kind]??={sent:0,parked:0,backed:0,faults:0,walk:[],ms:[]};s.sent++;s.ms.push(r.ms);
  if(r.error){(s.why??={})[r.error]=(s.why[r.error]??0)+1;if(process.argv[4])console.log(p.kind,r.error,p.x.toFixed(0),p.z.toFixed(0));continue}
  s.parked++;s.walk.push(r.walk);if(r.into.some(q=>q.gear<0))s.backed++;
  if(r.faults.length){s.faults++;console.log(p.kind,p.x.toFixed(1),p.z.toFixed(1),r.faults.join(', '))}
  worst=Math.max(worst,r.ms);
 }
 const mid=a=>a.sort((x,y)=>x-y)[a.length>>1]?.toFixed(1);
 for(const [k,s] of Object.entries(sums))console.log(k.padEnd(11),s.parked+'/'+s.sent,'backed in',s.backed,'faults',s.faults,'middle walk',mid(s.walk),'m, search',mid(s.ms),'ms',s.why?JSON.stringify(s.why):'');
 console.log('slowest search',worst.toFixed(0),'ms');
}
