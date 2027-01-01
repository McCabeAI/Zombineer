// A field keeps its original clumps of vines. Fruit can mature and spoil
// while the camera is elsewhere. Time comes from the world, never the device.
const SITES = 9, SCALE = 256;
function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export function fieldVariant(id, period=0) {
  if (!Number.isInteger(id) || id < 0 || id >= SCALE || !Number.isSafeInteger(period) ||
      period<0 || !Number.isSafeInteger(period*SCALE+id)) throw RangeError('Invalid field or period');
  return period*SCALE + id;
}
export function fieldPatches(variant=0) {
  const id=variant%SCALE, period=Math.floor(variant/SCALE);
  const layout=random(Math.imul(id + 1, 0x9e3779b9));
  const spots=[];
  for(let n=0;n<200 && spots.length<SITES;n++){
    const x=layout()*12-6,z=layout()*6-3;
    if (!spots.some(p=>(p.x-x)**2+(p.z-z)**2<1.81**2)) spots.push({x,z});
  }
  // Each growth opportunity is independent. A successful patch remains
  // harvestable for two periods. Some visits can turn up nothing.
  const bloom=t=>random(Math.imul(id+83,0x45d9f3b) ^ Math.imul(t,0x27d4eb2d));
  const now=bloom(period),then=bloom(period-1);
  return spots.map(p=>{
    const current=now(), prior=then();
    return {...p, ripe:current<.145||prior<.145};
  });
}

// Six planting sites. The tree damage and the planting pattern persist even
// when fruit ripens. The same period always gives the same visible count.
export function orchardPatches(variant=0) {
  const id=variant%SCALE, period=Math.floor(variant/SCALE);
  const layout=random(Math.imul(id+193,0x27d4eb2d));
  const pick=random(Math.imul(id+19,0x9e3779b9)^Math.imul(period,0x45d9f3b));
  return ['alive','snag','alive','stump','alive','fallen'].map((state,i)=>{
    const x=5*(i%3-1)+(layout()-.5)*.34;
    const z=(i<3?-2.48:2.48)+(layout()-.5)*.34;
    const roll=pick();
    const fruit=state==='alive' && roll>.36 ? 1+Math.floor(6*pick()):0;
    return {x,z,state,fruit};
  });
}
