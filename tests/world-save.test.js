import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld,openStorage,tileKey} from '../src/world-save.js';
import {memory} from './memory-store.js';

const sum=a=>a.reduce((s,v)=>s+v,0);

test('only changed tiles are stored, across negative coordinates, and every foot depth is exact',async()=>{
 const store=memory(),w=createWorld(store),n=81,x0=-135936,z0=-116000;
 const cut=new Float64Array(n*n),fill=new Float64Array(n*n);
 [1,2,3,5,7].forEach((ft,i)=>{cut[i]=ft*.3048});
 w.writeGround(x0,z0,n,cut,fill);await w.flush();
 assert.equal(store.disk.size,1);
 const again=createWorld(store);await again.load(again.groundKeys(x0,z0,n));
 const back=again.readGround(x0,z0,n);
 [1,2,3,5,7].forEach((ft,i)=>assert(Math.abs(back.cut[i]-ft*.3048)<1e-12));
 // The same ground is visible from a different window on the grid.
 assert.equal(again.readGround(x0-3,z0,n).cut[3],back.cut[0]);
});

test('a pile keeps its weight through repeated saves and unchanged tiles are not rewritten',async()=>{
 const store=memory(),n=81,cut=new Float64Array(n*n);
 let fill=Float64Array.from({length:n*n},(_,i)=>i%7?Math.abs(Math.sin(i))*1.7:0);
 const before=sum(fill);
 for(let i=0;i<5;i++){
  const w=createWorld(store);await w.load(w.groundKeys(-40,-40,n));
  w.writeGround(-40,-40,n,cut,fill);await w.flush();
  fill=w.readGround(-40,-40,n).fill;
 }
 assert(Math.abs(sum(fill)-before)<1e-4);
 assert.equal(store.writes.length,1);
});

test('ground and job land in one write, and flattened ground leaves nothing behind',async()=>{
 const store=memory(),w=createWorld(store),n=10,a=new Float64Array(100).fill(1),zero=new Float64Array(100);
 w.writeGround(0,0,n,a,zero);w.set('work/x',{moved:3});await w.flush();
 assert.deepEqual(store.writes,[[tileKey(0,0),'work/x']]);
 w.writeGround(0,0,n,zero,zero);w.remove('work/x');await w.flush();
 assert.equal(store.disk.size,0);
});

test('a refused write keeps the game running and reports that saving is off',async()=>{
 const w=createWorld({read:async k=>k.map(()=>undefined),write:async()=>{throw Error('full')}});
 w.set('work/x',1);await w.flush();
 assert(w.failed);assert.equal(w.get('work/x'),1);
 w.set('work/x',2);assert.equal(w.get('work/x'),2);
});

test('a damaged tile is reported, then can be cleared',async()=>{
 const store=memory(new Map([[tileKey(0,0),'junk']])),w=createWorld(store);
 await w.load([tileKey(0,0)]);
 assert.throws(()=>w.readGround(0,0,5));
 w.clearGround(0,0,5);await w.flush();
 assert.equal(w.readGround(0,0,5),null);assert.equal(store.disk.size,0);
});

test('a change that lands just as a save finishes is still written',async()=>{
 for(let hops=0;hops<12;hops++){
  const disk=memory(),w=createWorld(disk);
  w.set('work/a',{n:1});
  // Step a few turns of the promise queue past the end of the write.
  const write=disk.write.bind(disk);let late;
  disk.write=async b=>{await write(b);late??=(async()=>{for(let i=0;i<hops;i++)await null;w.set('work/b',{n:2})})()};
  await w.flush();await late;await w.flush();
  assert(disk.disk.has('work/b'),'lost after '+hops+' hops');
 }
});

test('a wide view asks the save only for squares that are there, and gets every one',async()=>{
 const disk=new Map([['ground/3,4','a'],['ground/90,1','b'],['elsewhere','c']]);let gets=0;
 const factory={open(){
  const ask={};setTimeout(()=>{ask.result={transaction(){
   const tx={};let open=0;const give=result=>{const r={};open++;setTimeout(()=>{r.result=result;r.onsuccess?.();if(!--open)tx.oncomplete()});return r};
   tx.objectStore=()=>({get:k=>{gets++;return give(disk.get(k))},getAllKeys:()=>give([...disk.keys()])});return tx;
  }};ask.onsuccess()});return ask;
 }};
 const {read}=await openStorage(factory),keys=[];for(let i=0;i<100;i++)for(let j=0;j<10;j++)keys.push(tileKey(i,j));
 const out=await read(keys);assert.equal(out.length,1000);assert.equal(gets,2);
 assert.equal(out[keys.indexOf('ground/3,4')],'a');assert.equal(out[keys.indexOf('ground/90,1')],'b');assert.equal(out[0],undefined);
 assert.deepEqual(await read(['ground/3,4','ground/5,5']),['a',undefined]);
});

test('a hosting page can offer a store when the database is refused or silent',async()=>{
 const store=memory(),refused={open(){throw Error('blocked')}},silent={open:()=>({})};
 const failing={open(){const ask={};setTimeout(()=>ask.onerror());return ask}};
 try{
  for(const offer of [store,Promise.resolve(store),()=>store,async()=>store]){
   globalThis.zombineerHost={storage:offer};
   for(const factory of [refused,failing])assert.equal(await openStorage(factory),store);
  }
  assert.equal(await openStorage(silent,20),store);
  for(const offer of [undefined,null,()=>null,()=>{throw Error('no')},()=>Promise.reject(Error('no'))]){
   globalThis.zombineerHost={storage:offer};
   assert.equal(await openStorage(refused),null);
  }
 }finally{delete globalThis.zombineerHost}
});

test('a working database comes before the store a page offers',async()=>{
 const factory={open(){const ask={};setTimeout(()=>{ask.result={};ask.onsuccess()});return ask}};
 let asked=0;globalThis.zombineerHost={storage:()=>{asked++;return memory()}};
 try{assert.equal(typeof (await openStorage(factory)).read,'function');assert.equal(asked,0)}
 finally{delete globalThis.zombineerHost}
});
