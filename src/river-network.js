// The river between the places you can visit. Each reach is a line of short
// stretches that hold some water and pass it on as fast as their depth
// allows, so a change upstream arrives late and spread out. Thirty numbers
// stand in for miles of riverbed.
import {ROUGH} from './water.js';
const STRETCH=500;

export function createReach({length,width,slope=.002,flow=0,rough=ROUGH}){
 const n=Math.max(1,Math.round(length/STRETCH)),run=length/n,k=width*Math.sqrt(slope)/rough;
 const depthFor=q=>(Math.max(0,q)/k)**.6;
 const h=new Float64Array(n).fill(depthFor(flow));
 return {
  length,width,depthFor,cells:h,
  // m³ in over these seconds. Returns m³ out.
  pass(volume,seconds){
   let fast=0;
   const peak=depthFor(volume/seconds);
   for(const v of h)fast=Math.max(fast,v);
   const speed=5/3*Math.max(fast,peak)**(2/3)*k/width;
   const steps=Math.max(1,Math.ceil(seconds*speed*1.5/run)),dt=seconds/steps;
   let out=0;
   for(let s=0;s<steps;s++){
    let q=volume/seconds;
    for(let i=0;i<n;i++){
     const give=Math.min(h[i]*width*run/dt,k*h[i]**(5/3));
     h[i]+=(q-give)*dt/(width*run);q=give;
    }
    out+=q*dt;
   }
   return out;
  },
  volume(){let v=0;for(const d of h)v+=d;return v*width*run},
  flowAt(t){return k*h[Math.min(n-1,Math.floor(t*n))]**(5/3)},
  depthAt(t){return h[Math.min(n-1,Math.floor(t*n))]}
 };
}
// Low ground or a reservoir. Fills to its lip, then runs over it.
export function createBasin({area,lip,width,stored=0}){
 let v=stored;
 const weir=q=>(q/(1.7*width))**(2/3);
 return {
  area,lip,
  pass(volume,seconds){
   const steps=Math.max(1,Math.ceil(seconds/60)),dt=seconds/steps;
   let out=0;
   for(let s=0;s<steps;s++){
    v+=volume/steps;
    const over=v-area*lip;
    if(over<=0)continue;
    const give=Math.min(over,1.7*width*(over/area)**1.5*dt);
    v-=give;out+=give;
   }
   return out;
  },
  settle(q){v=area*(lip+weir(q))},
  get depth(){return v/area},get stored(){return v},set stored(x){v=x}
 };
}
