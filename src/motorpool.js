// Everything that drives on a street. Local +Z is the nose. Parked
// footprints include bumpers, mirrors and wheels.
import {pickup} from './pickup.js';
import {family,carModels,carSizes} from './cars.js';
import {coachModels,coachSizes} from './coaches.js';
import {bikeModels,bikeSizes} from './bikes.js';
export const motorSizes={...bikeSizes,...carSizes,pickup:[2.08,5.04],...coachSizes};
export const motorModels={...bikeModels,...carModels};
// Four paints for every damage shape.
for(const [build,types] of [
 [family,['sedan','stationWagon','taxi','policeCar']],
 [(k,lod,v,type,hit)=>pickup(k,lod,v,hit),['pickup']],
 ...Object.entries(coachModels).map(([type,build])=>[build,[type]])
]){
 for(const type of types)motorModels[type]=(k,lod=0,variant=0)=>build(k,lod,variant%4,type,Math.floor(variant/4));
}
