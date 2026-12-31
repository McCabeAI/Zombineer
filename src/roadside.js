import {rng} from './valley.js';
import {along,byLink,crossing,distance,eachLink,settlements,sites,tracks,villagePoint,waterline} from './region.js';
import {district,box,intersects} from './districts.js';
import {byways,plots} from './landmarks.js';

const {sin,cos,hypot,atan2,PI,floor,abs}=Math;
const commuters=['sedan','sedan','pickup','sedan','stationWagon','motorbike','deliveryVan','stationWagon','sedan'];
const errands=[...commuters,'pickup','pickup','policeCar','motorbike'];
const downtown=[...commuters,'sedan','taxi','taxi','transitBus','taxi','ambulance','policeCar','deliveryVan','fireEngine'];
const rural=['sedan','pickup','pickup','motorbike','stationWagon','deliveryVan'];
const freight=['boxTruck','dumpTruck','fuelTruck','deliveryVan','logTruck','pickup','boxTruck'];
const choose=(random,list)=>list[floor(random()*list.length)];
const finish=random=>random()<.21?3:floor(random()*3);

// Park along the tangent at each curb, leaving the junction itself clear.
// The busier through streets are wide enough for a second row across the road.
function curbs(p,park,sizes){
 const city=p.kind==='city',rand=rng(p.x*31+p.z+137);
 const {roads,crossings,lots,common}=district(p.id);
 const special=city?['transitBus','taxi','policeCar','ambulance','fireEngine','humvee','boxTruck']:
  ['policeCar','pickup','deliveryVan',({mill:'logTruck',ford:'fireEngine',bell:'transitBus',larch:'ambulance',heath:'armyTruck'})[p.id]];
 for(const road of roads){
  if(road.r<2.4)continue;
  const main=road.kind==='main';
  for(let n=7+rand()*7;n<road.length-5;n+=6.7+rand()*(city?10:15)){
   const {x,z,angle,dx,dz}=road.sample(n);
   if(hypot(x,z)>(city?217:125)||crossings.some(q=>hypot(q.x-x,q.z-z)<10))continue;
   if(rand()>(main?.87:city?.42:.29))continue;
   const type=main&&special.length?special[0]:choose(rand,city&&road.r>=3.5?downtown:errands);
   const [w,d]=sizes[type];
   if(w>2.2&&road.r<3.05)continue;
   const side=rand()<.5?-1:1,q=side*(road.r-w*.5-.18);
   // Long vehicles need straight kerbs. Skip a bend if the ends cross the walk.
   if(d>5.8&&[n-d/2,n+d/2].some(t=>{
    const a=road.sample(t);
    return abs((a.x-x)*dx+(a.z-z)*dz)>.39;
   }))continue;
   const u=x+q*dx,v=z+q*dz,yaw=side*PI/2-angle+(rand()-.5)*.085;
   const b=box(u,v,yaw,w/2,d/2);
   if(intersects(b,common,.45)||lots.some(l=>intersects(b,l,.42)))continue;
   if(park(p.id,type,p.x+u,p.z+v,yaw,finish(rand))&&type===special[0])special.shift();
  }
 }
}

function village(p,park){
 const random=rng(p.x+371*p.z),farm=['town','croft','hollow','brook','reed','fern'].includes(p.id);
 const put=(type,x,z,yaw,v=finish(random))=>park(p.id,type,...villagePoint(p,x,z),yaw+(p.yaw||0),v);
 // Machinery occupies the old tractor clearings beside the two barn aprons.
 put('farmTractor',55.88,-86.67,-.63);
 if(farm)put('harvester',109.55,-85.45,.135);
 if(random()<.74)put(farm?'farmTractor':'pickup',123.04,-74.42,-.77);
 if(random()<.66)put('pickup',118.4,-87.1,.25);
 const runabout=choose(random,rural),v=finish(random);
 if(p.id==='pine')put('roofCar',97.4,-62.7,1.89,3);
 else if(p.id==='brook')put('smashedCar',97.4,-62.7,1.89,1);
 else put(runabout,97.4,-62.7,1.89,v);
 put(choose(random,rural),78,-56.44,-1.63);
 if(random()<.68)put('motorbike',87.12,-62.13,.78);
 if(random()<.74)put(choose(random,rural),59,-55,1.96);
 if(random()<.54)put('stationWagon',113,-63,-1.3);
 if(p.id==='dust'||p.id==='pine')put(p.id==='dust'?'humveeWreck':'humvee',132,-63,-1.69,p.id==='dust'?1:3);
 else if(random()<.64)put('pickup',133,-63,-1.69);
 if(random()<.46)put('deliveryVan',63.1,-85.75,-.1);
}

