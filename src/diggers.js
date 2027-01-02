import {createHand} from './crew-walk.js';
import {REACH_MAX} from './soil.js';

// People moving dirt with shovels or their bare hands, any number of them.
// Each one picks a spot nobody else is at, digs a load, carries it over, puts
// it down and stamps it firm where it has to stand steep. They can turn up or
// be called away at any time. Whoever leaves puts their load down first.
// Worksite metres.
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export const SHOVEL={load:24,dig:.78,drop:.6,stamp:1,firm:.0025},BARE={load:11.5,dig:1.04,drop:.5,stamp:1,firm:.012};
// Closer together than this and they are in each other's way.
const ELBOW=.88;
// The furthest from the middle that dirt can lie.
const OUT=REACH_MAX-.15;
// Where they come from and go back to, off to the side of the work.
export const bench=i=>({x:12+1.1*(i%4)-.55*(i>>2&1),z:11.4+1.1*(i%4)+1.15*(i>>2),yaw:-2.2});

// `task` knows the job: next(person,taken,stand) says what to do, take()
// digs, drop() puts down.
export function createDiggers(soil,{hands=false,steep=false,space=null,saved=null,inner=3.12},task){
 const kit=hands?BARE:SHOVEL,crew=[];let want=0,still=0,clock=0,gone=0,over=false;
 const people=()=>crew.map(c=>c.person);
 const others=c=>crew.filter(o=>o!==c);
 // Somewhere to stand beside a spot, clear of everyone else. Off the side of
 // a tall pile rather than on top of it.
 function stand(p,c,from=.85,to=1.5){
  let best=null,least=Infinity;
  for(let r=from;r<=to+.01;r+=.35)for(let i=0;i<12;i++){
   const a=i*Math.PI/6,q={x:p.x+r*Math.sin(a),z:p.z+r*Math.cos(a)};if(Math.hypot(q.x,q.z)<inner)continue;
   if(others(c).some(o=>gap(o.at??o.person,q)<ELBOW))continue;
   const score=gap(q,c.person)+r*.6+Math.max(0,Math.abs(soil.height(q.x,q.z))-.35)*6;
   if(score<least&&(!space||space.stands(q))){least=score;best={...q,yaw:Math.atan2(p.x-q.x,p.z-q.z)}}
  }
  return best;
 }
 const enter=(at,load=0)=>{
  const person={type:'driver',scale:1,variant:0,x:at.x,z:at.z,yaw:at.yaw??0,lift:soil.height(at.x,at.z)};
  const c={person,load,trip:null,at:null,phase:load?'loaded':'idle',time:0,tries:0,away:false,bench:bench(crew.length)};
  c.walk=createHand(()=>soil,at,space,person);crew.push(c);return c;
 };
 function go(c,p,phase){c.at=p;c.phase=phase;c.time=0;c.walk.go(p,p.yaw)}
 // Back to the side, to stand clear or go to another job.
 function away(c){c.trip=null;go(c,space?space.spot(c.bench,c.person):c.bench,'away')}
 const busy=()=>crew.filter(c=>!c.away);
 // Nothing to do for now. Step back from the work, out of the others' way.
 function aside(c){
  c.clear=true;if(!space||busy().length<2)return;
  const {person:p}=c,far=Math.hypot(p.x,p.z)||1,r=Math.max(far,7),q=space.spot({x:p.x/far*r,z:p.z/far*r,yaw:Math.atan2(-p.x,-p.z)},p);
  if(gap(q,p)>.6&&gap(q,p)<9&&(space.path?.(p,q)??null))go(c,q,'clear');
 }
 function staff(n){
  want=Math.max(0,Math.floor(n));
  // Somebody fresh off the pickup, before anybody else.
  for(let q;busy().length<want&&!over&&(q=space?.entry?.());)enter(q);
  for(const c of crew)if(c.away&&busy().length<want&&!over){c.away=false;if(c.phase==='away'||c.phase==='off')c.phase='idle'}
  while(busy().length<want&&!over){const b=bench(crew.length);enter(space?space.spot(b):b)}
  // Whoever has nothing in hand goes first.
  for(const c of [...busy()].sort((a,b)=>(a.load>0)-(b.load>0)).slice(0,Math.max(0,busy().length-want)))c.away=true;
 }
 // Find a place to put down what they are carrying.
 function deliver(c){
  let to=c.trip?.to??task.place(c.person);
  const by=p=>stand(p,c,.85,1.55)??stand(p,c,1.9,3.3);
  let q=c.lost>1?null:to&&by(to);
  // Nobody can get near that spot. Try the others, and after a while put it
  // down right here rather than stand about with it.
  if(!q){
   to=null;
   if(c.lost>1){const near=(task.spots?.()??[]).filter((p,i)=>i%5===0).sort((a,b)=>gap(a,c.person)-gap(b,c.person)).slice(0,40);if(c.lost<4)to=near.find(p=>(q=by(p)))??null}
   else to=task.place(c.person,p=>!!(q=by(p)))??null;
   if(!to)q=null;
  }
  if(!q&&(c.tries>=4||c.lost>3)&&task.spill){
   // Never further out than this piece of ground goes, or it would be lost.
   const {person:p}=c,x=p.x+.9*Math.sin(p.yaw),z=p.z+.9*Math.cos(p.yaw),r=Math.hypot(x,z)||1,k=Math.min(OUT,Math.max(inner+.1,r))/r;
   to={x:x*k,z:z*k};task.spill();c.trip={...c.trip,to,spoil:true};
   if(gap(to,p)>2&&c.lost<7){go(c,{...to,yaw:p.yaw},'carry');return true}
   c.at={x:p.x,z:p.z,yaw:p.yaw};c.phase='drop';c.time=0;return true;
  }
  if(!q)return false;
  c.trip={...c.trip,to};go(c,q,'carry');return true;
 }
 function begin(c){
  if(c.away||over)return away(c);
  const taken=others(c).map(o=>o.trip?.from).filter(Boolean);
  const trip=task.next(c.person,p=>taken.some(q=>gap(p,q)<.45),p=>stand(p,c)??stand(p,c,1.5,1.9),p=>others(c).some(o=>o.trip?.to&&gap(o.trip.to,p)<ELBOW));
  if(!trip)return false;
  c.trip=trip;c.clear=false;c.spare=0;go(c,trip.at,'go');return true;
 }
 function step(c,dt){
  const {person:p,walk}=c;c.time+=dt;
  if(c.phase==='idle'){p.variant=0;c.spare=(c.spare??0)+dt;if(c.time>c.tries*.3){c.time=0;c.tries=begin(c)===false?Math.min(4,c.tries+1):0;if(c.phase==='idle'&&c.spare>6&&!c.clear)aside(c)}return}
  if(c.phase==='loaded'){p.variant=32;if(c.time>c.tries*.3){c.time=0;c.tries=deliver(c)?0:Math.min(4,c.tries+1)}return}
  if(c.phase==='off'){p.variant=0;return}
  if(c.phase==='go'||c.phase==='carry'||c.phase==='away'||c.phase==='clear'){
   if(c.away&&(c.phase==='go'||c.phase==='clear'))return away(c);
   const was={x:p.x,z:p.z};walk.advance(dt);if(c.load)p.variant=32+Math.round(p.variant/2);
   if(gap(was,p)>.001)still=0;
   if(walk.walking){
    // Somebody is in the way and staying there. Think again.
    if(c.time>9&&gap(was,p)<.001||c.time>25){c.lost=(c.lost??0)+1;c.phase=c.load?'loaded':'idle';c.time=0;c.tries=1}
    return;
   }
   if(c.phase==='away'){c.phase='off';return}
   if(c.phase==='clear'){c.phase='idle';c.time=0;return}
   const aim=c.phase==='go'?c.trip.from:c.trip.to;
   // Nudged aside on the way, and now too far off to reach.
   if(gap(aim,p)>(c.phase==='go'?1.95:3.7)){c.lost=(c.lost??0)+1;c.phase=c.load?'loaded':'idle';c.time=0;c.tries=1;return}
   p.yaw=Math.atan2(aim.x-p.x,aim.z-p.z);c.at={x:p.x,z:p.z};c.phase=c.phase==='go'?'dig':'drop';c.time=0;return;
  }
  still=0;p.lift=soil.height(p.x,p.z);
  const t=Math.min(1,c.time/kit[c.phase]);
  if(c.phase==='dig'){
   p.variant=(hands?20:10)+Math.round(4*t);if(t<1)return;
   c.load=task.take(c.trip,kit.load);c.time=c.lost=0;
   if(c.load<=0){c.phase='idle';c.trip=null;c.tries=1;return}
   if(!deliver(c)){c.phase='loaded';c.tries=1}
   return;
  }
  if(c.phase==='drop'){
   p.variant=(hands?24:14)-Math.round(4*t);if(t<1)return;
   const kg=c.load;c.load=c.lost=0;task.drop(c.trip,kg);c.phase=steep&&!c.trip.spoil?'stamp':'idle';c.time=0;if(c.phase==='idle')c.trip=null;task.done(kg);return;
  }
  // Stamp it down underfoot, or with the back of the shovel.
  p.variant=hands?Math.round(4*Math.sin(clock*9)):10+Math.round(4*Math.abs(Math.sin(c.time*7)));
  if(t>=1){c.phase='idle';c.trip=null;c.time=0;c.tries=0}
 }
 for(const q of saved??[]){const c=enter(q,q.load);c.bench=bench(crew.length-1);if(!q.load&&q.off){c.phase='off';c.away=true}}
 return {staff,get people(){return people()},get count(){return busy().length},
  // Whoever still has to put a load down counts as here.
  get holding(){return crew.filter(c=>!c.away||c.load>0).length},
  // Dirt in people's hands. It is saved with the ground it came from.
  get load(){return crew.reduce((kg,c)=>kg+c.load,0)},
  get save(){return crew.map(({person:p,load,phase,away})=>({x:p.x,z:p.z,yaw:p.yaw,load,...(away||phase==='off')&&{off:true}}))},
  get held(){return still},  get walking(){return crew.some(c=>c.phase==='away')},get leaving(){return over},get gone(){return gone},
  // The work is over. Everyone walks back to the side.
  leave(){over=true;want=0;for(const c of crew){c.away=true;if(!c.load&&c.phase!=='off')away(c)}},
  only(n){crew.length=Math.min(crew.length,n)},
  // Somebody with nothing in hand leaves for good. Says where they stood.
  release(any=false){
   const c=crew.find(c=>(c.away||over)&&!c.load)??(over||any?crew.find(c=>!c.load)??crew[0]:null);if(!c)return null;
   crew.splice(crew.indexOf(c),1);return c.person;
  },
  advance(dt){
   clock+=dt;still+=dt;if(over)gone+=dt;
   for(const c of [...crew])step(c,dt);
   if(!busy().length)still=0;
  }};
}
