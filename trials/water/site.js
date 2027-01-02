// Two pieces of ground to try the water on, and the tools that shape them.
// Each is 64 m square, which is 4 × 4 tiles of the world save.
import {createWater,ROUGH} from '../../src/water.js';
import {createAway} from '../../src/water-away.js';
import {writeWater,readWater} from '../../src/water-save.js';
export const SIZE=256,STEP=.25,SPAN=SIZE*STEP,NORMAL=7.5;
const mix=(a,b,t)=>a+(b-a)*t,clamp=t=>Math.max(0,Math.min(1,t)),ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const lump=(x,z)=>.05*Math.sin(x*.31+z*.17)+.04*Math.sin(x*.13-z*.37+2)+.02*Math.sin(x*.9+z*.7);

const bendRiver=z=>13+3.2*Math.sin(z*.085+.4)+1.2*Math.sin(z*.19);
const hollow=z=>mix(45,55,ease((z-14)/50))+1.4*Math.sin(z*.2);
const channel=(x,centre,half,bank)=>1-ease((Math.abs(x-centre)-half)/bank);
const fordRiver=z=>34+5*Math.sin(z*.07+2);

export const plans={
 bend:{
  name:'Camp bend',origin:[0,0],slope:.003,half:3.1,river:bendRiver,
  height(x,z){
   const fall=-.003*z,bed=channel(x,bendRiver(z),3.1,2.3);
   const land=mix(.28,-.3,ease((x-22)/24))+lump(x,z)+ease((6-x)/8)*.9;
   const low=channel(x,hollow(z),1.6,5)*ease((z-9)/13);
   return fall+mix(mix(land,-1.75-.004*Math.max(0,z-20),low),-1.7+lump(x,z)*.5,bed);
  },
  bed:(x,z)=>channel(x,bendRiver(z),3.1,2.3),
  exits:x=>x<32?0:1,outs:['river','hollow']
 },
 ford:{
  name:'Mill ford',origin:[0,200*64],slope:.003,half:3.6,river:fordRiver,
  height(x,z){
   const bed=channel(x,fordRiver(z),3.6,2.6);
   return -.003*z+mix(.2+lump(x,z)+ease((x-46)/14)*.5,-1.55+lump(x,z)*.7+.3*Math.exp(-(((z-40)/5)**2)),bed);
  },
  bed:(x,z)=>channel(x,fordRiver(z),3.6,2.6),
  exits:()=>0,outs:['river']
 }
};
// What an untouched river looks like at any flow, from its slope and width.
export function riverDepth(plan,flow){
 let lo=0,hi=4;
 const unit=Math.sqrt(plan.slope)/ROUGH,z=30,c=plan.river(z);
 for(let k=0;k<30;k++){
  const y=(lo+hi)/2;let q=0;
  for(let x=c-9;x<c+9;x+=STEP){
   const d=plan.height(c,z)+y-plan.height(x,z);
   if(d>0)q+=d**(5/3)*unit*STEP;
  }
  if(q<flow)lo=y;else hi=y;
 }
 return lo;
}
export function createSite(id){
 const plan=plans[id],n=SIZE*SIZE,[ox,oz]=plan.origin;
 const original=new Float32Array(n),ground=new Float32Array(n),cut=new Float64Array(n),fill=new Float64Array(n);
 for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++)ground[x+z*SIZE]=original[x+z*SIZE]=plan.height(x*STEP,z*STEP);
 const exits=plan.outs.map(()=>({nodes:[],slope:plan.slope}));
 for(let x=0;x<SIZE;x++)exits[plan.exits(x*STEP)].nodes.push(x+(SIZE-1)*SIZE);
 for(let z=40;z<SIZE-1;z++)exits.at(-1).nodes.push(SIZE-1+z*SIZE);
 const water=createWater({nx:SIZE,nz:SIZE,step:STEP,ground,exits});
 const away=createAway(water);
 const natural=new Float32Array(n);
 function riverAt(flow,into){
  const y=riverDepth(plan,flow);
  for(let z=0;z<SIZE;z++){
   const c=plan.river(z*STEP),top=plan.height(c,z*STEP)-lump(c,z*STEP)*.5+y;
   for(let x=0;x<SIZE;x++){
    const near=Math.abs(x*STEP-c)<plan.half+3;
    into[x+z*SIZE]=near&&flow>0?Math.max(0,top-original[x+z*SIZE]):0;
   }
  }
 }
 const site={id,plan,water,away,ground,original,natural,cut,fill,flow:0,changed:false,revision:1,
  setFlow(q){
   if(Math.abs(q-site.flow)<1e-6)return;
   site.flow=q;
   const nodes=[],weights=[];
   for(let x=1;x<SIZE-1;x++)for(let z=1;z<3;z++){
    const i=x+z*SIZE,deep=plan.bed(x*STEP,z*STEP);
    if(deep>.5){nodes.push(i);weights.push(deep)}
   }
   water.inflow(nodes,weights,q);
  },
  // An area the player never touched needs no history, only today's flow.
  fresh(q){site.setFlow(q);riverAt(q,water.depth);water.still();away.wake()},
  touched(x0=0,z0=0,x1=SIZE-1,z1=SIZE-1){
   for(let z=z0;z<=z1;z++)for(let i=x0+z*SIZE;i<=x1+z*SIZE;i++)ground[i]=original[i]+fill[i]-cut[i];
   site.changed=true;site.revision++;water.disturbed();away.wake();
  },
  save(world){
   if(!site.changed)return;
   world.writeGround(ox,oz,SIZE,cut,fill);
   writeWater(world,ox,oz,SIZE,water,natural);
  },
  load(world){
   const old=world.readGround(ox,oz,SIZE);
   if(!old)return false;
   cut.set(old.cut);fill.set(old.fill);site.touched();
   water.still();readWater(world,ox,oz,SIZE,water);
   return true;
  },
  clear(){cut.fill(0);fill.fill(0);site.touched();site.changed=false;site.fresh(site.flow)}
 };
 riverAt(NORMAL,natural);
 site.fresh(NORMAL);
 return site;
}

