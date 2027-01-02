// The town's work list, as plain data. It holds the jobs in the player's
// order, who lives here and how full each store is, and keeps sending people
// where src/roster.js says they are needed. Jobs themselves are done by the
// crews: Camp's in tree-crew.js, Iron Ridge's in worksite.js.
import {assign,band} from './roster.js';
import {TRIP} from './camp-ways.js';

// Placeholders, every one. Who lives here, what they are good at, how fast
// stores run down and how long a trip takes are all undecided.
export const residents=[
 {id:'ray',name:'Ray',role:'Mechanic',skills:{repair:9,labor:5,home:3}},
 {id:'june',name:'June',role:'Laborer',skills:{labor:9,repair:3,home:3}},
 {id:'walt',name:'Walt',role:'Laborer',skills:{labor:8,repair:4,home:2}},
 {id:'rosa',name:'Rosa',role:'Provider',skills:{home:9,labor:4,repair:2}},
 {id:'dana',name:'Dana',role:'Soldier',skills:{labor:6,home:3,repair:3}},
 {id:'ellis',name:'Ellis',role:'Medic',skills:{home:5,labor:2,repair:2}}];
export const RATES={full:40,woodEvery:150,water:.11,food:.05,trip:TRIP.walk,ride:TRIP.ride,
 // What one turn at a job adds: a bucket of water, a row of the garden.
 bucket:6,row:3,repair:150};
// Kevin's default for wood: three people at 20%, one at 80%.
export const jobs={
 fix:{name:'Fix the pickup',skill:'repair',site:'camp',fewest:1,room:2},
 wood:{name:'Cut wood',skill:'labor',site:'camp',store:'wood',room:6,levels:{low:20,high:80,people:[3,2,1]}},
 water:{name:'Fetch water',skill:'home',site:'camp',store:'water',room:2,levels:{low:20,high:80,people:[2,1,1]}},
 garden:{name:'Tend the garden',skill:'labor',site:'camp',store:'food',room:3,levels:{low:20,high:80,people:[2,1,1]}},
 ground:{name:'Shape the ground',skill:'labor',site:'ridge',fewest:1,room:6},
 // Only when it was left somewhere with nobody to drive it.
 fetch:{name:'Bring the pickup home',skill:'repair',site:'ridge',fewest:1,room:1}};
const KEY='work/town',clone=structuredClone,clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),whole=Number.isInteger;

