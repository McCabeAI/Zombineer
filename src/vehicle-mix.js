// Provisional review settings, in percent. Mechanical condition is separate
// from cosmetic damage: even a clean machine can need repairs.
export const categories={
 cars:{name:'Cars',includes:'Sedans, wagons, taxis and civilian Jeeps',mix:[25,72,3]},
 bikes:{name:'Motorcycles',includes:'Upright and fallen motorcycles',mix:[20,76,4]},
 quads:{name:'Quads',includes:'Four-wheel ATVs',mix:[25,75,0]},
 trucks:{name:'Trucks',includes:'Pickups, vans, freight, buses and rescue vehicles',mix:[30,68,2]},
 construction:{name:'Construction equipment',includes:'Excavators, dozers, forklifts and dump trucks',mix:[10,87,3]},
 farm:{name:'Farm equipment',includes:'Tractors and harvesters',mix:[6,88,6]},
 military:{name:'Military vehicles',includes:'Military Jeeps, trucks, Humvees, carriers and tanks',mix:[35,64,1]}
};
export const states=['destroyed','fixable','functioning'];
export const maintained=new Set(['junction','hill','outpost']);
const kinds={
 sedan:'cars',stationWagon:'cars',taxi:'cars',motorbike:'bikes',fallenBike:'bikes',quad:'quads',
 pickup:'trucks',deliveryVan:'trucks',boxTruck:'trucks',fuelTruck:'trucks',logTruck:'trucks',
 policeCar:'trucks',fireEngine:'trucks',ambulance:'trucks',transitBus:'trucks',
 excavator:'construction',bulldozer:'construction',forklift:'construction',dumpTruck:'construction',
 farmTractor:'farm',harvester:'farm',
 jeep:'military',armyTruck:'military',humvee:'military',battleTank:'military',armoredCarrier:'military'
};

export function vehicleClass(p){
 // Keep authored incidents, maintained fleets, permanent wrecks and implements
 // out of both the percentages and the counts shown to the player.
 if(p.scene||maintained.has(p.area))return;
 return p.type==='jeep'&&p.variant===2?'cars':kinds[p.type];
}

export function settings(saved){
 const mix={};
 for(const [id,group] of Object.entries(categories)){
  const a=saved?.mix?.[id];
  const valid=Array.isArray(a)&&a.length===3&&a.every(n=>Number.isInteger(n)&&n>=0)&&a[0]+a[1]+a[2]===100;
  mix[id]=[...(valid?a:group.mix)];
 }
 return {mix,markers:saved?.markers===true};
}

// Hold the other end steady if possible. Fixable absorbs changes to either
// end, so a designer can set destroyed and functioning in two drags.
export function adjust(values,i,n){
 const keep=i===2?0:2;
 const next=values.slice();
 next[i]=n;
 next[keep]=Math.min(values[keep],100-n);
 next[3-i-keep]=100-n-next[keep];
 return next;
}

// Largest remainders. Never create a fraction of a machine or lose the
// last vehicle to independent rounding in a small fleet.
export function counts(n,mix){
 const totals=mix.map(v=>n*v);
 const result=totals.map(v=>Math.floor(v/100));
 const order=[0,1,2].sort((a,b)=>totals[b]%100-totals[a]%100);
 for(let i=0,left=n-result[0]-result[1]-result[2];i<left;i++)result[order[i]]++;
 return result;
}

function severity(p){
 const damage={intact:0,worn:1,disabled:2,dented:3,impact:3}[p.damage];
 // Sort the worst damage first. Use position to break ties without
 // consuming the random stream that places buildings or traffic.
 const hash=Math.imul(Math.round(p.x*100),73856093)^Math.imul(Math.round(p.z*100),19349663);
 return damage+(hash>>>0)/4294967296;
}
export function roster(vehicles){
 const groups=Object.fromEntries(Object.keys(categories).map(id=>[id,[]]));
 for(const p of vehicles){
  const id=vehicleClass(p);
  if(id)groups[id].push(p);
 }
 for(const group of Object.values(groups))group.sort((a,b)=>severity(b)-severity(a));
 return groups;
}

export function assignConditions(groups,mix){
 for(const [id,group] of Object.entries(groups)){
  const [destroyed,fixable]=counts(group.length,mix[id]);
  for(const [i,p] of group.entries()){
   p.condition=i<destroyed?'destroyed':i<destroyed+fixable?'fixable':'functioning';
  }
 }
}
