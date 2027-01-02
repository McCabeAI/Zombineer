import {createHand} from './crew-walk.js';
import {WALK as pace,STRIDE} from './pace.js';

// The two people who pack dirt that stands steeper than it would by itself,
// one thin layer at a time. They walk on, keep well out from under the bucket
// until the dirt is down, walk in to pack it, step back out before the next
// load swings over, and walk off at the end. Worksite metres.
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const PACK=1.6;
// Where they wait when there is nothing to pack, off to the side of the work.
export const bench=[{x:12,z:11.4,yaw:-2.2},{x:13.1,z:12.6,yaw:-2.2}];
// Everywhere the arm and its load pass over on the way from one place to the
// next. Nobody stands under that, however high it is.
export function sweep(a,b){
 const ya=Math.atan2(a.x,a.z),turn=wrap(Math.atan2(b.x,b.z)-ya),ra=Math.hypot(a.x,a.z),rb=Math.hypot(b.x,b.z),out=[],n=Math.max(1,Math.ceil(Math.abs(turn)/.22));
 for(let i=0;i<=n;i++){
  const t=i/n,yaw=ya+turn*t,far=Math.max(3.4,ra+(rb-ra)*t)+.7;
  for(let r=far;r>2.2;r-=1.1)out.push({x:r*Math.sin(yaw),z:r*Math.cos(yaw),r:1.7});
 }
 // Dirt falls and rolls here.
 return [...out,{x:b.x,z:b.z,r:2.7}];
}
export function createTampers(soil,plan,hands=false,space=null,machine=false,saved=false){
 // Spots to keep off while a bucket or people with shovels come through.
 let avoid=[];const safe=s=>avoid.every(q=>gap(s,q)>q.r);
 const spots=[],rest=[],dry=p=>plan.source.pits.every(q=>gap(p,q)>q.r+.3)&&!plan.cuts?.some(q=>gap(p,q)<.45);
 const wall=p=>{let d=Infinity,at;for(const q of plan.points){const g=gap(p,q);if(g<d){d=g;at=q}}return {d,at}};
 for(let x=-9.5;x<=9.5;x+=.5)for(let z=-9.5;z<=9.5;z+=.5){
  const p={x,z},r=Math.hypot(x,z);if(r<3.1||r>9.6||!dry(p))continue;
  const {d,at}=wall(p);if(d>=.7&&d<=4.6)(d<=1.15?spots:rest).push({...p,yaw:Math.atan2(at.x-x,at.z-z),far:r>Math.hypot(at.x,at.z)});
 }
 // Out from under the arm, if the far side of the wall has room.
 if(space&&machine)for(const list of [spots,rest]){const far=list.filter(s=>s.far);if(far.length>5)list.splice(0,list.length,...far)}
 // Nobody walks through the wall or a pit to get there.
 const clear=(a,b)=>{for(let n=Math.ceil(gap(a,b)/.3),i=1;i<n;i++){const p={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};if(wall(p).d<.5||!dry(p))return false}return true};
 const crew=[],people=[];let clock=0,leaving=false;
 const order=(list,to,from,other)=>list.filter(s=>safe(s)&&(!from||clear(from,s))&&(!other||gap(s,other)>1.2)&&(!space||space.room(s,from))).sort((a,b)=>gap(a,to)-gap(b,to))[0];
 const nearest=(to,from,other)=>order(spots,to,from,other);
 const start=space&&!saved?space.gang??bench:null;
 for(let i=0;i<2;i++){
  const s=nearest(plan.center,null,crew[0]?.goal)??order(rest,plan.center,null,crew[0]?.goal);if(!s)break;
  const b=start?.[i],at=b??s,person={type:'driver',scale:1,x:at.x,z:at.z,yaw:at.yaw,variant:0,lift:0};
  crew.push({person,goal:b?{...b}:s,beat:i*.5,walk:null,packed:0});people.push(person);
 }
 // They come on by the nearest way round, to somewhere clear of the work.
 const stroll=(c,to)=>{c.walk=createHand(()=>soil,c.person,space,c.person);c.walk.go(to,to.yaw)};
 function arrive(){
  crew.forEach((c,i)=>{const o=crew[1-i]?.goal,s=order(rest,plan.center,null,i?o:null)??order(spots,plan.center,null,i?o:null);if(s){c.goal=s;stroll(c,s)}});
 }
 // Moving off never brings anyone nearer to what they are avoiding.
 const off=(p,s)=>avoid.every(q=>{const was=gap(p,q);if(was>=q.r){
  for(let t=.25;t<=1;t+=.25)if(gap({x:p.x+(s.x-p.x)*t,z:p.z+(s.z-p.z)*t},q)<q.r)return false;return true}
  const d=gap(p,s)||1,k=Math.min(1,.5/d);return gap({x:p.x+(s.x-p.x)*k,z:p.z+(s.z-p.z)*k},q)>was-.02});
 let last=plan.center,usual=[];
 function follow(to,keep=usual,anyhow=false,more=[]){
  usual=keep;avoid=[...keep,...more];last=to;
  crew.forEach((c,i)=>{
   if(c.walk)return;
   const s=nearest(to,c.person,crew[1-i]?.goal);
   if(s&&off(c.person,s)&&(gap(s,to)<gap(c.goal,to)-.6||!safe(c.goal))){c.goal=s;return}
   if(!safe(c.goal)||!safe(c.person))back(c,i,anyhow);
  });
 }
 // Hemmed in: step straight back from the work.
 function back(c,i,anyhow){
  const o=crew[1-i]?.goal,q=[...spots,...rest].filter(s=>safe(s)&&(anyhow||off(c.person,s)&&clear(c.person,s))&&(!o||gap(s,o)>1)&&(!space||space.room(s))).sort((a,b)=>gap(a,c.person)-gap(b,c.person))[0];
  if(q)c.goal=q;
 }
 // Stand clear of these places. True once everyone is.
 let waited=0;
 function standClear(keep,dt){
  avoid=usual=keep;waited+=dt;let ok=true;
  crew.forEach((c,i)=>{
   c.job=false;if(c.walk){ok=false;return}
   if(!safe(c.goal))back(c,i,false);
   // No straight way out: walk round.
   if(!safe(c.goal)&&waited>1.5&&space){const s=order([...rest,...spots],c.person,null,crew[1-i]?.goal);if(s){c.goal=s;stroll(c,s);ok=false;return}}
   if(!safe(c.person))ok=false;
  });
  if(ok||waited>40)waited=0;else return false;
  return true;
 }
 // Go in and pack what has just landed. True once it is done, or when
 // nobody can get to it from here without standing under something.
 let spent=0;
 function pack(at,keep,dt){
  avoid=usual=keep;spent+=dt;let busy=false;
  crew.forEach((c,i)=>{
   if(c.walk){busy=true;return}
   if(c.packed>=PACK)return;
   if(!c.job||!safe(c.goal)){const s=nearest(at,c.person,crew[1-i]?.goal);if(s&&gap(s,at)<3.2&&off(c.person,s)){c.goal=s;c.job=true}else{
    c.job=false;const t=space&&nearest(at,null,crew[1-i]?.goal);
    // It landed somewhere else. Walk round to it.
    if(t&&gap(t,at)<3.2){c.goal=t;stroll(c,t);busy=true;return}
    if(!safe(c.goal))back(c,i,false);if(spent<1)busy=true;return}}
   busy=true;if(gap(c.person,c.goal)<.05)c.packed+=dt;
  });
  if(busy&&spent<14)return false;
  spent=0;for(const c of crew){c.packed=0;c.job=false}
  return true;
 }
 function leave(){
  if(leaving)return;leaving=true;if(!space)return;
  crew.forEach((c,i)=>{c.job=false;stroll(c,bench[i])});
 }
 let gone=0;
 function advance(dt){
  clock+=dt;if(leaving)gone+=dt;
  for(const c of crew){
   const {person:p,beat}=c;
   if(c.walk){c.walk.advance(dt);if(!c.walk.walking){c.walk=null;c.goal={x:p.x,z:p.z,yaw:c.goal.yaw}}continue}
   if(leaving)continue;
   const {goal}=c,d=gap(p,goal),go=Math.min(d,pace*dt);
   if(d>.01){
    const a=Math.atan2(goal.x-p.x,goal.z-p.z);
    // Straight there, or round whoever is in the way.
    const q=(space?[0,.6,-.6,1.2,-1.2,1.6,-1.6]:[0]).map(t=>({...p,x:p.x+Math.sin(a+t)*go,z:p.z+Math.cos(a+t)*go})).find(q=>!space||space.step(p,q));
    if(!q){if((c.held=(c.held??0)+dt)>2){c.held=0;const s=nearest(last,p,crew.find(o=>o!==c)?.goal);if(s)c.goal=s}p.variant=0;continue}
    c.held=0;p.x=q.x;p.z=q.z;
   }
   if(d>go+.01){p.yaw=Math.atan2(goal.x-p.x,goal.z-p.z);p.variant=Math.round(4*Math.sin(clock*pace*STRIDE))}
   else{
    p.yaw=goal.yaw;
    // Up slowly, down hard. With no tools they stamp it down.
    if(!machine||c.job){const t=(clock*.9+beat)%1;p.variant=hands?Math.round(4*Math.sin(clock*9+beat*6)):60+Math.round(4*(t<.7?t/.7:(1-t)/.3))}
    else p.variant=0;
   }
   p.lift=soil.height(p.x,p.z);
  }
 }
 // Step back from an arm that can't get by.
 function aside(arm,anyhow){follow(last,usual,anyhow,[...[3.4,4.4,5.4,6.4,7.4].filter(r=>r<arm.radius+1.9).map(r=>({x:r*Math.sin(arm.yaw),z:r*Math.cos(arm.yaw),r:anyhow?2.7:1.6}))]);
  // Still in its way, with no straight way out: walk round.
  if(anyhow&&space)crew.forEach((c,i)=>{
   if(c.walk||safe(c.person)||safe(c.goal)&&gap(c.goal,c.person)>.1&&clear(c.person,c.goal))return;
   const s=order([...rest,...spots],c.person,null,crew[1-i]?.goal);if(s){c.goal=s;stroll(c,s)}
  });
 }
 if(start)arrive();
 return {people,follow,advance,aside,standClear,pack,leave,get leaving(){return leaving},get gone(){return gone},get walking(){return crew.some(c=>c.walk)}};
}
