// The character who runs the machine. They walk over, climb in, and when the
// work is done they climb out and stand clear. They go round holes and heaps
// where there is a way round. Worksite metres.
const pace=1.7,turns=[0,.35,-.35,.7,-.7,1.05,-1.05,1.4,-1.4,1.75,-1.75];
export const standby={x:9.9,z:12.2,yaw:-2.4};
export function createHand(soil,from=standby){
 const person={type:'driver',scale:1,variant:0,x:from.x,z:from.z,yaw:from.yaw??standby.yaw,lift:0};
 let to=null,after=null,stride=0,spent=0,bias=0;
 // The nearest heading to straight there that stays on easy ground. Keeps to
 // the side it started round, and after a while just climbs through.
 function steer(yaw,far){
  if(spent>20)return yaw;
  const h=Math.abs(soil().height(person.x,person.z));
  for(const t of turns){
   if(bias*t<0)continue;
   const a=yaw+t;let ok=true;
   for(const r of [.35,.7,1.1])if(r<far&&Math.abs(soil().height(person.x+Math.sin(a)*r,person.z+Math.cos(a)*r))>Math.max(.2,h-.02))ok=false;
   if(ok){if(Math.abs(t)>.5)bias=Math.sign(t);return a}
  }
  return yaw;
 }
 const hand={person,inside:false,get walking(){return !!to},
  // Walk to a spot. `turn` is which way to face on arrival.
  go(p,turn){to=p;after=turn;spent=bias=0},
  out(p){Object.assign(person,{x:p.x,z:p.z});hand.inside=false},
  advance(dt){
   if(!to){person.variant=0;return}
   const dx=to.x-person.x,dz=to.z-person.z,far=Math.hypot(dx,dz),d=pace*dt;
   if(far<=d){Object.assign(person,{x:to.x,z:to.z,variant:0});if(after!==undefined)person.yaw=after;to=null}
   else{
    const yaw=steer(Math.atan2(dx,dz),far);spent+=dt;
    person.x+=Math.sin(yaw)*d;person.z+=Math.cos(yaw)*d;person.yaw=yaw;
    stride+=dt*7;person.variant=Math.round(4*Math.sin(stride));
   }
   person.lift=soil().height(person.x,person.z);
  }};
 person.lift=soil().height(person.x,person.z);
 return hand;
}
