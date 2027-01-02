import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorld} from '../src/world-save.js';
import {createTown,jobs} from '../src/town.js';

// Crews that only keep time, so these tests are about the list alone. A turn
// at a job takes 20 seconds and is always finished before anyone moves on.
function camp(logs=0){
 const folk=new Map(),c={logs,most:200,held:0,spent:0,pickup:false,
  muster(ids){folk.clear();for(const id of ids)folk.set(id,{job:null,next:null,left:0})},
  staff(ids){for(const [id,p] of folk){if(ids.includes(id))want(p,'wood');else if(p.next==='wood'||p.job==='wood'&&p.next===undefined)want(p,null)}},
  errand(id,job){want(folk.get(id),job)},leave(id){want(folk.get(id),'leave')},
  arrive(id){folk.set(id,{job:null,next:null,left:0});return true},
  equip(on){c.pickup=on},spend(n){c.logs=Math.max(0,c.logs-n)},
  busyElsewhere:(id,job)=>folk.get(id)?.job!==job,
  doing:id=>folk.get(id)?.job,
  advance(dt,tell){
   while(dt>1e-9){
    const busy=[...folk].filter(([,p])=>p.job),t=Math.min(dt,...busy.map(([,p])=>p.left));
    for(const [,p] of busy)p.left-=t;dt-=t;
    for(const [id,p] of busy)if(p.left<1e-9){
     const {job}=p;p.left=20;p.job=null;begin(p);
     if(job==='leave'){folk.delete(id);tell({kind:'gone',id})}
     else if(job==='wood'){c.logs++;tell({kind:'stock',id})}
     else tell({kind:'errand',id,stop:{water:'pour',garden:'row',fix:'mend'}[job]});
    }
   }
  }};
 const want=(p,job)=>{p.next=job;begin(p)},begin=p=>{if(!p.job&&p.next){p.job=p.next;p.left=p.job==='leave'?8:20}};
 return c;
}
function ridge(){
 const r={job:null,present:0,log:[],staff(n){r.present=n;if(r.log.at(-1)!==n)r.log.push(n)},
  begin(most=3){r.job={done:false,plan:{crew:{most}}}},end(){r.job.done=true;r.present=0}};
 return r;
}
function open(world=createWorld(),c=camp(),r=ridge()){return {world,camp:c,ridge:r,town:createTown(world,c,r)}}
const names=(town,id)=>town.view().list.find(r=>r.id===id)?.people.map(p=>p.id).sort()??[];
const count=(town,id)=>names(town,id).length;
// Nobody is in two places, and nothing on the list is over its limit.
function sane(town){
 const v=town.view(),all=[...v.list.flatMap(r=>r.people),...v.free].map(p=>p.id);
 assert.equal(new Set(all).size,6);assert.equal(all.length,6);
 for(const r of v.list)assert(r.people.length<=jobs[r.id].room);
}

test('the first list sends the mechanic to the pickup and three people for wood',()=>{
 const {town}=open();sane(town);
 assert.deepEqual(names(town,'fix').filter(id=>id==='ray'),['ray']);
 assert.equal(count(town,'wood'),3);assert(names(town,'wood').includes('june'));
 assert(names(town,'water').includes('rosa'));
});

test('wood takes three people at 20%, two between and one from 80%',()=>{
 const seen=[];
 for(const logs of [0,8,20,31,32,39]){const {town}=open(undefined,camp(logs));seen.push(count(town,'wood'))}
 assert.deepEqual(seen,[3,3,2,2,1,1]);
 const {town}=open(undefined,camp(40));
 assert.equal(count(town,'wood'),0);assert.equal(town.view().resting[0].id,'wood','a full rack needs nobody, and keeps its place');
});

test('levels can be changed for each job',()=>{
 const {town}=open(undefined,camp(20));
 town.set('wood',1,1);assert.equal(count(town,'wood'),1);
 town.set('wood','low',50);assert.equal(count(town,'wood'),3);
 town.set('wood','low',95);assert(town.view().list.find(r=>r.id==='wood').levels.low<=70,'the lines never cross');
});

