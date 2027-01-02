// What the player has changed, and nothing else. The original map is code,
// so untouched land never enters the save. Full notes in docs/world-save.md.
//
// ground/<tx>,<tz>  one 16 m tile of changed ground (see packed layout below)
// work/<id>         a job in progress, as plain data, at its last whole step
import {trouble} from './trouble.js';

export const NODE=.25,TILE_NODES=64;
const CELLS=TILE_NODES**2;
// A tenth of a millimetre stores every preset depth exactly and reaches
// 21 ft in either direction from the original surface.
// Firm earth built up above it is a negative cut, down to -10 ft.
const UNIT=10000,MAX=65535,HALF=32768;
const mod=(a,n)=>((a%n)+n)%n;
export const tileKey=(tx,tz)=>'ground/'+tx+','+tz;
export const nodeAt=metres=>Math.round(metres/NODE);

export function createWorld(storage=null){
 const data=new Map(),loaded=new Set(),dirty=new Set();
 let writing=null;
 const world={failed:!storage,load,get:key=>data.get(key),set,remove,readGround,writeGround,clearGround,flush,
  get settled(){return !dirty.size&&!writing}};
 // Read only the asked-for keys. A months-old world never loads at once.
 async function load(keys){
  const wanted=keys.filter(k=>!loaded.has(k));
  if(!wanted.length||!storage)return;
  try{
   const values=await storage.read(wanted);
   wanted.forEach((k,i)=>{
    if(loaded.has(k)||dirty.has(k))return;
    loaded.add(k);
    if(values[i]!==undefined)data.set(k,values[i]);
   });
  }catch(err){world.failed=true;throw err}
 }
 function set(key,value){data.set(key,value);loaded.add(key);dirty.add(key);queue()}
 function remove(key){
  if(!data.delete(key)&&loaded.has(key))return;
  loaded.add(key);dirty.add(key);queue();
 }
 // Everything changed in one turn of the game lands in one transaction, so
 // the ground can never be saved without the job that shaped it.
 function queue(){
  if(writing||!storage||world.failed)return;
  writing=Promise.resolve().then(async()=>{
   while(dirty.size){
    const batch=[...dirty].map(k=>[k,data.get(k)]);
    dirty.clear();
    await storage.write(batch);
   }
  }).catch(err=>{world.failed=true;trouble.note('Saving stopped',err)}).finally(()=>{
   writing=null;
   // A change can land after the loop ends and before this runs.
   if(dirty.size)queue();
  });
 }
 async function flush(){while(writing)await writing}

 function eachTile(x0,z0,size,use){
  for(let tz=Math.floor(z0/TILE_NODES);tz*TILE_NODES<z0+size;tz++)
   for(let tx=Math.floor(x0/TILE_NODES);tx*TILE_NODES<x0+size;tx++)use(tx,tz);
 }
 function groundKeys(x0,z0,size){
  const keys=[];eachTile(x0,z0,size,(tx,tz)=>keys.push(tileKey(tx,tz)));return keys;
 }
 world.groundKeys=groundKeys;
 // A square of nodes starting at world node x0,z0. Null means untouched.
 function readGround(x0,z0,size){
  const cut=new Float64Array(size*size),fill=new Float64Array(size*size);
  let found=false;
  eachTile(x0,z0,size,(tx,tz)=>{
   const tile=data.get(tileKey(tx,tz));
   if(!tile)return;
   if(!(tile instanceof Uint16Array)||tile.length!==CELLS*2)throw Error('Damaged ground tile');
   overlap(x0,z0,size,tx,tz,(n,m)=>{
    if(tile[m]||tile[m+CELLS])found=true;
    cut[n]=(tile[m]<<16>>16)/UNIT;fill[n]=tile[m+CELLS]/UNIT;
   });
  });
  return found?{cut,fill}:null;
 }
 // Carry each rounding remainder into the next node of loose soil, so a
 // pile weighs the same after any number of saves.
 function writeGround(x0,z0,size,cut,fill){
  const top=new Uint16Array(size*size);
  let carry=0;
  for(let n=0;n<top.length;n++)if(fill[n]>0){
   const exact=fill[n]*UNIT+carry,q=Math.max(0,Math.min(MAX,Math.round(exact)));
   top[n]=q;carry=exact-q;
  }
  eachTile(x0,z0,size,(tx,tz)=>{
   const key=tileKey(tx,tz),old=data.get(key),tile=old?old.slice():new Uint16Array(CELLS*2);
   let changed=false;
   overlap(x0,z0,size,tx,tz,(n,m)=>{
    const c=Math.max(-HALF,Math.min(HALF-1,Math.round(cut[n]*UNIT)))&MAX;
    if(tile[m]!==c||tile[m+CELLS]!==top[n]){tile[m]=c;tile[m+CELLS]=top[n];changed=true}
   });
   if(!changed)return;
   if(tile.some(v=>v))set(key,tile);else remove(key);
  });
 }
 function clearGround(x0,z0,size){
  for(const k of groundKeys(x0,z0,size))if(data.has(k)&&!(data.get(k) instanceof Uint16Array&&data.get(k).length===CELLS*2))remove(k);
  const blank=new Float64Array(size*size);
  writeGround(x0,z0,size,blank,blank);
 }
 function overlap(x0,z0,size,tx,tz,use){
  const ax=tx*TILE_NODES,az=tz*TILE_NODES;
  for(let z=Math.max(z0,az);z<Math.min(z0+size,az+TILE_NODES);z++)
   for(let x=Math.max(x0,ax);x<Math.min(x0+size,ax+TILE_NODES);x++)
    use(x-x0+(z-z0)*size,mod(x,TILE_NODES)+mod(z,TILE_NODES)*TILE_NODES);
 }
 return world;
}

