// The land as it lies now: the shape of the country plus whatever has been dug
// or piled there. The change is kept in the world save, tile by tile, so this
// is the same wherever it is asked and whoever did the work.
import {land,shore,waterLevel,footing} from './land.js';
import {NODE,TILE_NODES,tileKey,nodeAt} from './world-save.js';

const SIZE=81,HALF=(SIZE-1)/2,CELLS=TILE_NODES**2,UNIT=10000,{floor,hypot}=Math;
const mod=(a,n)=>((a%n)+n)%n;

// How the land lies round a worksite, against its middle.
export function groundAt(x,z){
 const datum=land(x,z),lie=new Float32Array(SIZE*SIZE);
 for(let j=0,n=0;j<SIZE;j++)for(let i=0;i<SIZE;i++,n++)lie[n]=land(x+(i-HALF)*NODE,z+(j-HALF)*NODE)-datum;
 return {datum,lie};
}

// Live worksites know better than the save, which only hears of whole loads.
// Each is {x,z,soil} with its soil in metres about x,z.
export const live=[];
const covers=(s,x,z)=>Math.abs(x-s.x)<=HALF*NODE&&Math.abs(z-s.z)<=HALF*NODE;

// Height of one node against the natural ground: [cut, loose dirt].
const none=[0,0],pair=[0,0];
export function nodeIn(world,i,j){
 for(const s of live){
  // Still being read from the save.
  if(s.site?.loaded===false)continue;
  const u=i-nodeAt(s.x)+HALF,v=j-nodeAt(s.z)+HALF;
  if(u>=0&&v>=0&&u<SIZE&&v<SIZE){const n=u+v*SIZE;pair[0]=s.soil.layers.cut[n];pair[1]=s.soil.layers.fill[n];return pair}
 }
 const t=world.get(tileKey(floor(i/TILE_NODES),floor(j/TILE_NODES)));if(!t)return none;
 const m=mod(i,TILE_NODES)+mod(j,TILE_NODES)*TILE_NODES;
 pair[0]=(t[m]<<16>>16)/UNIT;pair[1]=t[m+CELLS]/UNIT;return pair;
}
// The same between nodes, in world metres.
export function changeAt(world,x,z){
 const u=x/NODE,v=z/NODE,i=floor(u),j=floor(v),a=u-i,b=v-j,h=(p,q)=>{const [c,f]=nodeIn(world,p,q);return f-c};
 return (h(i,j)*(1-a)+h(i+1,j)*a)*(1-b)+(h(i,j+1)*(1-a)+h(i+1,j+1)*a)*b;
}
export {covers};
export const lay=(world,x,z)=>land(x,z)+changeAt(world,x,z);

// Can somebody stand here without swimming? `up` is the change underfoot.
export const wading=(x,z,up=0)=>{const {d}=shore(x,z);return d<0&&land(x,z)+up<waterLevel(x,z)-.45};

// No river near enough to matter.
export const calm={asleep:true,still:true,tick:()=>false,reset(){},save(){},restore(){},keys:()=>[],solids:[]};
// Is there open water close enough to run into a dig here?
export const nearWater=(x,z,r=14)=>shore(x,z).d<r;
