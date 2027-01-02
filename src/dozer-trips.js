// The bulldozer away from Iron Ridge. It can be brought to any place it can
// stand, and it waits there until a job somewhere else needs it. While it is
// out, Iron Ridge has no bulldozer. See ridge-dozer.js for the one at home.
import {actors} from './driver.js';
import {BLADE} from './blade.js';
const {hypot,min,max}=Math,KEY='work/dozer',ok=Number.isFinite;
// A quarter quicker on its tracks than the excavator. A stand-in.
const PACE=4*1609.34/60;
// On the clock of a dig, which runs about four seconds to a minute.
export const CLOCK=4;
export function createDozerTrips(home,world){
 let forced=null;
 const trips={get at(){return actors.dozer},set,load,
  minutes:to=>{const from=actors.dozer??home;return hypot(from.x-to.x,from.z-to.z)/PACE},
  // The same scale as the excavator's drive, so the quicker one is there first.
  seconds:to=>max(5,min(120,CLOCK*trips.minutes(to))),
  // Is there one that runs? A bulldozer on its side helps nobody.
  get able(){return forced??!(home.machine?.pose?.stuck||home.machine?.pose?.tipped)},set able(v){forced=v},
  save};
 actors.dozer=null;
 return trips;
 // Where it stands, or null once it is home.
 function set(p){actors.dozer=p?{type:'bulldozer',variant:0,x:p.x,z:p.z,yaw:p.yaw??0,lift:p.lift??0,blade:BLADE.carry}:null;home.lent=!!p;save()}
 function save(){const w=world(),p=actors.dozer;if(w.failed)return;if(p)w.set(KEY,{x:p.x,z:p.z,yaw:p.yaw});else if(w.get(KEY))w.remove(KEY)}
 async function load(){await world().load([KEY]);const r=world().get(KEY);if(r&&[r.x,r.z,r.yaw].every(ok))set(r);return actors.dozer}
}
