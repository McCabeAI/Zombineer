// Surveyed parking and working yards. Vehicle noses point along local +Z.
// Each group is attached to its own site, including rotated roadside lots.
import {rng} from './valley.js';
import {plots,landmarkBuildings} from './landmarks.js';
import {parking as mallRows} from './promenade.js';
import {parking as fairRows} from './fair.js';
import {pads} from './campground.js';
import {sites} from './region.js';

const {sin,cos,PI,floor,abs}=Math,across=PI/2;
const personal=['sedan','stationWagon','sedan','jeep','pickup','motorbike','sedan','stationWagon'];
function frame(put,x,z,a){
 const c=cos(a),s=sin(a);
 return (type,u,v,yaw=0,variant=0,opt)=>put(type,x+u*c+v*s,z-u*s+v*c,yaw+a,variant,opt);
}

function retail(site,put){
 const rand=rng(floor(site.x*3+site.z));
 const v=()=>floor(rand()*4);
 if(site.kind==='fuel'){
  const east=site.id==='south-fuel',dust=site.id==='dust-fuel';
  if(east)put('fuelTruck',19.8,4.1,PI+.04,0);
  else if(dust)put('carShell',-20,4,-.34,1);
  else put('fuelTruck',-20.45,3,.07,site.id==='west-fuel'?2:1);
  put('pickup',-16.9,-11,PI,v());
  put('sedan',19.74,-11,0,v());
  put(dust?'jeep':'motorbike',14.06,-10.5,dust?.04:.39,1);
  put(east?'sedan':'stationWagon',east?-2.43:2.45,6,.05,v());
  if(rand()<.68)put('boxTruck',east?-17:17,3,.13,v());
 }else if(site.kind==='rest'){
  for(const side of [-1,1])for(let j=-3;j<=3;j++)if(rand()<.46)
   put(personal[floor(rand()*personal.length)],side*13.8+j*2.84,2,rand()<.5?PI:.05,v());
  put(site.id==='north-rest'?'logTruck':'transitBus',-26.1,9.5,across,v());
  put(rand()<.5?'boxTruck':'deliveryVan',22.7,9.5,across+.05,v());
 }else{
  put(personal[v()],-5.68,3.5,PI+.04,v());
  put('sedan',2.84,3.4,0,v());
  if(rand()>.42)put('motorbike',-.1,3.1,.31,v());
  put(site.id==='dunes-store'?'pickup':'deliveryVan',15.3,-6.7,.13,v());
 }
}

function lots(mall,fair,port){
 const rand=rng(518812);
 // Vacant sections alternate with clusters near the shop entrances.
 function car(put,x,z,a,burned=false){
  const pick=rand();
  const type=burned&&pick<.72?'carShell':personal[floor(pick*personal.length)];
  put(type,x,z,a+(rand()-.5)*(burned?.35:.075),type==='carShell'?floor(abs(x)*3.7)%4:burned?3:type==='jeep'?2:floor(rand()*4));
 }
 for(const [x,z,a,n,m] of mallRows){
  const put=frame(mall,x,z,a);
  for(let j=0;j<m;j++)for(const s of [-1,1]){
   const rate=.13+rand()*.33;
   for(let i=0;i<n;i++){
    const u=(i+.5-n/2)*2.84;
    if(j===1&&abs(u+5.68)<3.1||rand()>rate)continue;
    car(put,u,(j-(m-1)/2)*17+s*2.64,(rand()<.8?s<0:s>0)?0:PI);
   }
  }
 }
 mall('transitBus',-29,58,0,3);mall('taxi',-28,48,.13,0);
 mall('policeCar',29,37,-.37,2);mall('ambulance',30,47,.24,3);
 for(const [x,z,a,n] of fairRows){
  const put=frame(fair,x,z,a);
  for(const s of [-1,1])for(let j=-n;j<n;j++)for(const row of [1,-1]){
   if(rand()>.22)continue;
   car(put,3*j+2,s*(8.5-row*3.15),s*row*.21+(s*row<0?PI:0));
  }
 }
 fair('transitBus',-108,118,-1.46,1);
 fair('transitBus',-91,121,-1.48,3);
 // The port coordinates in dockside.js start at the highway bend.
 const quay=frame(port,47,0,0);
 for(const [x,z,n] of [[-220,8,10],[-163,10,5],[-134,10,6],[-162,33,5]]){
  for(let i=0;i<n;i++)if(rand()>.26)car(quay,x+2.65+i*4,z+3.2,.21,x<-175);
 }
 quay('policeCar',-142,29,.12,3);
 quay('fireEngine',-212,20,1.73,3);
 quay('forklift',-55,33,-.26,0);quay('boxTruck',-66,38,-1.37,3);
 quay('forklift',13,-68,1.28,1,{job:'forkLoad'});quay('pickup',10,24,.12,1);
 quay('armyTruck',-99,6,1.62,3);quay('sideVan',-51,-45,1.81,0);
 quay('roofCar',-184,-41,1.93,3);quay('taxi',-17,-5,across,1);
 quay('boxTruck',57,-91,-1.68,1);quay('forklift',39,-87,-.2,2);
}

