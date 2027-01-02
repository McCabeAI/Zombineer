import {workModels} from './worksites.js';
import {parkPlaces} from './campground.js';
import {buildings,settlements} from './region.js';
import {terrainModels} from './geology.js';
import {urbanModels,urbanPlaces} from './urban.js';
import {byways,landmarkBuildings,landmarkModels} from './landmarks.js';
import {weather} from './decay.js';
import {riverBridgeItems,riverBridgeModels} from './river-bridges.js';

import {fleet,vehicleModels} from './fleet.js';

export const extras={...workModels,...vehicleModels,...terrainModels,...urbanModels,...landmarkModels,...riverBridgeModels};
// The original plans still consume the same seeds and reserve all their
// footprints. The fleet supplies complete vehicles in place of placeholder props.
const props=new Set(['car','tractor','cargo','logs','sign','litter','bench','lamp']);
export const scenery=buildings.filter(p=>!props.has(p.type)).map(weather);
for(const site of settlements){
 if(site.kind==='village')continue;
 for(const p of urbanPlaces(site.id)){
  if(!props.has(p.type))scenery.push(weather({...p,x:p.x+site.x,z:p.z+site.z}));
 }
}
scenery.push(...riverBridgeItems,...landmarkBuildings,...parkPlaces,...byways.buildings,...fleet.jobs,...fleet.vehicles);
