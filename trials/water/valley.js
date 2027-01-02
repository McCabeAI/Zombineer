// The test valley: two places to visit, and everything the river does on the
// way between them and down to Lowford Dam.
import {createReach,createBasin} from '../../src/river-network.js';
import {waterKeys} from '../../src/water-save.js';
import {createSite,NORMAL,SIZE,plans} from './site.js';
const MILE=1609.344,STATE='river/state',SCALE=4000;
export const SIDE=18; // Streams that join on the way to the dam.

export function createValley(world){
 const bend=createSite('bend'),ford=createSite('ford'),sites={bend,ford};
 const reaches={
  upper:createReach({length:2*MILE,width:8,slope:.003,flow:NORMAL}),
  lower:createReach({length:3*MILE,width:9,slope:.0025,flow:NORMAL}),
  gulch:createReach({length:1*MILE,width:5,slope:.004}),
  creek:createReach({length:2*MILE,width:5,slope:.004}),
  main:createReach({length:38*MILE,width:22,slope:.0015,flow:NORMAL+SIDE})
 };
 const field=createBasin({area:40000,lip:.6,width:6}),lake=createBasin({area:420000,lip:9,width:30});
 lake.settle(NORMAL+SIDE);
 const names=Object.keys(reaches);
 const valley={world,sites,reaches,field,lake,clock:0,
  flow:{river:NORMAL,hollow:0,ford:NORMAL,fordOut:NORMAL,farm:0,dam:NORMAL+SIDE},
  // Everything moves on by this many seconds. Places in view and out of view
  // go through the same door, so leaving a place can't change its future.
  *pass(seconds){
   let left=seconds;
   while(left>1e-9){
    const t=Math.min(left,300),f=valley.flow,done=1-left/seconds;
    let r=[NORMAL*t,0];
    if(bend.changed){
     const job=bend.away.pass(t,NORMAL);let s;
     while(!(s=job.next()).done)yield done+s.value*t/seconds;
     r=s.value;
    }else if(valley.view==='bend'){bend.water.run(t);bend.water.takeOut()}
    const arrive=reaches.upper.pass(r[0],t);
    let on=arrive;
    ford.setFlow(arrive/t);
    if(ford.changed){
     const job=ford.away.pass(t,arrive/t);let s;
     while(!(s=job.next()).done)yield done+s.value*t/seconds;
     on=s.value[0];
    }else if(valley.view==='ford'){ford.water.run(t);ford.water.takeOut()}
    const wet=reaches.gulch.pass(r[1],t),spill=field.pass(wet,t);
    const joined=reaches.lower.pass(on,t)+reaches.creek.pass(spill,t)+SIDE*t;
    const over=lake.pass(reaches.main.pass(joined,t),t);
    const ease=Math.min(1,t/3);
    for(const [k,v] of [['river',r[0]],['hollow',r[1]],['ford',arrive],['fordOut',on],['farm',wet],['dam',over]])f[k]+=(v/t-f[k])*ease;
    left-=t;valley.clock+=t;
    yield 1-left/seconds;
   }
  },
  // An untouched place is drawn from today's flow. A changed one has kept up.
  visit(id){
   valley.view=id;
   const s=sites[id];
   if(s&&!s.changed)s.fresh(id==='bend'?NORMAL:valley.flow.ford);
   return s;
  },
  save(){
   for(const s of Object.values(sites))s.save(world);
   if(!bend.changed&&!ford.changed&&valley.clock<1)return;
   const cells=names.flatMap(k=>[...reaches[k].cells]);
   world.set(STATE,{version:1,clock:Math.round(valley.clock),depths:Uint16Array.from(cells,d=>Math.round(d*SCALE)),
    field:field.stored,lake:lake.stored,flow:{...valley.flow}});
  },
  async load(){
   const keys=[STATE];
   for(const id in plans){const [x,z]=plans[id].origin;keys.push(...world.groundKeys(x,z,SIZE),...waterKeys(x,z,SIZE))}
   await world.load(keys);
   const old=world.get(STATE);
   if(old?.version===1&&old.depths?.length===names.reduce((n,k)=>n+reaches[k].cells.length,0)){
    let n=0;for(const k of names)for(let i=0;i<reaches[k].cells.length;i++)reaches[k].cells[i]=old.depths[n++]/SCALE;
    valley.clock=old.clock;field.stored=old.field;lake.stored=old.lake;Object.assign(valley.flow,old.flow);
    ford.fresh(valley.flow.ford);
   }
   let found=false;
   for(const s of Object.values(sites))if(s.load(world)){found=true;s.water.run(2);s.water.takeOut()}
   return found;
  },
  saveSize(){
   let bytes=0;
   const keys=[STATE];
   for(const id in plans){const [x,z]=plans[id].origin;keys.push(...world.groundKeys(x,z,SIZE),...waterKeys(x,z,SIZE))}
   for(const k of keys){const v=world.get(k);if(v)bytes+=v.byteLength??v.depths.byteLength+120}
   return bytes;
  },
  reset(){
   for(const s of Object.values(sites)){const [x,z]=s.plan.origin;world.clearGround(x,z,SIZE);for(const k of waterKeys(x,z,SIZE))world.remove(k)}
   world.remove(STATE);
  }
 };
 return valley;
}