// IndexedDB keeps typed arrays as they are and writes single tiles. Private
// windows and some previews refuse it. A page that hosts the game may then
// offer a store of its own as zombineerHost.storage: a promise, or a function
// returning one, of {read(keys), write(batch)} or null. Each write must be
// kept whole and in order. The game must also run with neither.
export function openStorage(factory,wait=6000){
 return openDatabase(factory,wait).then(store=>store??hosted());
}
async function hosted(){
 try{
  const offer=globalThis.zombineerHost?.storage;
  return await(typeof offer==='function'?offer():offer)??null;
 }catch{return null}
}
function openDatabase(factory,wait){
 return new Promise(resolve=>{
  // Counted in short turns, so a phone that is still busy starting the game
  // doesn't give up on its saves.
  let left=20,timer;const turn=()=>{timer=setTimeout(()=>--left>0?turn():resolve(null),wait/20)};turn();
  const done=value=>{clearTimeout(timer);resolve(value)};
  try{
   // Some previews throw on the mere mention of indexedDB.
   const ask=(factory??globalThis.indexedDB).open('zombineer-world',2);
   // Version 2 lets a cut go below zero. Version 1 tiles read the same.
   ask.onupgradeneeded=e=>{if(!e.oldVersion)ask.result.createObjectStore('world')};
   ask.onerror=()=>done(null);
   ask.onsuccess=()=>{
    const db=ask.result;
    db.onversionchange=()=>db.close();
    const finish=(tx,value)=>new Promise((yes,no)=>{
     tx.oncomplete=()=>yes(value());tx.onerror=tx.onabort=()=>no(tx.error??Error('Save refused'));
    });
    done({
     read(keys){
      const tx=db.transaction('world'),store=tx.objectStore('world');
      if(keys.length<100){const asks=keys.map(k=>store.get(k));return finish(tx,()=>asks.map(a=>a.result))}
      // A wide view asks for thousands of squares, and hardly any was ever
      // dug. Find out which are there first.
      const found=new Map(),there=store.getAllKeys();
      there.onsuccess=()=>{const have=new Set(there.result);for(const k of keys)if(have.has(k))found.set(k,store.get(k))};
      return finish(tx,()=>keys.map(k=>found.get(k)?.result));
     },
     write(batch){
      const tx=db.transaction('world','readwrite'),store=tx.objectStore('world');
      for(const [k,v] of batch)v===undefined?store.delete(k):store.put(v,k);
      return finish(tx,()=>{});
     }
    });
   };
  }catch{done(null)}
 });
}
