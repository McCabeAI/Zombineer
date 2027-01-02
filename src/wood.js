// Trees taken down away from Camp, and the logs that came of them. A tree that
// is gone stays gone, and its log lies in a stack until somebody fetches it.
// The map still makes the tree. Everybody who asks what stands there reads
// `actors.gone`, so one rule holds for views, walls and machines.
import {actors} from './driver.js';
import {regionChunk} from './wilds.js';
import {TILE} from './valley.js';
import {NODE,TILE_NODES} from './world-save.js';
import {fellable} from './crew-trees.js';
import {stacked} from './crew-art.js';

const {floor,hypot,max}=Math,SPAN=NODE*TILE_NODES,ok=Number.isFinite;
export const TREES=new Set(['tree','pine','fir']);
// As wide as crews and machines have to take the foot of one.
export const girth=p=>(p.type==='tree'?.48:1.15)*p.scale;
// How many logs go on one stack, in rows of six.
export const STACK=15,ROW=6,PILE={w:1.5,d:1.25};
// One tree makes one log, as it does for Camp's woodcutters. A stand-in.
export const weigh=p=>60*p.scale*p.scale;
const id=p=>p.x+','+p.z,tile=p=>floor(p.x/SPAN)+','+floor(p.z/SPAN);
const camp=new Set(fellable.map(([x,z])=>x+','+z));
// Trees people may take down for a job. Camp's woodcutters keep their own.
export const loose=p=>TREES.has(p.type)&&!camp.has(id(p));
// Everything of that kind that still stands within reach of a place.
export function treesNear(x,z,r){
 const out=[];
 for(let i=floor((x-r)/TILE);i<=floor((x+r)/TILE);i++)for(let j=floor((z-r)/TILE);j<=floor((z+r)/TILE);j++)
  for(const p of regionChunk(i,j))if(loose(p)&&hypot(p.x-x,p.z-z)<=r&&!actors.gone?.(p)&&!actors.cut?.(p))out.push(p);
 return out;
}

// Planning asks what a place would be like with some trees gone. That holds
// only while the planning itself runs, never for the game in between.
let assumed=null,tag='';
export const assuming=()=>tag;
export const only=trees=>{const set=new Set(trees.map(id));return {gone:p=>set.has(id(p)),tag:'#'+[...set].sort().join(';')}};
export const all={gone:()=>true,tag:'#all'};
export function suppose(what,use){const was=[assumed,tag];assumed=what.gone;tag=what.tag;try{return use()}finally{[assumed,tag]=was}}
// The same for work done in small pieces.
export function* supposing(what,work){for(;;){const {done,value}=suppose(what,()=>work.next());if(done)return value;yield value}}

export function createWood(world){
 const felled=new Map(),piles=[];
 const wood={version:0,felled,piles,keys,adopt,fell,put,take,has:p=>felled.has(id(p)),parts:[]};
 actors.gone=p=>TREES.has(p.type)&&(felled.has(id(p))||!!assumed&&loose(p)&&assumed(p));
 const changed=()=>{
  wood.version++;
  actors.stacks=wood.parts=piles.flatMap(p=>[{type:'skids',variant:0,x:p.x,z:p.z,yaw:p.yaw,scale:1},...Array.from({length:p.count},(_,n)=>stacked(p,n,ROW))]);
 };
 changed();
 return wood;
 // The trees and stacks that go with these squares of ground.
 function keys(ground){return ground.flatMap(k=>{const t=k.slice(k.indexOf('/')+1);return ['felled/'+t,'logs/'+t]})}
 function adopt(list){
  let any=false;
  for(const k of list){
   const r=world().get(k);if(!Array.isArray(r))continue;
   if(k.startsWith('felled/'))for(const p of r)if(p&&TREES.has(p.type)&&ok(p.x)&&ok(p.z)&&!felled.has(id(p))){felled.set(id(p),p);any=true}
   if(k.startsWith('logs/'))for(const p of r)if(p&&[p.x,p.z,p.yaw].every(ok)&&Number.isInteger(p.count)&&p.count>0&&!piles.some(q=>q.x===p.x&&q.z===p.z)){piles.push({...p});any=true}
  }
  if(any)changed();return any;
 }
 function write(k,list){if(world().failed)return;if(list.length)world().set(k,list);else if(world().get(k)!==undefined)world().remove(k)}
 function fell({type,x,z,scale}){
  const p={type,x,z,scale};if(felled.has(id(p)))return;
  felled.set(id(p),p);write('felled/'+tile(p),[...felled.values()].filter(q=>tile(q)===tile(p)));changed();
 }
 function store(p){write('logs/'+tile(p),piles.filter(q=>tile(q)===tile(p)).map(({x,z,yaw,count})=>({x,z,yaw,count})))}
 function put(at){
  let p=piles.find(q=>q.x===at.x&&q.z===at.z);if(!p)piles.push(p={x:at.x,z:at.z,yaw:at.yaw??0,count:0});
  p.count++;store(p);changed();
 }
 function take(p,n){
  p.count=max(0,p.count-n);if(!p.count)piles.splice(piles.indexOf(p),1);store(p);changed();
 }
}
