import {fleet,nearVehicle} from './fleet.js';
import {roadIndex} from './backroads.js';
import {parkClearance} from './campground.js';
// Scatter uses world coordinates. A tile owns every centre in its half-open
// rectangle, including trees imported from the authored local layouts.
import {rng,TILE,wildChunk,TAU} from './valley.js';
import {approachSegments} from './mirror-shore.js';
import {drives} from './lakeshore.js';
import {byways,builtGround,plots,wheelRuts} from './landmarks.js';
import {district} from './districts.js';
import {biome} from './relief.js';
import {settlements,buildings,eachLink,groundRoads,byLink,waterline,sites,coast} from './region.js';

const {sin,cos,abs,floor}=Math;
const tile=x=>floor(x/TILE);
const key=(x,z)=>x*16384+z;
const footprint={
  tree:2.55,pine:2,fir:2,bush:1.29,rock:1.25,pebble:.39,grass:.44,flowers:.7,reed:.49,
  mesa:6.4,peak:8.36,granite:2.12,sandstone:2.12,ore:2.62,cactus:1.31,palm:3.3,drybrush:.87
};
const pads={market:6.2,barn:5.94,windmill:5.13,tank:4.4,orchard:9.2,paddock:8.89,
  fallow:9.1,cottage:4.13,garden:5.84,mill:5.14,bridge:9,logs:2.04,well:2.14,sign:.8,
  tractor:3.05,cargo:2.16,mine:12.42,pipe:3.37};
const reserved=new Map();
for(const p of buildings){
  const r=(p.type==='fence'?p.variant*.8+.33:pads[p.type]||footprint[p.type]||3)*p.scale;
  const margin=r+15;
  for(let i=tile(p.x-margin);i<=tile(p.x+margin);i++)for(let j=tile(p.z-margin);j<=tile(p.z+margin);j++){
    const id=key(i,j);
    if(!reserved.has(id))reserved.set(id,[]);
    reserved.get(id).push([p.x,p.z,r]);
  }
}

const urban=settlements.filter(p=>p.kind==='city'||p.kind==='town').map(p=>({
  id:p.id,x:p.x,z:p.z,w:p.kind==='city'?263:169,h:p.kind==='city'?221:153
}));
const local=[
  {x:0,z:0,dx:0,dz:0,r:100},
  ...settlements.filter(p=>p.kind==='village').map(p=>({x:p.x,z:p.z,dx:p.x-91,dz:p.z+60,r:88}))
];
const roads=roadIndex(eachLink.concat(groundRoads));
const mine=sites.mine;
const authored=new Map();
function localTile(i,j) {
  const id=key(i,j);
  if(!authored.has(id))authored.set(id,wildChunk(i,j));
  return authored.get(id);
}

