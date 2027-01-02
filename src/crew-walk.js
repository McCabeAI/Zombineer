// The character who runs the machine. They walk over, climb in, and when the
// work is done they climb out and stand clear. They go round holes and heaps
// where there is a way round. Worksite metres.
import {WALK as pace,STRIDE} from './pace.js';
const turns=[0,.35,-.35,.7,-.7,1.05,-1.05,1.4,-1.4,1.75,-1.75];
export const standby={x:9.9,z:12.2,yaw:-2.4};
// `space` knows where the solid things are. They go round those, always.
export function createHand(soil,from=standby,space=null,who=null){
 const person=who??{type:'driver',scale:1,variant:0,x:from.x,z:from.z,yaw:from.yaw??standby.yaw,lift:0};
 let to=null,after=null,stride=0,spent=0,bias=0,path=null,wait=0,balked=0;
 // The nearest heading to straight there that stays on easy ground. Keeps to
 // the side it started round, and after a while just climbs through.
 function steer(yaw,far){
  if(spent>20)return yaw;
  const h=Math.abs(soil().height(person.x,person.z));
  for(const t of turns){
   if(bias*t<0)continue;
   const a=yaw+t;let ok=true;
   for(const r of [.35,.7,1.1])if(r<far&&Math.abs(soil().height(person.x+Math.sin(a)*r,person.z+Math.cos(a)*r))>Math.max(.2,h-.02)||space&&r<far&&!space.step(person,{...person,x:person.x+Math.sin(a)*r,z:person.z+Math.cos(a)*r}))ok=false;
   if(ok){if(Math.abs(t)>.5)bias=Math.sign(t);return a}
  }
  return yaw;
 }
 // Shut in between a machine and a wall: climb over the machine.
 function over(){
  const p=space.over?.(person,to);if(!p)return null;
  Object.assign(person,{x:p.x,z:p.z});return space.path(person,to);
 }
 const hand={person,inside:false,get walking(){return !!to},
  // Walk to a spot. `turn` is which way to face on arrival.
  go(p,turn){to=space?space.spot(p,person):p;after=turn;spent=bias=wait=balked=0;path=space?space.path(person,to)??over()??[to]:[to]},
  out(p){Object.assign(person,{x:p.x,z:p.z});hand.inside=false},
  advance(dt){
   if(!to){person.variant=0;return}
   while(path.length>1&&Math.hypot(path[0].x-person.x,path[0].z-person.z)<=Math.max(.12,pace*dt))path.shift();
   const next=path[0],dx=next.x-person.x,dz=next.z-person.z,far=Math.hypot(dx,dz),d=Math.min(far,pace*dt);
   const there=far<=pace*dt&&path.length<2;
   if(there&&(!space||space.step(person,{...person,x:to.x,z:to.z}))){Object.assign(person,{x:to.x,z:to.z,variant:0});if(after!==undefined)person.yaw=after;to=null}
   else{
    const yaw=there?Math.atan2(dx,dz):steer(Math.atan2(dx,dz),far);spent+=dt;
    let q={...person,x:person.x+Math.sin(yaw)*d,z:person.z+Math.cos(yaw)*d};
    // The easy way round a hole can end at a bush. Then it's through the hole.
    if(space&&d>0&&yaw!==Math.atan2(dx,dz)&&!space.step(person,q)){const on={...person,x:person.x+dx/far*d,z:person.z+dz/far*d};if(space.step(person,on))q=on}
    // Wedged against something that isn't going to move. Shuffle round it.
    if(balked>1&&!space.step(person,q))for(const t of turns){const a=Math.atan2(dx,dz)+t,r=Math.max(d,.25),on={...person,x:person.x+Math.sin(a)*r,z:person.z+Math.cos(a)*r};if(space.step(person,on)){q=on;balked=0;break}}
    if(space&&!space.step(person,q)){
     // Something has moved into the way. Wait a moment, then look again.
     person.variant=0;if((wait+=dt)>1){wait=0;balked++;to=space.spot(to,person);path=space.path(person,to)??[to]}return;
    }
    person.yaw=Math.atan2(q.x-person.x,q.z-person.z);person.x=q.x;person.z=q.z;
    stride+=dt*pace*STRIDE;person.variant=Math.round(4*Math.sin(stride));
   }
   person.lift=soil().height(person.x,person.z);
  }};
 person.lift=soil().height(person.x,person.z);
 return hand;
}