// Dug earth takes up more room than it did in the ground, as in soil.js.
export const SWELL=1650/1300;
const REPOSE=.7,OFF=[1,-1,SIZE,-SIZE,SIZE+1,SIZE-1,1-SIZE,-SIZE-1];
const around=(x,z,r,use)=>{
 const a=Math.max(2,Math.ceil((x-r)/STEP)),b=Math.min(SIZE-3,(x+r)/STEP);
 const c=Math.max(4,Math.ceil((z-r)/STEP)),d=Math.min(SIZE-3,(z+r)/STEP);
 for(let j=c;j<=d;j++)for(let i=a;i<=b;i++){
  const far=Math.hypot(i*STEP-x,j*STEP-z);
  if(far<=r)use(i+j*SIZE,far);
 }
 return [a,c,Math.floor(b),Math.floor(d)];
};
// Returns loose m³ taken. Ground that was a pile when the stroke began only
// loses the pile, so clearing a dam doesn't gouge the riverbed.
export function dig(site,x,z,depth,piled){
 const {cut,fill,original}=site;
 let got=0;
 const box=around(x,z,1.75,(i,far)=>{
  let want=depth*(1-ease((far-.7)/1.05));
  if(piled[i]>.03){
   const keep=Math.max(0,piled[i]-want*1.6);
   if(fill[i]>keep){got+=fill[i]-keep;fill[i]=keep}
   return;
  }
  // Measure from the bank, so a ditch keeps its level where it meets the river.
  want=Math.min(want,original[i]+site.plan.slope*(i/SIZE|0)*STEP+depth);
  if(cut[i]<want){got+=(want-cut[i])*SWELL;cut[i]=want}
 });
 site.touched(...box);
 return got*STEP*STEP;
}
// Heap dirt up to a crest level. Returns loose m³ used.
export function pile(site,x,z,crest,stock){
 const {cut,fill,ground,original}=site;
 const want=[];let need=0;
 const box=around(x,z,4.6,(i,far)=>{
  const top=crest-Math.max(0,far-.9)*REPOSE,add=top-ground[i];
  if(add>0){want.push(i,add);need+=add}
 });
 need*=STEP*STEP;
 const share=need>stock?stock/need:1;
 for(let k=0;k<want.length;k+=2)fill[want[k]]+=want[k+1]*share;
 if(want.length)site.touched(...box);
 return need*share;
}
