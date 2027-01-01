// The people who pack a steep wall, one thin layer at a time. They stand at
// its foot and follow the newest dirt along. Worksite metres.
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),pace=1.3;
export function createTampers(soil,plan,hands=false){
 const spots=[],dry=p=>plan.source.pits.every(q=>gap(p,q)>q.r+.3);
 const wall=p=>{let d=Infinity,at;for(const q of plan.points){const g=gap(p,q);if(g<d){d=g;at=q}}return {d,at}};
 for(let x=-9;x<=9;x+=.5)for(let z=-9;z<=9;z+=.5){
  const p={x,z},r=Math.hypot(x,z);if(r<3.1||r>9||!dry(p))continue;
  const {d,at}=wall(p);if(d>=.7&&d<=1.15)spots.push({...p,yaw:Math.atan2(at.x-x,at.z-z)});
 }
 // Nobody walks through the wall or a pit to get there.
 const clear=(a,b)=>{for(let n=Math.ceil(gap(a,b)/.3),i=1;i<n;i++){const p={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};if(wall(p).d<.5||!dry(p))return false}return true};
 const crew=[],people=[];let clock=0;
 const nearest=(to,from,other)=>spots.filter(s=>(!from||clear(from,s))&&(!other||gap(s,other)>1.5)).sort((a,b)=>gap(a,to)-gap(b,to))[0];
 for(let i=0;i<2;i++){
  const s=nearest(plan.center,null,crew[0]?.goal);if(!s)break;
  const person={type:'driver',scale:1,x:s.x,z:s.z,yaw:s.yaw,variant:60,lift:soil.height(s.x,s.z)};
  crew.push({person,goal:s,beat:i*.5});people.push(person);
 }
 function follow(to){
  crew.forEach((c,i)=>{const s=nearest(to,c.person,crew[1-i]?.goal);if(s&&gap(s,to)<gap(c.goal,to)-.6)c.goal=s});
 }
 function advance(dt){
  clock+=dt;
  for(const {person:p,goal,beat} of crew){
   const d=gap(p,goal),go=Math.min(d,pace*dt);
   if(d>.01){p.x+=(goal.x-p.x)/d*go;p.z+=(goal.z-p.z)/d*go}
   if(d>go+.01){p.yaw=Math.atan2(goal.x-p.x,goal.z-p.z);p.variant=Math.round(4*Math.sin(clock*7))}
   // Up slowly, down hard. With no tools they stamp it down.
   else{const t=(clock*.9+beat)%1;p.yaw=goal.yaw;p.variant=hands?Math.round(4*Math.sin(clock*9+beat*6)):60+Math.round(4*(t<.7?t/.7:(1-t)/.3))}
   p.lift=soil.height(p.x,p.z);
  }
 }
 return {people,follow,advance};
}
