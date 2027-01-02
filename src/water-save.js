// Water joins the world save as its own layer: water/<tx>,<tz>, on the same
// 16 m tiles and 0.25 m nodes as the ground. A tile is a Uint16Array of 8,192
// values, x + z * 64 in each half: first depths in whole millimetres, then
// speeds, with x in the low byte and z in the high byte, in steps of 2 cm/s
// from a middle of 128. Without the speeds a loaded river would stop dead and
// pile up. A tile is kept only where the water differs from the original river.
import {TILE_NODES} from './world-save.js';
const CELLS=TILE_NODES**2,APART=.06,PACE=50;
const byte=v=>Math.max(0,Math.min(255,Math.round(v*PACE)+128));
export const waterKey=(tx,tz)=>'water/'+tx+','+tz;
const first=n=>Math.floor(n/TILE_NODES),mod=n=>(n%TILE_NODES+TILE_NODES)%TILE_NODES;
export function waterKeys(x0,z0,size){
 const keys=[];
 for(let z=first(z0);z*TILE_NODES<z0+size;z++)for(let x=first(x0);x*TILE_NODES<x0+size;x++)keys.push(waterKey(x,z));
 return keys;
}
// Any square of nodes will do. It may share its tiles with other water.
function each(x0,z0,size,use){
 for(const key of waterKeys(x0,z0,size)){
  const [tx,tz]=key.slice(6).split(',').map(n=>n*TILE_NODES);
  use(key,pair=>{
   for(let z=Math.max(z0,tz);z<Math.min(z0+size,tz+TILE_NODES);z++)for(let x=Math.max(x0,tx);x<Math.min(x0+size,tx+TILE_NODES);x++)
    pair(x-x0+(z-z0)*size,mod(x)+mod(z)*TILE_NODES);
  });
 }
}
const sound=tile=>tile instanceof Uint16Array&&tile.length===CELLS*2;
// Without an original, every tile with water in it is kept.
export function writeWater(world,x0,z0,size,water,original=null,apart=APART){
 const {depth,qx,qz}=water;
 each(x0,z0,size,(key,pairs)=>{
  const old=world.get(key),tile=sound(old)?old.slice():new Uint16Array(CELLS*2);
  let differs=false;
  pairs((i,m)=>{
   if(original?Math.abs(depth[i]-original[i])>apart:depth[i]>.0005)differs=true;
   tile[m]=Math.min(65535,Math.round(depth[i]*1000));
   const d=Math.max(.01,depth[i]);
   tile[m+CELLS]=byte(qx[i]/d)|byte(qz[i]/d)<<8;
  });
  if(!differs){if(old)world.remove(key);return}
  if(!sound(old)||tile.some((v,m)=>v!==old[m]))world.set(key,tile);
 });
}
// Lay saved tiles over the original river. Returns how many were found.
export function readWater(world,x0,z0,size,water){
 const {depth,qx,qz}=water;
 let found=0;
 each(x0,z0,size,(key,pairs)=>{
  const tile=world.get(key);
  if(!sound(tile))return;
  found++;
  pairs((i,m)=>{
   const pace=tile[m+CELLS];
   depth[i]=tile[m]/1000;
   qx[i]=((pace&255)-128)/PACE*depth[i];qz[i]=((pace>>8)-128)/PACE*depth[i];
  });
 });
 return found;
}
