// How high a road stands where a bridge or the dam carries it. Everything that
// drives or walks over one stands on its deck, not on the ground or the water
// underneath. World metres.
import {riverBridges,deckHeight} from './river-bridges.js';
import {spans,hydro} from './region.js';
import {footing,land} from './land.js';

const {abs,sin,cos,min,max}=Math;
// The top of the lake bridges, and of the dam: level between its two ramps.
const SPAN=.14,CREST=16.46,TOP=56,FOOT=112;
const decks=[
 ...riverBridges.map(b=>({...b,top:u=>deckHeight(b,u)})),
 ...spans.map(p=>({x:p.x,z:p.z,yaw:p.yaw,length:p.count*8,width:7.1,top:u=>.01+(SPAN-.01)*min(1,(p.count*4-abs(u))/2.6)})),
 {x:hydro.x,z:hydro.z-6,yaw:0,length:2*FOOT,width:7.2,top:u=>CREST*min(1,(FOOT-abs(u))/(FOOT-TOP))}
].map(d=>({...d,c:cos(d.yaw),s:sin(d.yaw),r:d.length/2+d.width}));
// The height of the deck over this spot, or undefined where there is none.
export function deckAt(x,z){
 for(const d of decks){
  const dx=x-d.x,dz=z-d.z;if(abs(dx)>d.r||abs(dz)>d.r)continue;
  const u=dx*d.c-dz*d.s,v=dx*d.s+dz*d.c;
  if(abs(u)>d.length/2||abs(v)>d.width/2)continue;
  d.base??=footing(d.x,d.z);
  // Where the bank comes up through the end of it, that is what carries them.
  return max(d.base+d.top(u),land(x,z));
 }
}
// Where a foot or a wheel rests, before any digging.
export const standingOn=(x,z)=>deckAt(x,z)??footing(x,z);