function garrisons(base,post){
 // Staggered ranks at the hangars thin into scattered vehicles across
 // the breached installation. Keep the helipads and both gates clear.
 const rand=rng(9108);
 for(const [i,x] of [-116,-76,-29,10].entries()){
  for(let j=-2;j<=2;j++){
   if(i===1&&j===0||i===3&&j===2)continue;
   const type=['battleTank','armoredCarrier','armyTruck','humvee'][i];
   const z=-126+rand()*1.4,a=(rand()-.5)*.36,v=rand()<.46?3:i%3;
   // A blast tore through the centre of the north motor pool.
   if(i===0&&j===0)base('tankWreck',x,z+1.3,.22,0);
   else if(i===0&&j===1)base('tankWreck',x+5.3,z,-.09,1);
   else if(i===0&&j===-1)base('tankWreck',x-5.7,z+2.14,-.17,3);
   else if(i===3&&j===-1)base('humveeWreck',x-5,z,.14,0);
   else base(type,x+j*5,z,a,v);
  }
 }
 for(const row of [
  ['thrownTurret',-110,-117,1.88,0],
  ['armyTruck',44,-119,-.38,1],['sideTanker',54,-116,-.29,3],
  ['tankWreck',87,-108,.95,2],['thrownTurret',81,-102,-1.05,2],['jeep',95,-106,-.32,0],
  ['armoredCarrier',111,-87,-1.23,1],['humveeWreck',110,-80,-1.07,3],
  ['ambulance',106,-65,-.55,3],['ambulance',82,-57,1.2,0],
  ['armyTruck',-120,-96,.28,2],['armyTruck',-114,-85,.24,3],
  ['battleTank',-90,-68,1.28,0],['humvee',-72,-70,.71,0],
  ['jeep',-50,-46,.18,3],['armoredCarrier',-43,-30,.16,0],
  ['humveeWreck',-15,-50,1.84,3],['armyTruck',22,-70,-.35,1],
  ['humvee',3,-56,1.55,2],['tankWreck',35,-63,-1.77,3],
  ['jeep',38,-49,.51,1],['armyTruck',68,-53,1.43,3],
  ['humvee',86,-19,-1.21,0],['fireEngine',-95,-17,1.87,3],
  ['armoredCarrier',-72,-10,1.35,3],['battleTank',-45,-12,-.61,1],
  ['battleTank',-24,18,.12,0],['armoredCarrier',-37,11,.15,3],
  ['humvee',-29,28,-.29,3],['jeep',-13,22,1.75,0],
  ['armyTruck',24,19,.56,2],['ambulance',15,29,1.42,3],
  ['armyTruck',-61,21,1.38,0],['pickup',-95,15,1.89,3],
  ['humvee',-40,41,.34,1],['humveeWreck',-25,42,-.63,3],
  ['tankWreck',-35,66,-.04,0],['thrownTurret',-29,65,1.07,0],['jeep',-27,88,-.15,3],
  ['armyTruck',-12,102,.47,3],['armoredCarrier',8,126,.89,3],
  ['humveeWreck',14,139,.35,1],['policeCar',40,180,-.68,3],
  ['transitBus',16,185,.2,3],['roofCar',36,166,.72,3],
  // A failed evacuation on the western shoulder, short of the gate.
  ['sideTanker',-51,200.9,-1.19,1],['roofCar',-57.66,202.3,-.89,3],
  ['humveeWreck',-44.55,198.8,-2.24,1],['armyTruck',-35,199.4,1.44,2]
 ])base(...row);
 for(const row of [
  ['battleTank',-43,-62,.27,0],['armoredCarrier',-27,-53,1.39,1],
  ['armyTruck',-15,-39,.05,0],['armyTruck',-23,-39,.03,0],
  ['humvee',-3,-49,.18,0],['jeep',3,-51,.32,0],
  ['humvee',23,-55,.21,2],['fuelTruck',45,-43,-.22,1],
  ['ambulance',1,-27,1.69,0],['jeep',-18,-18,.12,0],
  ['humvee',-15,-9,.04,0],['humvee',-3,-8,-.16,0],
  ['armoredCarrier',-12,20,-.05,0],['battleTank',9,48,.5,0],
  ['armyTruck',6,63,.32,1],['policeCar',25,74,.23,1]
 ])post(...row);
}

