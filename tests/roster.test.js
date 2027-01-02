import test from 'node:test';
import assert from 'node:assert/strict';
import {assign,band} from '../src/roster.js';

const person=(id,skills,more={})=>({id,skills,job:null,site:'camp',...more});
const job=(id,skill,want=1,most=want,more={})=>({id,skill,want,most,site:'camp',...more});
const crew=()=>[person('mechanic',{repair:9,labor:5}),person('digger',{labor:9,repair:2}),person('cook',{home:9,labor:3}),person('medic',{heal:9,labor:2})];
const settle=(jobs,people)=>{const now=assign(jobs,people);return people.map(p=>({...p,job:now.get(p.id)}))};
const on=(people,id)=>people.filter(p=>p.job===id).map(p=>p.id).sort();

const given=(jobs,people)=>jobs.map(j=>[...assign(jobs,people).values()].filter(v=>v===j.id).length);

test('every job gets one person before any job gets two',()=>{
 const jobs=[job('wood','labor',3),job('dig','labor',1,4),job('fix','repair')];
 assert.deepEqual(given(jobs,crew()),[2,1,1]);
 assert.deepEqual(given(jobs,crew().slice(0,2)),[1,1,0],'the bottom of the list waits');
 assert.deepEqual(given([jobs[1]],crew()),[4],'everyone with nothing to do helps dig');
 assert.deepEqual(given([job('wood','labor',1)],crew()),[1],'nobody crowds a job that is set to one');
});

test('people go to the work that suits them, wherever it is on the list',()=>{
 const people=settle([job('dig','labor'),job('water','home'),job('fix','repair')],crew());
 assert.deepEqual(on(people,'dig'),['digger']);assert.deepEqual(on(people,'water'),['cook']);
 assert.deepEqual(on(people,'fix'),['mechanic'],'not used up on the digging above it');
 assert.equal(people.find(p=>p.id==='medic').job,null);
});

test('the order decides which work gets done when people are short',()=>{
 const two=crew().slice(0,2),a=job('fix','repair'),b=job('wood','labor'),c=job('water','home');
 assert.equal(on(settle([a,b,c],two),'water').length,0);
 assert.equal(on(settle([c,a,b],two),'wood').length,0);
});

test('nobody swaps for a small gain, or keeps changing their mind',()=>{
 const near=[person('a',{labor:6},{job:'wood'}),person('b',{labor:7},{job:'dig'})];
 const jobs=[job('wood','labor'),job('dig','labor')];
 let people=settle(jobs,near);
 assert.deepEqual(people.map(p=>p.job),['wood','dig']);
 for(let i=0;i<20;i++){const next=settle(i%2?jobs:[...jobs].reverse(),people);assert.deepEqual(next,people);people=next}
});

test('a new job takes nobody from other work, and gets the next person free',()=>{
 const wood=job('wood','labor',3),water=job('water','home'),fix=job('fix','repair');
 let people=settle([wood,water],crew());
 people=settle([fix,wood,water],people);
 assert.equal(on(people,'fix').length,0);assert.equal(on(people,'wood').length,3);
 people=settle([fix,{...wood,want:2,most:2},water],people);
 assert.equal(on(people,'fix').length,1);assert.equal(on(people,'wood').length,2);
 assert(on(people,'wood').includes('digger'),'the best stay');
});

test('people only lending a hand are free for a job that has nobody',()=>{
 const dig=job('dig','labor',1,4);let people=settle([dig],crew());
 assert.equal(on(people,'dig').length,4);
 people=settle([dig,job('fix','repair'),job('water','home')],people);
 assert.deepEqual(on(people,'fix'),['mechanic']);assert.deepEqual(on(people,'water'),['cook']);assert.equal(on(people,'dig').length,2);
});

test('stock levels have some give at each line',()=>{
 const at={low:20,high:80};let b=band(0,1,at);const seen=[b];
 for(const level of [19,21,20,22,24,22,79,80,78,80,76,99,100,95,81,80]){const next=band(level,b,at);if(next!==b)seen.push(next);b=next}
 assert.deepEqual(seen,[0,1,2,1,2,3,2]);
});

test('the nearer of two equals goes, but never ahead of somebody much better',()=>{
 const garden=[job('garden','labor')],near={garden:.1},off={garden:1.5};
 assert.deepEqual(on(settle(garden,[person('a',{labor:5},{far:off}),person('b',{labor:5},{far:near})]),'garden'),['b']);
 assert.deepEqual(on(settle(garden,[person('a',{labor:7},{far:off}),person('b',{labor:5},{far:near})]),'garden'),['a']);
 // Two equals with a job each don't cross over.
 const both=[job('garden','labor'),job('wood','labor')];
 const now=settle(both,[person('a',{labor:5},{far:{garden:.8,wood:.1}}),person('b',{labor:5},{far:{garden:.1,wood:.8}})]);
 assert.deepEqual([on(now,'garden'),on(now,'wood')],[['b'],['a']]);
});

test('when a job needs fewer, somebody still on the way turns back first',()=>{
 const wood=[job('wood','labor',1)];
 const now=settle(wood,[person('a',{labor:5},{job:'wood',far:{wood:.8}}),person('b',{labor:5},{job:'wood',far:{wood:.1}})]);
 assert.deepEqual(on(now,'wood'),['b']);
});