export function createTown(world,camp,ridge,rates=RATES){
 const fresh=()=>({v:1,clock:0,pickup:'camp',order:['fix','wood','water','garden'],stores:{water:45,food:60},fixed:0,
  // limit is how many people the player wants on a one-off job. null leaves it
  // to whoever is free.
  jobs:Object.fromEntries(Object.entries(jobs).map(([id,j])=>[id,{on:id!=='ground'&&id!=='fetch',...id==='fetch'&&{done:true},limit:null,band:1,asked:false,...j.levels&&{levels:clone(j.levels)}}])),
  people:residents.map(({id})=>({id,job:null,site:'camp',trip:0,to:null}))});
 let saved=world.get(KEY);
 // Older saves know nothing of fetching it.
 if(saved?.jobs&&!saved.jobs.fetch)saved={...saved,jobs:{...saved.jobs,fetch:fresh().jobs.fetch}};
 let state=sound(saved)?clone(saved):fresh(),due=1,digging=null,changes=0;
 // A dig that was already on the books when the game closed.
 // Told apart by its plan, because the crew swaps the job itself for another
 // whenever people come or go.
 const dig=()=>ridge.plan??ridge.job;
 if(state.digging&&ridge.job)digging=dig();
 const who=id=>residents.find(r=>r.id===id),entry=id=>state.jobs[id];
 const level=id=>jobs[id].store==='wood'?camp.logs/rates.full*100:state.stores[jobs[id].store];
 const full=id=>!!jobs[id].store&&entry(id).band===3;
 // Nothing left to cut, or already mended.
 const spent=id=>id==='wood'&&!camp.most&&!camp.held;
 const trapped=()=>state.pickup==='ridge'&&!!ridge.pickup?.trapped;
 const need=id=>{const j=entry(id);return full(id)||id==='fetch'&&trapped()||spent(id)?0:jobs[id].store?j.levels.people[j.band]:id==='ground'?clamp((ridge.job?.plan??ridge.plan)?.crew?.fewest??1,1,jobs.ground.room):1};
 const live=()=>state.order.filter(id=>entry(id).on&&need(id)>0);
 const useful=()=>{const c=(ridge.job?.plan??ridge.plan)?.crew;return clamp(c?.most??c?.workers??1,1,jobs.ground.room)};
 const ask=id=>{
  const {skill,site,store,room}=jobs[id],{limit}=entry(id),n=need(id);
  // A level says exactly how many. Anything else takes spare hands.
  const most=store?n:limit??(id==='ground'?useful():room);
  return {id,skill,site,want:limit??n,most};
 };
 const asks=()=>live().map(ask);
 // How far somebody is from a job, in points of skill. See roster.js.
 const far=(p,id)=>{
  const {site}=jobs[id];
  if(p.site==='road'&&!p.near){const all=p.rode?rates.ride:rates.trip;return 2*(p.to===site?p.trip:all-p.trip)/all}
  return p.site!==site?2:site==='camp'?Math.min(1.5,(camp.metres?.(p.id,id)??0)/30):0;
 };
 const folk=()=>state.people.map(p=>({...who(p.id),...p,far:Object.fromEntries(Object.keys(jobs).map(id=>[id,far(p,id)]))}));
 // A one-off job close to the end is left to whoever is finishing it.
 const nearly=id=>(id==='fix'?state.fixed/rates.repair:id==='ground'?ridge.job?.progress??(ridge.job?.moved??0)/(ridge.plan?.kg??Infinity):0)>=.8;
 const on=id=>state.people.filter(p=>p.job===id);

 function sound(s){
  const ids=Object.keys(jobs);
  return s?.v===1&&Number.isFinite(s.clock)&&Array.isArray(s.order)&&s.order.every(id=>ids.includes(id))&&new Set(s.order).size===s.order.length&&
   ['water','food'].every(k=>Number.isFinite(s.stores?.[k]))&&Number.isFinite(s.fixed)&&
   ids.every(id=>{const j=s.jobs?.[id];return j&&typeof j.on==='boolean'&&whole(j.band)&&j.band>=0&&j.band<4&&(j.limit===null||whole(j.limit)&&j.limit>0)&&
    (!jobs[id].levels||Number.isFinite(j.levels?.low)&&Number.isFinite(j.levels?.high)&&j.levels.people?.length===3&&j.levels.people.every(n=>whole(n)&&n>0))})&&
   Array.isArray(s.people)&&s.people.length===residents.length&&residents.every(r=>{const p=s.people.find(q=>q.id===r.id);
    return p&&['camp','road','ridge'].includes(p.site)&&Number.isFinite(p.trip)&&(p.job===null||ids.includes(p.job))});
 }
 const save=()=>{if(ridge.pickup)state.yard=ridge.pickup.save;world.set(KEY,clone(state))};

 // Work out who goes where. Called whenever anything that matters changes.
 function settle(){
  for(const id of Object.keys(jobs))if(jobs[id].store){
   const j=entry(id);j.band=band(level(id),j.band,j.levels);
  }
  let now=assign(asks(),folk()),moved=false;
  // A job that gave up its last person to another comes back in its old place
  // once somebody has nothing to do, or is only lending a hand.
  for(const id of state.order){
   const j=entry(id);if(!j.back||j.on||!need(id)||id==='ground'&&!(ridge.job&&!ridge.job.done))continue;
   const needed=asks().reduce((n,{id,want})=>n+Math.min(want,[...now.values()].filter(o=>o===id).length),0);
   if(needed>=state.people.length)break;
   Object.assign(j,{on:true,back:false});changes++;now=assign(asks(),folk());
  }
  for(const p of state.people)if(p.job!==now.get(p.id)){p.job=now.get(p.id);moved=true}
  if(moved)changes++;
  return moved;
 }
 const first=()=>entry('ground').on&&(!entry('wood').on||state.order.indexOf('ground')<state.order.indexOf('wood'));
 // Turn the decision into orders. Everyone finishes what is in their hands.
 function send(){
  const {people}=state,at=p=>p.job?jobs[p.job].site:'camp';
  // Whichever job is higher on the list has first call on the pickup.
  camp.lend?.(first()&&ridge.drives!==false,ridge.drives===false);
  for(const p of people){
   // Nobody sets off before it is known whether the pickup can get there.
   if(p.site==='camp'&&at(p)==='ridge'&&ridge.drives!==null)camp.leave(p.id);
   // Somebody in the pickup finishes the trip. On foot they turn round.
   if(p.site==='road'&&!p.rode&&p.to!==at(p)){p.to=at(p);p.trip=Math.max(1,trip(p)-p.trip);ridge.pickup?.recall?.(p.id,p.to==='ridge')}
  }
  const local=people.filter(p=>p.site==='camp'&&at(p)==='camp');
  camp.staff(local.filter(p=>p.job==='wood').map(p=>p.id));
  for(const p of local)if(p.job!=='wood')camp.errand(p.id,p.job);
  if(ridge.job&&!ridge.job.done)ridge.staff(people.filter(p=>p.site==='ridge'&&p.job==='ground'&&!stray(p)).length);
 }
 // How long the walk to the dig takes, and somebody getting there.
 const trip=p=>(p?.job==='fetch'?ridge.pickup.trip:ridge.trip)??rates.trip;
 const arrive=p=>{const own=p.job==='fetch';if(own)ridge.pickup.fetch(p.id);else ridge.pickup?.enter(p.id);Object.assign(p,{site:'ridge',trip:0,at:own?'pickup':ridge.place})};
 // Still at the last dig, and the work is now somewhere else.
 const stray=p=>p.site==='ridge'&&p.at!==undefined&&p.at!==ridge.place;
 // A crew reports something at the moment it happens.
 function heard({kind,id,ids,stop,rode}){
  const p=state.people.find(q=>q.id===id);
  if(kind==='gone'&&p){Object.assign(p,{site:'road',to:'ridge',rode:!!rode,trip:rode?rates.ride:trip(p)});if(rode)state.pickup='road';else if(p.trip<=0)arrive(p)}
  // At Iron Ridge people get out one by one. Going home they are off once
  // everybody is in and the pickup is out of sight.
  if(kind==='here'&&p){Object.assign(p,{site:'ridge',trip:0,near:false,rode:false,at:ridge.place});state.pickup='ridge'}
  if(kind==='on foot'&&p)Object.assign(p,{near:false,rode:false,trip:rates.trip});
  // There turned out to be no way in for the pickup.
  if(kind==='turned back'){state.pickup='road';for(const q of state.people)if(ids.includes(q.id))Object.assign(q,{to:'camp',near:false,rode:true,trip:rates.ride})}
  if(kind==='set off'){state.pickup='road';for(const q of state.people)if(ids.includes(q.id))Object.assign(q,{near:false,trip:rates.ride})}
  if(kind==='errand'){
   // Someone good at it gets about twice as much done.
   const {stores}=state,best=what=>.5+.5*good(p,what)/9;
   if(stop==='pour')stores.water=Math.min(100,stores.water+rates.bucket*best('water'));
   if(stop==='row')stores.food=Math.min(100,stores.food+rates.row*best('garden'));
   if(stop==='mend'&&entry('fix').on){
    state.fixed+=5*best('fix');
    if(state.fixed>=rates.repair){finish('fix');camp.equip(true)}
   }
  }
  if(settle())changes++;
  // The crew saves the moment the pickup leaves, so the town has to as well.
  send();save();
 }
 function finish(id){off(id);entry(id).done=true;state.order=state.order.filter(o=>o!==id);changes++}
 // A job the player has asked for goes on top of the list.
 function watchRidge(){
  const {job}=ridge,busy=!!job&&!job.done;
  if(busy&&digging!==dig()){
   digging=dig();state.digging=true;
   Object.assign(entry('ground'),{on:true,done:false,limit:null,asked:true});state.order=['ground',...state.order.filter(o=>o!=='ground')];
   changes++;settle();send();save();
  }
  if(!busy&&state.digging){digging=null;state.digging=false;finish('ground');settle();send();save()}
 }
 // A pickup nobody is with goes on the list, and comes off once it is on its way
 // or in use again.
 function watchPickup(){
  const j=entry('fetch'),{pickup}=ridge;if(!pickup?.fetch)return;
  const busy=pickup.ours&&(entry('ground').on&&!!ridge.job&&!ridge.job.done||state.people.some(p=>p.site==='ridge'&&p.at!=='pickup'));
  const left=state.pickup==='ridge'&&(trapped()||!busy&&(pickup.alone||!j.done));
  if(left&&j.done){Object.assign(j,{on:true,done:false,limit:null});state.order.push('fetch');changes++}
  else if(!left&&!j.done)finish('fetch');
 }
 function second(){
  state.clock=Math.round(state.clock+1);
  state.stores.water=Math.max(0,state.stores.water-rates.water);
  state.stores.food=Math.max(0,state.stores.food-rates.food);
  if(state.clock%rates.woodEvery===0)camp.spend(1);
  const riding=[];
  // Getting in or out takes a minute or two at most. Whoever is still at it
  // long after that gives up and walks, so no job ever waits on a ride.
  for(const p of state.people){
   if(!p.near){delete p.held;continue}
   if((p.held=(p.held??0)+1)<240||!ridge.pickup?.drop)continue;
   console.warn('Gave up on the pickup',p.id,ridge.pickup.phase);ridge.pickup.drop(p.id);delete p.held;
   Object.assign(p,{near:false,rode:false,trip:trip()});
  }
  // Whoever drives the excavator over keeps the pace of the dig.
  const driver=p=>ridge.fetching&&p.to==='ridge'&&!p.rode;
  for(const p of state.people)if(p.site==='road'&&!p.near&&(p.trip-=driver(p)?ridge.hurry??1:1,driver(p)&&(ridge.left=Math.max(0,p.trip)),p.trip<=0)){
   if(p.to==='ridge'&&p.rode&&ridge.pickup){p.near=true;p.trip=0;riding.push(p.id)}
   else if(p.to==='ridge'){arrive(p);if(p.rode)state.pickup='ridge';p.rode=false}
   else if(!p.rode&&camp.arrive(p.id)){p.site='camp';p.trip=0}else p.trip=p.rode?0:1;
  }
  if(riding.length)ridge.pickup.arrive(riding);
  // Everyone in the pickup comes in together, once the way is clear.
  const back=state.people.filter(p=>p.site==='road'&&p.rode&&!p.near&&p.to==='camp'&&p.trip<=0);
  if(back.length&&camp.giveBack(back.map(p=>p.id))){for(const p of back)Object.assign(p,{site:'camp',trip:0,rode:false});state.pickup='camp'}
  // The pickup takes them home first. Without it they walk straight over.
  for(const p of state.people)if(stray(p)){
   const own=p.at==='pickup',rides=ridge.desert(p.at,p.id,state.pickup==='ridge');
   Object.assign(p,{site:'road',to:rides||own?'camp':'ridge',rode:rides,near:rides,trip:rides?rates.ride:Math.max(1,own?ridge.pickup.trip:trip()),at:undefined});
  }
  // People called away from Iron Ridge set off once they are clear of the work.
  const staying=state.people.filter(p=>p.site==='ridge'&&p.job==='ground').length,present=ridge.job?ridge.tied??(ridge.job.done?0:ridge.present):0;
  const going=state.people.filter(p=>p.site==='ridge'&&p.job!=='ground');
  const ready=going.slice(0,Math.max(0,going.length-Math.max(0,present-staying)));
  // When everybody is leaving they wait for each other, and go together.
  // With others still at work, they give it a moment in case more are coming.
  const same=going.map(p=>p.id).join();if(same!==state.going){state.going=same;state.since=state.clock}
  const hold=state.pickup==='ridge'&&!trapped()&&(staying?state.clock-state.since<8:ready.length<going.length),off=hold?[]:ready;
  // The pickup goes home with the last of them, or sooner if wood is
  // higher on the list and needs it.
  const rode=off.length>0&&state.pickup==='ridge'&&(on('wood').length>0&&!first()||!state.people.some(p=>p.site==='ridge'&&!off.includes(p)));
  if(rode&&!ridge.leave)state.pickup='road';
  for(const p of off){
   const near=rode&&!!ridge.leave,rides=ridge.leave?ridge.leave(p.id,rode):rode;
   Object.assign(p,{site:'road',to:'camp',rode:rides,near:near&&rides,trip:rides?rates.ride:Math.max(ridge.near??1,trip())});
  }
  watchRidge();watchPickup();settle();send();save();
 }
 // Every second falls at the same moment of the town's clock however the
 // time is cut up, so time away gives the same result as time watched.
 function advance(dt){
  watchRidge();
  while(dt>1e-9){
   const t=Math.min(dt,due);
   camp.advance(t,heard);ridge.pickup?.advance(t,heard);dt-=t;due-=t;
   if(due<1e-9){due=1;second()}
  }
 }

 // --- What the player can do -------------------------------------------------
 const snapshot=()=>clone({order:state.order,jobs:state.jobs,doing:state.people.map(p=>p.job)});
 // Make a change, and say who it moved and what it took off the list.
 // Only + and - take a job off. One that loses its people to the order of the
 // list keeps its place and waits.
 let lost=[];
 function change(act){
  const was=new Map(state.people.map(p=>[p.id,p.job])),back=snapshot();lost=[];
  if(act()===false)return null;
  settle();send();changes++;save();
  const dropped=lost.filter(id=>!entry(id).on).map(id=>({id,back:!!entry(id).back}));
  const moves=state.people.filter(p=>was.get(p.id)!==p.job).map(p=>({id:p.id,name:who(p.id).name,from:was.get(p.id),to:p.job}));
  return {moves,dropped,back};
 }
 function off(id){Object.assign(entry(id),{on:false,back:false,limit:null})}
 function number(id,n){if(jobs[id].store)entry(id).levels.people[entry(id).band]=n;else entry(id).limit=n}
 const canAdd=id=>live().includes(id)&&on(id).length<(id==='ground'?useful():jobs[id].room)&&on(id).length<state.people.length;
 // Somebody free comes first. Failing that, one comes from the lowest job with
 // more than one. With one each, the lowest job gives up its only person and
 // comes off the list, unless it is nearly done and another can spare somebody.
 // That job's loss counts, so its best person stays, and so does the distance.
 const good=(p,id)=>who(p.id).skills[jobs[id].skill]??1;
 function more(id){return change(()=>{
  if(!canAdd(id))return false;
  const others=live().filter(o=>o!==id&&on(o).length).reverse(),from=others.find(o=>on(o).length>1)??others.find(o=>!nearly(o))??others[0];
  const spare=state.people.filter(p=>!p.job),pool=spare.length?spare:on(from);
  const value=p=>good(p,id)-far(p,id)-(p.job?.7*good(p,p.job):0),p=pool.reduce((a,b)=>value(b)>value(a)?b:a);
  number(id,on(id).length+1);p.job=id;
  if(!spare.length&&!on(from).length){lost.push(from);off(from);entry(from).back=true}
 })}
 function fewer(id){return change(()=>{
  const here=on(id),n=here.length;
  if(n<2){lost.push(id);off(id);return}
  number(id,n-1);const use=p=>good(p,id)-far(p,id);here.reduce((a,b)=>use(b)<use(a)?b:a).job=null;
 })}
 // Put a job in another place on the list.
 function drag(id,to){return change(()=>{
  const list=live().filter(o=>o!==id),next=list[to];
  const rest=state.order.filter(o=>o!==id),at=next?rest.indexOf(next):list.length?rest.indexOf(list.at(-1))+1:rest.length;
  rest.splice(at,0,id);state.order=rest;
 })}
 // Test only. The pickup is mended at once.
 const mend=()=>{finish('fix');state.fixed=rates.repair;camp.equip(true);change(()=>{})};
 const drop=id=>change(()=>{lost.push(id);off(id)});
 const restore=id=>change(()=>{Object.assign(entry(id),{on:true,back:false});if(!state.order.includes(id))state.order.push(id)});
 // Change how many people a level brings, or where the level is.
 function set(id,key,n){return change(()=>{
  const {levels}=entry(id);
  if(key==='low')levels.low=clamp(n,5,levels.high-10);
  else if(key==='high')levels.high=clamp(n,levels.low+10,95);
  else levels.people[key]=clamp(n,1,jobs[id].room);
 })}
 function undo({order,jobs:old,doing}){return change(()=>{
  // Anything finished since stays finished.
  for(const id of Object.keys(old))if(entry(id).done)old[id]=entry(id);
  const mine=state.order.filter(id=>!order.includes(id));
  state.order=[...mine,...order.filter(id=>!entry(id).done)];state.jobs=clone(old);
  state.people.forEach((p,i)=>{p.job=doing[i]&&entry(doing[i]).on?doing[i]:null});
 })}

 // Somebody counts as here once they have arrived.
 const arrived=p=>p.site===jobs[p.job]?.site&&(p.site==='ridge'||!camp.busyElsewhere?.(p.id,p.job));
 // Everything the screen shows.
 function view(){
  const list=live(),row=id=>({id,name:jobs[id].name,site:jobs[id].site,asked:entry(id).asked,store:jobs[id].store,level:jobs[id].store?level(id):null,band:entry(id).band,
   levels:entry(id).levels,room:jobs[id].room,canAdd:canAdd(id),done:id==='fix'?state.fixed/rates.repair:null,
   people:on(id).map(p=>({id:p.id,name:who(p.id).name,role:who(p.id).role,coming:!arrived(p)}))});
  return {list:list.map(row),resting:state.order.filter(id=>entry(id).on&&!need(id)).map(id=>({...row(id),why:id==='fetch'?'It can’t get out':spent(id)&&!full(id)?'No trees left in reach':'Full'})),
   off:Object.keys(jobs).filter(id=>!entry(id).on&&!entry(id).done&&(id!=='ground'||ridge.job&&!ridge.job.done)).map(id=>({...row(id),waits:!!entry(id).back})),
   free:state.people.filter(p=>!p.job).map(p=>({id:p.id,name:who(p.id).name,role:who(p.id).role}))};
 }
 // Camp takes its people back at the spot the save left them.
 if(state.pickup==='camp')camp.reclaim?.();
 if(ridge.pickup)ridge.managed=true;
 // A job close by is done by the people already out there.
 if(ridge.sites)ridge.sites.moved=(was,is)=>{for(const p of state.people)if(p.site==='ridge'&&(p.at??'ridge')===was)p.at=is};
 camp.muster(state.people.filter(p=>p.site==='camp').map(p=>p.id));
 // And Iron Ridge has the pickup back where it stood.
 if(ridge.pickup&&(state.yard||state.pickup==='ridge'))try{
  if(state.yard)ridge.pickup.restore(state.yard);else ridge.pickup.park();
 }catch{ridge.pickup.restore({truck:null,people:[]});if(state.pickup==='ridge')ridge.pickup.park();for(const p of state.people)if(p.near)Object.assign(p,{near:false,trip:1})}
 settle();send();
 return {get state(){return state},get changes(){return changes},advance,view,more,fewer,drag,drop,restore,set,undo,mend};
}
