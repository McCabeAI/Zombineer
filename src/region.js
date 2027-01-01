import {fieldLanes} from './field-lanes.js';
import {upperRiver,upperBank,mirrorRoads} from './headwaters.js';
import {southernRoutes,riverSpans,bend} from './southern.js';
import {streets} from './streets.js';
import {countyRoads,countySites} from './county.js';
// World space is metres. A village has an authored origin at local (91,-60).
import {rng,TOWN,river as stream,width as span,tradeWay,places,roads,campPlaceCount,campRoadCount} from './valley.js';
export {countySites};
const {hypot,sin,cos,abs,max,min}=Math;
export const extent={west:-60000,east:68000,north:-70000,south:80000};
export const landings=[
 ['camp','Camp','camp',0,0], ['town','Briar','village',TOWN.x,TOWN.z],
 ['mill','Millbank','town',22700,-25900],['city','Eastport','city',39100,-7000],
 ['ford','Lowford','town',37500,30000],['dust','Red Wells','village',-41000,31800],
 ['pine','Northpine','village',-19800,-24500],['mine','Iron Ridge','mine',-34000,-29000]
].map(([id,name,kind,x,z])=>({id,name,kind,x,z}));
// Nearer destinations share the camp's region symbol at continental scale.
export const nearCamp=[
 {id:'park',name:'Riverbend Campground',kind:'park',x:-53,z:-1,width:98,depth:104},
 {id:'brook',name:'Alder Brook',kind:'village',x:3150,z:1650},
 {id:'seam',name:'Iron Ledge',kind:'deposit',x:-1650,z:1454,width:26,depth:24}
];
const destinations=[...landings,...nearCamp,...countySites];
export const settlements=destinations.filter(p=>['village','city','town'].includes(p.kind));
export const sites=Object.fromEntries(destinations.map(p=>[p.id,p]));
export const coast=z=>54700+3700*sin(z/8500)+1500*cos(z/3550)+345*sin(z/720)+110*sin(z/129)+52*cos(z/67)+5*sin(z/11);
export const lakes=[{x:240,z:-27800,w:13000,h:9200},{x:21900,z:34300,w:5190,h:4210}];
function radius(t){
 return 1+.135*cos(3*t+.9)+.068*sin(5*t)+.034*cos(9*t)+.015*sin(21*t)+.008*sin(57*t);
}
export function lakeEdge(l,t){
 const r=radius(t);return [l.x+l.w*cos(t)*r,l.z+l.h*sin(t)*r];
}
export function waterline(x,z){
 let d=coast(z)-x;
 for(const l of lakes){
  const dx=(x-l.x)/l.w,dz=(z-l.z)/l.h;
  if(abs(dx)<1.65&&abs(dz)<1.65)d=min(d,(hypot(dx,dz)-radius(Math.atan2(dz,dx)))*l.h);
 }
 if(z>=extent.north && z<76000)d=min(d,(abs(x-channel(z))-bank(z))*(z>10000?.55:.85));
 return d;
}
// The stream at camp widens into a winding valley river and runs out to sea.
export function channel(z){
 if(z< -27700)return upperRiver(z);
 const r=min(1,max(0,(abs(z)-165)/1200));
 const wide=1500*sin(z/2750)+372*sin(z/755)+115*sin(z/284);
 const slope=max(0,z-5000)*.773+max(0,z-40000)*.58;
 const original=stream(z)*(1-r*.85)+(wide+slope)*r;
 // The gorge turns south for the spillway, then rejoins the lower river.
 const t=z-hydro.z;
 return original+(hydro.x-original)*(1-ease(118,755,abs(t)));
}
export const hydro={x:40200,z:50350};
function ease(a,b,v){
 const p=min(1,max(0,(v-a)/(b-a)));return p*p*(3-2*p);
}
export function bank(z){
 if(z< -27700)return upperBank(z);
 const original=span(z)+min(1,max(0,(abs(z)-220)/3600))*(26+5*sin(z/812)+4*cos(z/335));
 const t=hydro.z-z;
 if(t<=-190||t>=1810)return original;
 const neck=31+28*ease(-7,13,t)+8*ease(14,87,t);
 const reservoir=(163+35*sin(t*.022)+46*cos(t*.012)+12*sin(t*.074))*ease(115,640,t);
 return original+(neck+reservoir-original)*ease(-190,-72,t)*(1-ease(1150,1810,t));
}
export function distance(path) {
 let n=0;
 for(let i=1;i<path.length;i++)n+=hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);
 return n;
}
export function along(path,metres){
 for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],dx=path[i][0]-x,dz=path[i][1]-z,d=hypot(dx,dz);
  if(d>=metres&&d>0)return [x+dx*metres/d,z+dz*metres/d];
  metres-=d;
 }
 return path[path.length-1];
}
const lane=({x,z})=>tradeWay.map(([a,b])=>[a+x-91,b+z+60]);
export function villagePoint(p,x,z){
 if(!p.yaw)return [x+(p.x-91),z+(p.z+60)];
 const c=cos(p.yaw),s=sin(p.yaw);
 return [p.x+(x-91)*c+(z+60)*s,p.z-(x-91)*s+(z+60)*c];
}
function countyLane(id){
 return [[18,-19],...tradeWay,[199,-69]].map(([x,z])=>villagePoint(sites[id],x,z));
}
// Feed the local main streets back into the regional road network.
function pass(id,from,to){
 const {x,z}=sites[id],{routes}=streets[id];
 return [...(from?routes[from].slice(1).reverse():[]),...routes[to]].map(([u,v])=>[u+x,v+z]);
}
const dock=coast(-7000)-32;
const highway=[[-59709.72,11000],[-49200,10060],[-45100,6960],[-38700,7040],[-34600,5390],
 [-31400,5124],...lane(sites.town),[-30300,5050],[-26300,5920],[-21100,9880],[-14300,10700],
 [-9100,8110],[-3300,8210],[3300,8210],[8700,5300],[14300,5210],[19600,680],[23800,300],
 [29100,-3600],[32700,-3710],[35400,-7000],[38860,-7000],[39100,-7000],[39340,-7000],[46200,-7000],[dock,-7000]];