test('a job nobody is free for waits on the list until somebody is',()=>{
 const {town,ridge:r,camp:c}=open();
 r.begin();town.advance(1);
 assert.equal(town.view().list[0].id,'ground');assert.equal(count(town,'ground'),0);
 town.advance(30);assert.equal(r.present,0);
 // The rack passes 20%, so wood lets somebody go.
 c.logs=12;town.advance(1);assert.equal(count(town,'ground'),1);assert.equal(count(town,'wood'),2);
 assert.equal(r.present,0,'nobody is there before they have walked');
 town.advance(60);assert(r.present>=1);sane(town);
 r.end();town.advance(60);
 assert(!town.view().list.some(x=>x.id==='ground'));
 assert(town.state.people.every(p=>p.site==='camp'),'everyone comes home');
});

test('plus brings somebody to a waiting job at once',()=>{
 const {town,ridge:r}=open();r.begin();town.advance(1);
 const {moves}=town.more('ground');
 assert.equal(moves.length,1);assert.equal(moves[0].from,'wood');assert.equal(count(town,'ground'),1);
});

test('spare people all help dig',()=>{
 const {town,ridge:r}=open();
 for(const id of ['fix','wood','water','garden'])town.drop(id);
 assert.equal(town.view().free.length,6);
 r.begin(3);town.advance(1);assert.equal(count(town,'ground'),3);
});

test('plus says who moved and from where, and can be undone',()=>{
 const {town}=open();const before=count(town,'garden'),was=town.view();
 const {moves,dropped,back}=town.more('garden');
 assert.equal(count(town,'garden'),before+1);assert.equal(dropped.length,0);
 assert.equal(moves.length,1);assert.equal(moves[0].to,'garden');
 assert.equal(count(town,moves[0].from),was.list.find(r=>r.id===moves[0].from).people.length-1);
 town.undo(back);assert.equal(count(town,'garden'),before);sane(town);
});

test('nothing stays on the list with its last person taken away',()=>{
 const {town}=open();
 const {dropped}=town.fewer('fix');
 assert.deepEqual(count(town,'fix')?[]:dropped.length?dropped.map(d=>d.id):['fix'],['fix']);
 assert(town.view().off.some(r=>r.id==='fix'));
 assert(!town.view().list.some(r=>r.id==='fix'));
 town.restore('fix');assert(names(town,'fix').includes('ray'));
 // Keep adding until somebody's last person has to come.
 let gone=[];
 for(let i=0;i<4;i++){const r=town.more('wood');if(r)gone.push(...r.dropped.map(d=>d.id));sane(town)}
 for(const id of gone)assert(!town.view().list.some(r=>r.id===id));
 for(const r of town.view().list)assert(r.people.length>0);
});

test('minus sends one person to other work and they do not come straight back',()=>{
 const {town}=open();town.fewer('wood');
 assert.equal(count(town,'wood'),2);town.advance(5);assert.equal(count(town,'wood'),2);
});

test('dragging changes who is served first when people are short',()=>{
 const {town,ridge:r}=open();r.begin();town.advance(1);
 town.drag('garden',0);assert.equal(town.view().list[0].id,'garden');
 const last=town.view().list.at(-1).id;town.drag(last,1);assert.equal(town.view().list[1].id,last);
 sane(town);
});

test('fixing the pickup finishes the job and gives Camp the truck',()=>{
 const {town,camp:c}=open();town.advance(1200);
 assert(c.pickup);assert(!town.view().list.some(r=>r.id==='fix'));assert(!town.view().off.some(r=>r.id==='fix'));
});

test('nobody is sent back and forth over an hour',()=>{
 const {town}=open();let moves=0,was=town.state.people.map(p=>p.job);
 for(let i=0;i<3600;i++){town.advance(1);const now=town.state.people.map(p=>p.job);moves+=now.filter((j,k)=>j!==was[k]).length;was=now;if(i%60===0)sane(town)}
 assert(moves<60,moves+' changes of job in an hour');
});

test('time away gives the same town as time watched',()=>{
 const a=open(),b=open();
 a.ridge.begin();b.ridge.begin();
 for(let i=0;i<18000;i++)a.town.advance(1/30);
 b.town.advance(600);
 assert.deepEqual(a.town.state.people,b.town.state.people);assert.equal(a.camp.logs,b.camp.logs);
 for(const k of ['water','food'])assert(Math.abs(a.town.state.stores[k]-b.town.state.stores[k])<1e-6);
});

