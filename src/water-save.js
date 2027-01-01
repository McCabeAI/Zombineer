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
export function waterKeys(x0,z0,size){
 const keys=[];
 for(let z=0;z<size;z+=TILE_NODES)for(let x=0;x<size;x+=TILE_NODES)
  keys.push(waterKey((x0+x)/TILE_NODES,(z0+z)/TILE_NODES));
 return keys;
}
// x0, z0 and size must sit on tile edges.
function each(x0,z0,size,use){
 for(const key of waterKeys(x0,z0,size)){
  const [tx,tz]=key.slice(6).split(',').map(Number);
  use(key,tx*TILE_NODES-x0+(tz*TILE_NODES-z0)*size);
 }
}
export function writeWater(world,x0,z0,size,water,original){
 const {depth,qx,qz}=water;
 each(x0,z0,size,(key,start)=>{
  let differs=false;
  const tile=new Uint16Array(CELLS*2);
  for(let m=0;m<CELLS;m++){
   const i=start+m%TILE_NODES+(m/TILE_NODES|0)*size;
   if(Math.abs(depth[i]-original[i])>APART)differs=true;
   tile[m]=Math.min(65535,Math.round(depth[i]*1000));
   const d=Math.max(.01,depth[i]);
   tile[m+CELLS]=byte(qx[i]/d)|byte(qz[i]/d)<<8;
  }
  const old=world.get(key);
  if(!differs){if(old)world.remove(key);return}
  if(!old||tile.some((v,m)=>v!==old[m]))world.set(key,tile);
 });
}
// Lay saved tiles over the original river. Returns how many were found.
export function readWater(world,x0,z0,size,water){
 const {depth,qx,qz}=water;
 let found=0;
 each(x0,z0,size,(key,start)=>{
  const tile=world.get(key);
  if(!(tile instanceof Uint16Array)||tile.length!==CELLS*2)return;
  found++;
  for(let m=0;m<CELLS;m++){
   const i=start+m%TILE_NODES+(m/TILE_NODES|0)*size,pace=tile[m+CELLS];
   depth[i]=tile[m]/1000;
   qx[i]=((pace&255)-128)/PACE*depth[i];qz[i]=((pace>>8)-128)/PACE*depth[i];
  }
 });
 return found;
}
