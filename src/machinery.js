import {truck} from './trucks.js';
import {farmTractor,harvester} from './farm-machines.js';
import {bulldozer,excavator,forklift} from './plant.js';
export {bladePin} from './plant.js';
// All dimensions in metres, including the furthest blade, tank or bucket.
// The travel axis is +Z. A machine's stance stays fixed at every scale.
export const machineSizes={
 excavator:[3,7.4],bulldozer:[3.6,5.8],farmTractor:[2.5,4.2],harvester:[5.8,7.6],
 fuelTruck:[2.7,8.2],dumpTruck:[2.7,7.6],boxTruck:[2.7,7.8],forklift:[1.7,3.9],logTruck:[2.7,9.4]
};
export const machineModels={};
for(const [type,builder] of Object.entries({excavator,bulldozer,farmTractor,harvester,
 fuelTruck:truck,dumpTruck:truck,boxTruck:truck,forklift,logTruck:truck})){
 machineModels[type]=(k,lod=0,variant=0)=>builder(k,lod,variant%4,variant>>2,type);
}

export const dozerAt=(k,lod,variant,raise)=>bulldozer(k,lod,variant%4,variant>>2,'bulldozer',raise);