function industries(works,mill,dam,mine){
 for(const row of [
  ['excavator',19,15,-1.38,0],['bulldozer',-2.21,13.65,.15,3],
  ['forklift',4,13,-.37,1,{job:'forkLoad'}],['dumpTruck',-29,11,1.36,1,{job:'gravelLoad'}],
  ['sideTruck',-42,14.1,-1.02,2],['forklift',-24,9,.42,3],
  ['sideVan',27,-28,1.27,3],['fuelTruck',54,-27,-1.4,1],
  ['dumpTruck',-10,-38,1.23,3],['excavator',-59.5,-28.5,-1.94,2,{job:'digSite'}],
  ['forklift',71,9,.41,0,{job:'forkLoad'}],['fireEngine',100,23,.16,3],
  ['boxTruck',49,27,-1.37,2],['pickup',63,23,.1,1],
  ['bulldozer',-37,42,-.17,0,{job:'bladeHeap'}],['dumpTruck',-23,57,1.7,3],
  ['forklift',15,57,.12,2,{job:'forkLoad'}],['boxTruck',26,59,-1.52,0],
  ['armyTruck',75,58,-1.35,3],['smashedCar',-53,74,.18,3],
  ['fallenBike',-67,67,.5,0],['pickup',-58,67,-.15,2]
 ])works(...row);
 for(const row of [
  ['logTruck',-30,-3.5,1.48,0],['logTruck',31,-27.5,-1.26,3],
  ['forklift',-12,-.6,.31,2,{job:'forkLoad'}],['forklift',3,5,-1.2,0],
  ['pickup',-2,33,-.4,3],['boxTruck',-31,24,1.43,1],
  ['excavator',-55,-12,-.12,2],['bulldozer',-48,-37,-.82,0,{job:'bladeHeap'}],
  ['logTruck',59,9,-1.06,1],['pickup',38,39,.51,0],
  ['forklift',18,-4,1.62,3,{job:'forkLoad'}]
 ])mill(...row);
 dam('pickup',87,32,-.12,3);dam('deliveryVan',71,55,1.72,0);
 dam('excavator',90,19,.27,3);dam('dumpTruck',-111,7,-1.46,1,{job:'gravelLoad'});
 mine('excavator',15.5,7.4,.99,1,{job:'digSite'});
 mine('bulldozer',-14.6,13.7,1.23,0,{job:'bladeHeap'});
 mine('dumpTruck',19.6,-1,1.36,3,{job:'gravelLoad'});mine('dumpTruck',-17.6,25,-.73,1);
 mine('pickup',-12.6,4.6,-.2,2);
}

function residences(put){
 const rand=rng(10977);
 for(const p of landmarkBuildings){
  if(p.type==='lakeHome'&&rand()<.44){
   put(p.site)(personal[floor(rand()*personal.length)],0,-31,PI,rand()<.25?3:2);
  }
  if(p.type==='lakeGarage'&&rand()<.67){
   put(p.site)(rand()<.5?'sedan':'stationWagon',0,-64,PI,rand()<.12?3:1);
  }
 }
 const green=put('junction');
 for(const v of [
  ['humvee',96,-72,0,0],['humvee',100,-72,0,0],['jeep',58,-68,-1,0],
  ['ambulance',-3,-10,.04,1],['pickup',70,-7,-.28,0],
  ['sedan',-104,-147,1.44,1],['taxi',-125,-142,1.93,0],
  ['stationWagon',88,-162,-.6,1],['sedan',122,-168,1.2,2],
  ['jeep',80,-36,1.63,2],['sedan',18,-37,1.34,0],
  ['motorbike',-74,-46,1.51,1],['deliveryVan',-65,31,1.8,2],
  ['sedan',36,37,-1.3,1],['pickup',10,42,-1.52,2],
  ['policeCar',-22,1.42,-across,0],['sedan',84,-1.52,across,1]
 ])green(...v);
 const grounds=put('hill');
 grounds('sedan',-18,6,-.23,1);grounds('jeep',42,13,-1.69,2);
 grounds('humvee',-68,-16,.06,0);grounds('humvee',-72,25,across,0);
 const yard=put('cutover');
 yard('humvee',-12.6,1.4,.21,1);yard('armyTruck',7,8,-across,1);
 yard('pickup',-22,32,1.11,3);yard('jeep',46,10,-1.39,1);
}

export function parkAtSites(park){
 const local=new Map();
 for(const p of [...plots,sites.mine,sites.camp,sites.park]){
  const put=frame((...args)=>park(p.id,...args),p.x,p.z,p.yaw||0);
  local.set(p.id,put);
  if(['rest','store','fuel'].includes(p.kind))retail(p,put);
 }
 const at=id=>local.get(id);
 lots(at('mall'),at('midway'),at('port'));
 garrisons(at('base'),at('outpost'));
 industries(at('works'),at('northwood'),at('dam'),at('mine'));
 residences(at);
 // The camp bridge and footways are narrow. Leave the loop clear, using
 // the pull-ins cut into the trees beside the picnic tables.
 for(const [i,{x,z,side,angle}] of pads.entries()){
  if(i===1||i===4)continue;
  park('park',['pickup','','jeep','motorbike','','deliveryVan','stationWagon'][i],
   x+side*sin(angle),z-side*cos(angle),across-angle,i%4);
 }
 park('park','pickup',-33,-6.1,-.11,3);
 park('camp','motorbike',7.53,2.8,-1.06,1);
 park('camp','jeep',11.1,-13,.24,2);
}