test('the list, the levels and the people come back after closing the game',()=>{
 const a=open();a.ridge.begin();a.town.advance(40);a.town.set('wood',1,1);a.town.drag('water',0);a.town.more('ground');
 const b=open(a.world,a.camp,a.ridge);
 assert.deepEqual(b.town.view().list.map(r=>[r.id,r.people.map(p=>p.id)]),a.town.view().list.map(r=>[r.id,r.people.map(p=>p.id)]));
 b.town.advance(1);assert.equal(b.town.view().list.filter(r=>r.id==='ground').length,1);
 const broken=createWorld();broken.set('work/town',{v:1,people:'?'});sane(open(broken).town);
});

test('plus leaves a job that is nearly done to finish',()=>{
 const {town,ridge:r}=open();
 // One person on each job, with the pickup at the bottom of the list.
 town.set('wood',0,1);town.set('water',1,1);town.set('garden',1,1);
 town.drag('fix',3);r.begin(1);town.advance(1);
 const pull=done=>{
  town.state.fixed=done;
  while(town.view().free.length)town.more('wood');
  const extra=()=>town.view().list.find(x=>x.people.length>1);
  let out=null;
  for(let i=0;i<8&&!out;i++){const m=town.more('wood');if(!m)break;if(m.dropped.length)out=m}
  assert(out||!extra());const from=out?.dropped[0].id;if(out)town.undo(out.back);return from;
 };
 assert.equal(pull(20),'fix');
 assert.notEqual(pull(140),'fix');
});

test('the nearer of two good laborers goes, and the other stays put',()=>{
 for(const [near,off] of [['june','walt'],['walt','june']]){
  const c=camp();c.metres=id=>id===near?4:id===off?44:30;
  const {town}=open(createWorld(),c);
  for(const id of ['fix','wood','water','garden'])town.drop(id);
  town.restore('wood');town.set('wood',0,1);
  assert.deepEqual(names(town,'wood'),[near]);
 }
});

test('a dig that changes crew keeps its place and its number',()=>{
 const {town,ridge:r}=open();r.begin(1);r.plan=r.job.plan;town.advance(1);
 town.more('ground');town.drag('ground',3);const at=()=>town.view().list.findIndex(x=>x.id==='ground'),was=at();assert(was>0);
 r.plan.crew.most=2;r.job={...r.job};town.advance(5);
 assert.equal(at(),was);assert(town.view().list[was].canAdd,'there is room for a second person now');
 town.more('ground');r.job={...r.job};town.advance(5);assert.equal(count(town,'ground'),2);assert.equal(at(),was);
});

test('a job that lost its last person to plus comes back once somebody is free',()=>{
 const c=camp(0),g=open(createWorld(),c),{town}=g,lost=new Set();
 for(let i=0;i<3;i++)for(const d of town.more('wood')?.dropped??[]){assert(d.back);lost.add(d.id)}
 assert(lost.size>1,[...lost].join());for(const id of lost)assert(town.view().off.find(r=>r.id===id).waits,id);
 const order=town.state.order.slice();
 // Closing the game doesn't make it forget.
 const again=open(g.world,c).town;assert.deepEqual(again.view().off.map(r=>[r.id,r.waits]),town.view().off.map(r=>[r.id,r.waits]));
 // Wood fills up and lets people go.
 c.logs=20;again.advance(3);for(const id of lost)assert(count(again,id)>0,id+' is back');
 assert.equal(again.view().free.length,0);assert.deepEqual(again.state.order,order);sane(again);
});
test('a job the player takes off the list stays off',()=>{
 const c=camp(0),{town}=open(createWorld(),c);town.drop('garden');town.advance(3);c.logs=40;town.advance(3);
 assert(town.view().free.length>0);assert(!town.view().off.find(r=>r.id==='garden').waits);assert.equal(count(town,'garden'),0);
 town.more('water');const last=town.fewer('water');if(!town.view().list.some(r=>r.id==='water')){town.advance(5);assert(!town.view().list.some(r=>r.id==='water'))}
});
