// Trial top speeds in km/h, keyed by the underlying vehicle body. A wreck
// retains its design speed, but condition and pose still decide if it runs.
const models={
 sedan:['Sedan',145],stationWagon:['Wagon',135],taxi:['Taxi',120],
 motorbike:['Motorcycle',175],quad:['Quad',85],jeep:['Jeep',110],
 pickup:['Pickup',130],deliveryVan:['Van',115],boxTruck:['Box truck',100],
 fuelTruck:['Tanker',90],logTruck:['Log truck',80],transitBus:['Bus',95],
 policeCar:['Police car',165],ambulance:['Ambulance',135],fireEngine:['Fire engine',105],
 excavator:['Excavator',6],bulldozer:['Bulldozer',12],forklift:['Forklift',20],
 dumpTruck:['Dump truck',65],farmTractor:['Tractor',40],harvester:['Harvester',25],
 armyTruck:['Army truck',90],battleTank:['Tank',60],humvee:['Humvee',105],
 armoredCarrier:['Armored carrier',75],
 flatbed:['Flatbed trailer',0],cultivator:['Cultivator',0],turret:['Detached turret',0]
};
export const vehicleNames=Object.fromEntries(Object.entries(models).map(([body,[name]])=>[body,name]));
export const vehicleSpeeds=Object.fromEntries(Object.entries(models).map(([body,[,kph]])=>[body,kph]));
