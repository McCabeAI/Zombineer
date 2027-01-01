// Metres from the bend at the port office. Traffic was trying to get east.
// The bus entered the back of the queue from the west.
import {crossing} from './region.js';
import {rng} from './valley.js';

const [office,z]=crossing.at(-1),stop=-794;
export const busStop={x:office+stop,z:z+.28};
const tail=[
 // The nose has pinned the first car broadside against the remaining line.
 ['rammedBus',0,.28,1.29,0],
 ['crushedCar',5.28,1.98,2.86,0],
 ['roofCar',5.18,-2.54,2.16,2],
 ['sideCar',8.5,5.2,.71,1],
 ['pickup',9.45,1.45,1.79,2],
 ['smashedCar',10.22,-1.99,1.36,1],
 ['stationWagon',14.57,1.42,1.43,0],
 ['sedan',15.19,-1.74,1.67,2],
 ['deliveryVan',19.57,1.97,1.5,1],
 // Both verges are strewn with cars knocked aside by the bus.
 ['sideCar',1.23,-2.8,1.9,0],
 ['smashedCar',-.63,3.7,.83,2],
 ['roofCar',-4.95,4.49,-1.18,1],
 ['stationWagon',-4.79,-4.14,2.65,1],
 ['sideVan',-9.21,2.27,1.13,0],
 ['sideCar',-8.03,-4.15,2.16,2],
 ['smashedCar',-12.43,-6.93,2.83,0],
 ['pickup',-15.1,6.29,.48,1],
 ['roofCar',-19.16,-2.85,1.95,2],
 ['sideCar',-21.07,3.65,.49,3],
 ['smashedCar',-25.6,3.02,1.07,1],
 ['deliveryVan',-23.58,-4.73,2.26,2],
 ['stationWagon',-31.7,6.16,.61,0],
 ['roofCar',-35.34,-7.94,2.96,1],
 ['sedan',-39.17,3.02,1.3,0],
 ['fallenBike',-43.1,4.34,1.12,0]
];
const family=['sedan','pickup','stationWagon','sedan','deliveryVan','stationWagon','taxi','sedan','pickup'];
const east=Math.PI/2;

export function evacuate(park,sizes){
 const put=(type,x,dz,yaw,v,scene='queue')=>park('port',type,office+x,z+dz,yaw,v,{scene});
 for(const [type,x,dz,yaw,v] of tail)put(type,stop+x,dz,yaw,v,'busCrash');
 // The last squeeze at the harbor entrance, short of the northbound turn.
 put('sedan',-109.72,1.76,1.42,1);
 put('policeCar',-12,.58,.34,0);
 put('smashedCar',-15.82,1.38,1.29,1);
 put('taxi',-17.37,-1.54,1.92,2);
 // Break the queue at the cross streets. Use actual bumper lengths so
 // families in vans leave room for smaller cars tucked between them.
 const rand=rng(82301);
 function line(start,end,lane){
  const passing=lane<0;
  let x=start,previous='';
  while(x<end){
   const r=rand();
   let type=r<.028?'boxTruck':r<.064?'smashedCar':r<.082?'ambulance':family[Math.floor(rand()*family.length)];
   if(type===previous)type=type==='sedan'?'stationWagon':'sedan';
   const turn=(rand()-.5)*(rand()<.12?.75:.26);
   const [w,d]=sizes[type],length=d*Math.cos(turn)+w*Math.abs(Math.sin(turn));
   if(x+length>end)break;
   const center=x+length/2,offset=.39*Math.sin(center*.105)+(rand()-.5)*.68;
   put(type,center,lane+offset,east+turn,Math.floor(rand()*3));
   previous=type;
   x+=length+.22+rand()**2*(passing?4.7:2.34)+(rand()<.068?3+rand()*4:0);
  }
 }
 for(const [start,end] of [[stop+22.6,-243],[-230,-176],[-166,-119],[-98,-75],[-65,-36],[-28,-19]])line(start,end,1.73);
 // Drivers tried to pass in waves, some going onto the grass.
 for(const [start,end] of [[stop+18,-707],[-646,-606],[-577,-485],[-394,-361],[-318,-252],[-216,-181],[-93,-76]])line(start,end,-1.65);
 for(const [type,x,dz,yaw,v] of [
  ['sideVan',-693,-5.11,2.39,1],['pickup',-698,-3.27,1.19,1],
  ['roofCar',-663,5.47,.58,0],['fallenBike',-587,-2.34,1.92,2],
  ['stationWagon',-537,5.14,.79,2],['policeCar',-466,-2.36,-1.85,1],
  ['sedan',-449,-5.3,2.36,0],['carShell',-409,5.65,1.09,2],
  ['sideCar',-347,-3.56,2.66,1],['deliveryVan',-294,5.23,1.21,1],
  ['fallenBike',-258,-4.21,.91,1]
 ])put(type,x,dz,yaw,v);
}
