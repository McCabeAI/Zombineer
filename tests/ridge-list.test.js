import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld} from '../src/world-save.js';
import {createTown} from '../src/town.js';
import {campPeople} from '../src/camp-people.js';
import {siteKeys,treeCrew} from '../src/tree-crew.js';
import {createWorksite} from '../src/worksite.js';
import {paint,planDig} from '../src/earthwork.js';
import {memory} from './memory-store.js';

// The list with the real Iron Ridge crew.
async function open(tool){
 const ridge=createWorksite(Promise.resolve(memory()));await ridge.ready;
 const world=createWorld(memory());await world.load([...siteKeys(),'work/town']);
 const crew=treeCrew(world),town=createTown(world,campPeople(crew),ridge);
 const cells=new Map();paint(cells,{x:-2,z:6},{x:2,z:6},ridge.soil.step);
 const plan=planDig(ridge.soil,cells,3,null,tool);
 const run=s=>{for(let i=0;i<s*4;i++){town.advance(.25);ridge.tick(.25)}};
 return {ridge,town,plan,run};
}
const row=town=>town.view().list.find(r=>r.id==='ground');

test('nobody digs until the list sends somebody, and spare people join in',async()=>{
 const {ridge,town,plan,run}=await open('shovels');
 assert.equal(plan.error,undefined);ridge.begin(plan);assert(ridge.plan.crew.most>1);
 run(20);assert.equal(row(town).people.length,0);assert.equal(ridge.people,0);assert.equal(ridge.job.moved,0);
 for(const id of ['wood','garden','water','fix'])town.drop(id);
 const all=Math.min(6,ridge.plan.crew.most);
 assert.equal(row(town).people.length,all);
 run(150);assert.equal(ridge.people,all);assert(ridge.job.moved>0);
 // Everyone called back: the dig stops where it is.
 while(row(town)?.people.length>1)town.fewer('ground');
 run(20);assert.equal(ridge.people,1);
});

test('no operator stands at a machine before somebody is sent',async()=>{
 const {ridge,town,plan,run}=await open('all');
 assert.equal(plan.error,undefined);ridge.begin(plan);run(40);
 assert.equal(ridge.job.moved,0);assert.equal(ridge.present,0);
 const {moves}=town.more('ground');assert.equal(moves.length,1);
 for(let i=0;i<120&&!ridge.job.moved;i++)run(1);
 assert.equal(ridge.present,1);assert(ridge.job.moved>0&&!ridge.job.done);
 town.drop('ground');run(30);assert(!ridge.job.done);const {moved}=ridge.job;run(60);
 assert.equal(ridge.job.moved,moved,'the machine stands still with nobody in it');
});