export function regionChunk(cx,cz){
  const x0=cx*TILE,z0=cz*TILE,x1=x0+TILE,z1=z0+TILE;
  const midX=x0+TILE/2,midZ=z0+TILE/2;
  const city=urban.find(p=>abs(midX-p.x)<p.w+34&&abs(midZ-p.z)<p.h+34);

  // A wholly submerged tile contributes no objects. The broad margin covers
  // local changes of shore slope and the boundaries of the river definition.
  if(waterline(midX,midZ)<-185)return [];
  const nearby=plots.filter(p=>abs(midX-p.x)<p.width/2+39 && abs(midZ-p.z)<p.depth/2+39);
  const vehicles=fleet.inTile(cx,cz);
  const near=reserved.get(key(cx,cz));
  const links=roads.at(midX,midZ).filter(([a,b,c,d])=>
    !(a<x0-20&&c<x0-20||a>x1+20&&c>x1+20||b<z0-20&&d<z0-20||b>z1+20&&d>z1+20));
  for(const link of byways.near(midX,midZ)){
    const [a,b,c,d]=link;
    if(!(a<x0-26&&c<x0-26||a>x1+26&&c>x1+26||b<z0-26&&d<z0-26||b>z1+26&&d>z1+26))links.push(link);
  }
  if(z0< -15980)links.push(...approachSegments(x0-20,z0-20,x1+20,z1+20));
  if(midX>15000&&midX<30000&&midZ>28000&&midZ<42000){
    for(const link of drives){
      const [a,b,c,d]=link;
      if(Math.max(a,c)>=x0-20&&Math.min(a,c)<=x1+20&&Math.max(b,d)>=z0-20&&Math.min(b,d)<=z1+20)links.push(link);
    }
  }
  if(midX< -20800&&midX> -42900&&midZ>50600&&midZ<54600){
    for(let i=wheelRuts.first(x1+20);i<wheelRuts.segments.length;i++){
      const link=wheelRuts.segments[i];
      const [a,b,,d]=link;
      if(a<x0-20)break;
      if(Math.max(b,d)>=z0-20&&Math.min(b,d)<=z1+20)links.push(link);
    }
  }
  const plan=local.find(p=>(midX-p.x)**2+(midZ-p.z)**2<(p.r+24)**2);
  const planned=(x,z)=>plan&&(x-plan.x)**2+(z-plan.z)**2<plan.r*plan.r;
  const band=biome(midX,midZ);
  const ocean=midX>coast(midZ)-130;
  const rand=rng(Math.imul(cx,73856093)^Math.imul(cz,19349663)^0x5be443);
  const items=[];
  function add(type,x,z,scale=1,variant=0,yaw=rand()*TAU,authored=false){
    const r=footprint[type]*scale;
    if(x<x0||z<z0||x>=x1||z>=z1||(!authored&&planned(x,z)))return;
    if(vehicles.length&&nearVehicle(vehicles,x,z,r))return;
    if(parkClearance(x,z,r))return;
    if(nearby.some(site=>builtGround(site,x,z,r+1)))return;
    if(city&&!district(city.id).clearForNature(x-city.x,z-city.z,r))return;
    if(abs(x-mine.x)<5.5+r&&z>=mine.z&&z<mine.z+25+r)return;
    if(links.length&&byLink(x,z,links,r+.18))return;
    if(near)for(const [a,b,d] of near)if((x-a)**2+(z-b)**2<(d+r+.21)**2)return;
    const shore=waterline(x,z);
    if(shore<r+.05)return;
    // Guard steep beaches where distance along X overestimates normal clearance.
    if(shore<4*r+1)for(let j=0;j<8;j++){
      if(waterline(x+r*sin(j*.785398),z+r*cos(j*.785398))<0)return;
    }
    items.push({type,x,z,yaw,variant,scale});
  }
  // A second, independent seed for pine stands and low regrowth in the old
  // campground. Keep the ordinary scatter unchanged outside the park.
  function plantPark(){
   if(x0< -10 && x1> -110 && z0<43 && z1> -60){
    const park=rng(Math.imul(cx,33199)^Math.imul(cz,77351)^15443);
    for(let i=0;i<190;i++){
      const x=x0+TILE*park(),z=z0+TILE*park();
      if(x< -110||x> -14||z< -60||z>43)continue;
      const tree=i<44,scale=.51+park()*(tree?.45:.6);
      const type=tree?(i%3?'pine':'fir'):i%3===0?'bush':i%2?'grass':'flowers';
      if(items.some(p=>(p.x-x)**2+(p.z-z)**2<(tree?7:.5)))continue;
      add(type,x,z,scale,tree?0:i%2,park()*TAU,true);
    }
   }
   return items;
  }
  if(plan){
    // Include neighbours whose small companion shrubs cross a tile seam.
    for(let i=tile(x0-plan.dx-1);i<=tile(x1-plan.dx-1e-6);i++)
      for(let j=tile(z0-plan.dz-1);j<=tile(z1-plan.dz-1e-6);j++)
        for(const p of localTile(i,j)){
          const x=p.x+plan.dx,z=p.z+plan.dz;
          if(planned(x,z))add(p.type,x,z,p.scale,p.variant,p.yaw,true);
        }
    if((abs(midX-plan.x)+16)**2+(abs(midZ-plan.z)+16)**2 < plan.r*plan.r)return plantPark();
  }
  // Peaks and buttes get their own wider pitch. Jitter the spurs relative
  // to the dominant ridge so the line is broken by small passes.
  if(band==='mountain'||band==='desert'){
    const alpine=band==='mountain';
    const density=alpine?2:1;
    for(let a=0;a<density;a++)for(let b=0;b<density;b++){
      const x=x0+(a+.16+.68*rand())*TILE/density;
      const z=z0+(b+.16+.68*rand())*TILE/density;
      const spur=sin(x*.043+z*.026)+.68*cos(z*.039-x*.019);
      if(rand()<(alpine?.53:.345)+.26*spur)
        add(alpine?'peak':'mesa',x,z,.79+rand()*(alpine?.99:1.18),floor(rand()*3));
    }
  }
  const n=band==='forest'?8:band==='valley'?7:band==='mountain'?5:6;
  const spacing=TILE/n;
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    const x=x0+(i+.085+.83*rand())*spacing;
    const z=z0+(j+.085+.83*rand())*spacing;
    if(planned(x,z))continue;
    const mass=.28*cos(.162*x+.042*z)+.23*sin(.073*z-.086*x)+.19*cos(.052*z+.027*x);
    const dice=rand(),s=.62+.67*rand(),v=floor(rand()*3);
    if(ocean&&coast(z)-x<57){
      if(dice<.117+.091*mass)add(nearby.some(p=>p.kind==='port')?'pine':'palm',x,z,s,v);
      else if(dice<.25)add('rock',x,z,s*.71,v%2);
      else if(dice<.33)add('drybrush',x,z,s*.69,v);
    }else if(band==='mountain'){
      if(dice<.034)add('ore',x,z,s,v);
      else if(dice<.218)add('granite',x,z,s,v);
      else if(dice<.38-.158*mass)add(v===0?'pine':'fir',x,z,s*.79);
      else if(dice<.53)add('rock',x,z,s,v%2);
    }else if(band==='desert'){
      if(dice<.082+.076*mass)add('cactus',x,z,s,v);
      else if(dice<.16)add('sandstone',x,z,s,v);
      else if(dice<.344)add('drybrush',x,z,s,v);
      else if(dice<.378)add('pebble',x,z,s);
    }else{
      const forest=band==='forest';
      const density=(forest?.66:band==='valley'?.364:.179)+mass*(forest?.92:.652);
      if(dice<density){
        const species=rand();
        const tree=species<(forest?.34:.13)?'fir':species<(forest?.65:.23)?'pine':'tree';
        add(tree,x,z,s*(forest?1.19:1),tree==='tree'?v:0);
      }else if(dice>.955)add('rock',x,z,s*.81,v%2);
      else if(dice>.884)add('bush',x,z,s*.923,v%2);
      else if(dice>.775)add('flowers',x,z,s,v%2);
      else if(dice>.626)add('grass',x,z,s);
    }
  }
  return plantPark();
}
