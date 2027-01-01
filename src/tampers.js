// The people who pack a steep wall, one thin layer at a time. They stand at
// its foot and follow the newest dirt along. Worksite metres.
import {WALK,STRIDE} from './pace.js';
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),pace=WALK;
export function createTampers(soil,plan,hands=false,space=null,machine=false){
 // Spots to keep off while a bucket or people with shovels come through.
 let avoid=[];const safe=s=>avoid.every(q=>gap(s,q)>q.r);
 const spots=[],rest=[],dry=p=>plan.source.pits.every(q=>gap(p,q)>q.r+.3)&&!plan.cuts?.some(q=>gap(p,q)<.45);
 const wall=p=>{let d=Infinity,at;for(const q of plan.points){const g=gap(p,q);if(g<d){d=g;at=q}}return {d,at}};
 for(let x=-9;x<=9;x+=.5)for(let z=-9;z<=9;z+=.5){
  const p={x,z},r=Math.hypot(x,z);if(r<3.1||r>9||!dry(p))continue;
  const {d,at}=wall(p);if(d>=.7&&d<=3.6)(d<=1.15?spots:rest).push({...p,yaw:Math.atan2(at.x-x,at.z-z),far:r>Math.hypot(at.x,at.z)});
 }
 // Out from under the arm, if the far side of the wall has room.
 const far=space&&machine?spots.filter(s=>s.far):[];if(far.length>5)spots.splice(0,spots.length,...far);
 // Nobody walks through the wall or a pit to get there.
 const clear=(a,b)=>{for(let n=Math.ceil(gap(a,b)/.3),i=1;i<n;i++){const p={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};if(wall(p).d<.5||!dry(p))return false}return true};
 const crew=[],people=[];let clock=0;
 const nearest=(to,from,other)=>spots.filter(s=>safe(s)&&(!from||clear(from,s))&&(!other||gap(s,other)>1.5)&&(!space||space.room(s,from))).sort((a,b)=>gap(a,to)-gap(b,to))[0];
 for(let i=0;i<2;i++){
  const s=nearest(plan.center,null,crew[0]?.goal);if(!s)break;
  const person={type:'driver',scale:1,x:s.x,z:s.z,yaw:s.yaw,variant:60,lift:soil.height(s.x,s.z)};
  crew.push({person,goal:s,beat:i*.5});people.push(person);
 }
 // Moving off never brings anyone nearer to what they are avoiding.
 const off=(p,s)=>avoid.every(q=>{const was=gap(p,q);if(was>=q.r)return true;const d=gap(p,s)||1,k=Math.min(1,.6/d);return gap({x:p.x+(s.x-p.x)*k,z:p.z+(s.z-p.z)*k},q)>was});
 let last=plan.center;
 function follow(to,keep=avoid,anyhow=false){
  avoid=keep;last=to;
  crew.forEach((c,i)=>{
   const s=nearest(to,c.person,crew[1-i]?.goal);
   if(s&&off(c.person,s)&&(gap(s,to)<gap(c.goal,to)-.6||!safe(c.goal))){c.goal=s;return}
   // Hemmed in: step straight back from the work.
   if(!safe(c.goal)){
    const o=crew[1-i]?.goal,q=[...spots,...rest].filter(s=>safe(s)&&(anyhow||off(c.person,s)&&clear(c.person,s))&&(!o||gap(s,o)>1)&&(!space||space.room(s))).sort((a,b)=>gap(a,c.person)-gap(b,c.person))[0];if(q)c.goal=q;
   }
  });
 }
 function advance(dt){
  clock+=dt;
  for(const c of crew){
   const {person:p,goal,beat}=c;
   const d=gap(p,goal),go=Math.min(d,pace*dt);
   if(d>.01){
    const a=Math.atan2(goal.x-p.x,goal.z-p.z);
    // Straight there, or round whoever is in the way.
    const q=(space?[0,.6,-.6,1.2,-1.2,1.6,-1.6]:[0]).map(t=>({...p,x:p.x+Math.sin(a+t)*go,z:p.z+Math.cos(a+t)*go})).find(q=>!space||space.step(p,q));
    if(!q){if((c.held=(c.held??0)+dt)>2){c.held=0;const s=nearest(last,p,crew.find(o=>o!==c)?.goal);if(s)c.goal=s}p.variant=0;continue}
    c.held=0;p.x=q.x;p.z=q.z;
   }
   if(d>go+.01){p.yaw=Math.atan2(goal.x-p.x,goal.z-p.z);p.variant=Math.round(4*Math.sin(clock*WALK*STRIDE))}
   // Up slowly, down hard. With no tools they stamp it down.
   else{const t=(clock*.9+beat)%1;p.yaw=goal.yaw;p.variant=hands?Math.round(4*Math.sin(clock*9+beat*6)):60+Math.round(4*(t<.7?t/.7:(1-t)/.3))}
   p.lift=soil.height(p.x,p.z);
  }
 }
 // Step back from an arm that can't get by.
 function aside(arm,anyhow){follow(last,[...avoid,...[3.4,4.4,5.4,6.4,7.4].filter(r=>r<arm.radius+1.9).map(r=>({x:r*Math.sin(arm.yaw),z:r*Math.cos(arm.yaw),r:1.6}))],anyhow)}
 return {people,follow,advance,aside};
}
