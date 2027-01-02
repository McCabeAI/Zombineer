import test from 'node:test';
import assert from 'node:assert/strict';
import {modelStore} from '../src/model-store.js';

// Every model takes two milliseconds here.
function shop(all=[]){
 let time=0;const made=[];
 return {made,store:modelStore((name,l,v)=>{time+=2;made.push(name+l+v);return {name,l}},{all,now:()=>time})};
}
test('the first view waits for the right models, later ones show a stand-in',()=>{
 const {store,made}=shop();store.begin(true);
 for(const n of 'abcdef')assert.equal(store.pick(n,1,0).l,1);
 store.begin();
 const got=[...'abcdef'].map(n=>store.pick(n,0,0).l);
 assert.deepEqual(got,[0,0,1,1,1,1]);assert.equal(made.length,8);
 // Two a frame, and only then is the view laid out again.
 assert.equal(store.tend(),false);assert.equal(store.tend(),true);assert.equal(store.busy,false);
 store.begin();for(const n of 'abcdef')assert.equal(store.pick(n,0,0).l,0);
 assert.equal(store.tend(),false);
});
test('something never seen before shows its simplest version, and is not forgotten',()=>{
 const {store}=shop();store.begin();store.get('x',0,0);store.get('x',1,0);
 assert.equal(store.pick('new',0,3).l,2);assert(store.busy);
 while(!store.tend());store.begin();assert.equal(store.pick('new',0,3).l,0);
});
test('a new view drops what the old one still wanted, and idle time builds the simple ones',()=>{
 const all=[['p',0],['q',0],['r',1]],{store,made}=shop(all);store.begin();store.get('a',2,0);store.get('b',2,0);
 store.pick('a',0,0);store.begin();store.get('z',2,0);store.get('z',1,0);
 for(let i=0;i<9;i++)assert.equal(store.tend(),false);
 assert(!made.includes('a00'));assert(all.every(([n,v])=>made.includes(n+2+v)));assert.equal(store.busy,false);
});