function verges(park){
 const random=rng(77907);
 const far=[...plots.map(p=>[p.x,p.z,hypot(p.w,p.d)*.5+40]),
  ...[...settlements,sites.camp,sites.mine].map(p=>[p.x,p.z,360])];
 // Broken down vehicles come in ones and twos with occasional clusters.
 // Leave junctions, bridges, water and the entrances to authored sites clear.
 for(const path of tracks){
  const trunk=path===crossing,total=distance(path);
  const interval=()=>trunk?550+random()*1800:1350+random()*5200;
  for(let n=interval()*.47;n<total-60;n+=interval()){
   const [x,z]=along(path,n);
   if(waterline(x,z)<80||far.some(([a,b,r])=>hypot(x-a,z-b)<r))continue;
   if(byLink(x,z,byways.near(x,z),32))continue;
   const [a,b]=along(path,n-16),[u,v]=along(path,n+16);
   if(hypot(u-a,v-b)<31.98)continue;
   if(eachLink.filter(link=>byLink(x,z,[link],21)).length!==1)continue;
   const angle=atan2(u-a,v-b),side=random()<.5?-1:1;
   const event=random(),line=event<.026?['humvee','armyTruck']:
    event<.067?['policeCar',random()<.62?'carShell':'sedan','ambulance']:
    event<.15?[choose(random,rural),choose(random,freight)]:
    [choose(random,random()<(trunk?.42:.23)?freight:rural)];
   for(const [i,type] of line.entries()){
    const t=i*11.8,j=side*((trunk?3.56:2.86)+random()*1.8-.12);
    const yaw=angle+(side<0?PI:0)+(random()-.5)*(line.length===1?.63:.34);
    park(trunk?'highway':'county',type,x+t*sin(angle)+j*cos(angle),
      z+t*cos(angle)-j*sin(angle),yaw,i===1&&line.length===3?3:finish(random),
      {heading:angle+(side<0?PI:0),shoulder:abs(j)-(trunk?1.75:1.4)});
   }
  }
 }
 // A few worn pickups on gravel tracks. No tyre traffic on footpaths and
 // no vehicle breadcrumb for secluded sites or their private approaches.
 for(const {path,building,hidden} of byways.roads){
  if(hidden||building?.reserve||random()>.14)continue;
  const [x,z]=path.at(-3),[a,b]=path.at(-2),angle=atan2(a-x,b-z);
  const j=random()<.5?-2.7:2.7;
  park('gravel',choose(random,['pickup','carShell','stationWagon','motorbike']),x+j*cos(angle),z-j*sin(angle),angle+.28,3);
 }
}

export function parkAlongRoads(park,sizes){
 for(const p of settlements){
  if(p.kind==='village')village(p,park);
  else curbs(p,park,sizes);
 }
 // A westbound box truck rolled across both lanes outside Eastport.
 // Keep each body independent, including the cars forced off the tarmac.
 const {x,z}=sites.city;
 for(const [type,u,v,yaw,variant] of [
  ['sideTruck',270,-.75,-.77,1],
  ['smashedCar',264.605,-1.115,1.24,0],
  ['roofCar',273.336,1.712,1.09,2],
  ['smashedCar',260.275,-1.965,1.2,1],
  ['sideCar',266.805,3.485,-1.95,3],
  ['carShell',271.3,-6.72,2.46,0],
  ['smashedCar',275.25,-.233,-1.92,3],
  ['stationWagon',277.76,2.606,-1.13,3],
  ['policeCar',261,2,1.12,0],
  ['fireEngine',255.18,-6.48,1,0],
  ['ambulance',280.62,-3.72,-1.17,0],
  ['pickup',275.3,-7.75,-2.7,3],
  ['fallenBike',270.48,5.65,.57,0]
 ])park('city',type,x+u,z+v,yaw,variant,{scene:'pileup'});
 verges(park);
}
