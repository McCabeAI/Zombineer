// A patch of world whose ground has been shaped by hand, for driving tests.
import {NODE,TILE_NODES,tileKey} from '../src/world-save.js';
const CELLS=TILE_NODES**2;
// `shape(x,z)` is the change in metres, inside the box only.
export function shaped(shape,{x0,x1,z0,z1},loose=()=>true){
 const tiles=new Map(),mod=(a,n)=>((a%n)+n)%n;
 for(let j=Math.ceil(z0/NODE);j<=z1/NODE;j++)for(let i=Math.ceil(x0/NODE);i<=x1/NODE;i++){
  const h=shape(i*NODE,j*NODE);if(!h)continue;
  const key=tileKey(Math.floor(i/TILE_NODES),Math.floor(j/TILE_NODES));let t=tiles.get(key);if(!t)tiles.set(key,t=new Uint16Array(CELLS*2));
  const m=mod(i,TILE_NODES)+mod(j,TILE_NODES)*TILE_NODES,q=Math.round(Math.abs(h)*10000);
  if(h<0)t[m]=q&65535;else if(loose(i*NODE,j*NODE))t[m+CELLS]=q;else t[m]=-q&65535;
 }
 return {get:k=>tiles.get(k),tiles};
}
