import {buildings,settlements} from './region.js';
import {terrainModels} from './geology.js';
import {urbanModels,urbanPlaces} from './urban.js';
export const extras={...terrainModels,...urbanModels};
export const scenery=buildings.slice();
for(const site of settlements){
 if(site.kind==='village')continue;
 for(const p of urbanPlaces(site.kind==='city',site.id)){
  scenery.push({...p,x:p.x+site.x,z:p.z+site.z});
 }
}