export const crossing=highway;
export const walkingDay=5*1000*8;
export const trip={length:distance(crossing),days:distance(crossing)/walkingDay,hours:distance(crossing)/30000};
export const south=southernRoutes(lakes[1],lakeEdge,hydro);
export const mirror=mirrorRoads(lakes[0],lakeEdge);
export const spans=[...riverSpans(south.lakeRoad,waterline),...riverSpans(mirror.loop,waterline)];
export const tracks=[
 crossing,
 [[-59709.72,11000],[-55140,-2370],[-47300,-6400],[-38500,-8400],[-35500,-17000],[-38500,-23800],[-34000,-28988]],
 [[-34600,5390],[-35450,-4700],[-38500,-8400]],
 [[-26300,5920],[-19700,-2000],[-15100,-14100],[-17600,-21000],[-19200,-24540],...lane(sites.pine).reverse(),[-26500,-24800],[-34000,-28988]],
 [[-49200,10060],[-47000,23000],[-42900,31830],...lane(sites.dust),[-30900,31700],[-24900,27500],[-18900,27300],[-14400,17400],[-14300,10700]],
 [[-58,26],[-132,76],[-204,303],[-2100,1830],[-3300,8210]],
 [[41,-36.6],[140,-60],[800,82],[1550,600],[1940,1230],[2400,1580],
  [2830,1656],[3065,1682],...lane(sites.brook),[3450,1688],[3860,2080],[4700,3200],[8700,5300]],
 [[14300,5210],[17200,-8300],[14600,-15100],[20000,-20400],[22700,-23000],...pass('mill','s','n'),[22700,-30100],[27000,-41900],[37500,-44200],
   [41700,-40700],[42300,-35900],[39500,-29100],[36600,-23600],[32200,-20330]],
 [...pass('mill',null,'e'),[25600,-25900],[32200,-20330],[39100,-13900],...pass('city',null,'n').reverse()],
 [...pass('city',null,'s'),[39100,3250],[42900,8910],[37500,21300],...pass('ford','n','s'),[37500,33100],[34000,42700],[42000,47600],
  [42130,48080],[41850,48550],[41250,48710],[40620,48800],
  [hydro.x+134,49500],south.east,[hydro.x+134,50500],[40700,50680],[41430,50500],[43200,48950],[45100,46800],[47800,42200],[48600,36600],[47000,33700]],
 [[8700,5300],[9700,12100],[12300,17300],[19900,22900],[29600,27400],[34900,30000],...pass('ford','w','e'),[40600,30000],[47000,33700],[49400,29500],[48800,21600],[46600,17100],[42900,8910]],
 [bend,[-23600,51000],[-26200,40300],[-24900,27500]],
 south.road,south.crest,south.lakeRoad,south.feeder,
 [[29100,-3600],[29300,-10100],[32000,-13500],[39100,-13900],[44400,-12100],[46200,-7000]],
 // The trade route ends where the coast road turns inland to the bypass.
 [[dock,-7000],[dock,-7040],[dock-32,-7170],[49810,-8610],[48000,-10400],[44400,-12100]],
 mirror.loop,mirror.west,mirror.east,
 ...countyRoads(pass,countyLane,mirror.rim)
];
export const eachLink=[];
for(const [i,path] of tracks.entries())for(let j=1;j<path.length;j++){
 const [x,z]=path[j-1],[u,v]=path[j];
 eachLink.push([x,z,u,v,i===0?3.56:i===5||i===6?1.24:2.86]);
}
export function byLink(x,z,links,extra){
 for(const [a,b,c,d,w] of links){
  const e=w+extra;
  if(x<min(a,c)-e||x>max(a,c)+e||z<min(b,d)-e||z>max(b,d)+e)continue;
  const dx=c-a,dz=d-b,q=min(1,max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
  if((x-a-dx*q)**2+(z-b-dz*q)**2<e*e)return true;
 }
 return false;
}
const camp=places.slice(0,campPlaceCount);
const farm=places.slice(campPlaceCount);
const localRoads=roads.slice(campRoadCount);
export const groundRoads=roads.slice(0,campRoadCount);
export const buildings=[...camp];
for(const p of settlements)if(p.kind==='village'){
 for(const [x,z,x2,z2,w] of localRoads)groundRoads.push([...villagePoint(p,x,z),...villagePoint(p,x2,z2),w]);
 const field=fieldLanes[p.id];
 if(field){
  const drive=[[49,-83],[39,-82],[30,-80],field.gate];
  for(let i=1;i<drive.length;i++){
   groundRoads.push([...villagePoint(p,...drive[i-1]),...villagePoint(p,...drive[i]),1.61]);
  }
 }
 // Keep Briar intact. Reuse its lane widths and setbacks in the outlying
 // villages, varying the occupied lots without closing their approaches.
 const rand=rng(p.x+43541);
 const upland=['spruce','slate','aspen'].includes(p.id);
 const farming=p.id==='croft'||p.id==='hollow';
 const gaps=p.id==='dust'?.42:upland?.33:farming?.09:.24;
 // Change the original planting pattern without changing the growth period.
 const planting=upland?8:farming?4:p.id==='reed'||p.id==='fern'?12:0;
 for(const o of farm){
  const [x,z]=villagePoint(p,o.x,o.z);
  const item={...o,x,z,yaw:o.yaw+(p.yaw||0)};
  if(p.id!=='town'){
   if(o.type==='cottage'){
    if(rand()<gaps){
     item.type=p.id==='dust'?'drybrush':'pine';
     item.variant=0;item.scale=1;
    }else item.variant=Math.floor(rand()*3);
   }
   if(['logs','cargo','tractor','fence'].includes(o.type)&&rand()<.27)continue;
   if(o.type==='tree'&&p.id==='pine'&&rand()<.66){item.type='pine';item.variant=0}
   if(o.type==='tree'&&p.id==='dust'&&rand()<.62){item.type='drybrush';item.variant=0}
   if(o.type==='barn'&&p.id==='dust')item.variant=1-o.variant;
   if(upland&&o.type==='tree'&&rand()<.72){item.type='fir';item.variant=0}
   if(o.type==='orchard'||o.type==='fallow')item.variant+=planting;
   if(o.type==='windmill'&&(p.id==='slate'||p.id==='fern'||p.id==='point'))continue;
   if(item.type==='tree'&&p.id==='aspen')item.variant=2;
  }
  buildings.push(item);
 }
}
buildings.push({x:-34000,z:-29000,scale:1,yaw:0,type:'mine',variant:0});
export const routeNodes=[...destinations,
 {id:'lake',kind:'water',name:'Mirror Lake',x:0,z:-27800},
 {id:'coast',kind:'water',name:'Coast',x:dock,z:-7000},
 {id:'woods',kind:'forest',name:'Pine Hills',x:-11400,z:-42700},
 {id:'dunes',kind:'desert',name:'Dunes',x:-31900,z:42800}
];
