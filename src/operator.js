import {nextPass,route,missing,widen} from './dozer-plan.js';
import {crest,foot,rampPass,tidyPass} from './ramp.js';
import {BLADE} from './blade.js';

// A character at the controls. They look at the ground, pick a pass, drive
// round behind it, drop the blade, push and back off, until the ground is the
// shape the player drew. `machine` is either the 3D bulldozer or the plain one.
export function createOperator(soil,plan,site,saved=null){
 const total=plan.kg,done0=Math.max(40,total*(plan.ramp?.08:.03)),next=plan.ramp?rampPass:nextPass;
 // For a ramp: what has been tidied since it took shape.
 const fresh=()=>({sweeps:0,skims:0,tucks:[],list:[]});
 let tidy=null,halt=false,machineTo=null,rest=0,climbed=false,begun=false,pass=null,path=null,parked=false,at=null,phase='think',peak=0,fails=0,avoid=[],left=missing(soil,plan),passes=saved?.passes??0,best=left,poor=0,tries=0,offs=0,onward=null;
 if(plan.finishing)tidy={...fresh(),sweeps:9,tucks:[1,-1]};
 const op={done:false,note:'',get phase(){return phase},get pass(){return pass},get passes(){return passes},get peak(){return peak},
  get moved(){return Math.max(0,Math.min(total,total-left))},drive,between:true};
 // Leave the machine back at its parking spot, clear of the work.
 function finish(note=''){
  // A ramp isn't done until the machine has been up it.
  if(plan.ramp&&!climbed&&!halt&&left<total*.15){
   climbed=true;path=route(soil,at,foot(plan.ramp),site);
   if(path){machineTo(path[0]);phase='line up';return}
  }
  op.note=note;path=site.home&&!parked?route(soil,at,site.home,site):null;parked=true;
  phase=path?'leave':'done';op.done=!path;
 }
 // Too close to something to turn. Go straight back a little, or forward, and
 // set off again from there.
 function clearOff(p,machine,to,then){
  if(++offs>6)return false;
  const back=offs%2>0,d=(back?-1:1)*(1.5+.5*offs);
  onward={to,phase:then};machine.order({x:p.x+d*Math.sin(p.yaw),z:p.z+d*Math.cos(p.yaw)},back);phase='clear';return true;
 }
 function measure(){
  left=missing(soil,plan);if(tidy)return;
  // Early passes build the ramp, so dirt carried counts as well as shape.
  if(left<best-Math.max(15,total*.008)){best=left;poor=0;avoid=[]}
  else{poor+=peak>1300?.5:1;if(peak<400||poor>=1)avoid.push(pass);if(poor>(plan.ramp?2:4)){if(plan.ramp&&left<total*.15)tidy=fresh();else finish('The bulldozer did what it could')}}
 }
 function drive({machine,blade,stopping}){
  const p=at=machine.pose;op.between=false;halt=!!stopping;machineTo=machine.order;
  if(p.tipped){op.note='The bulldozer tipped over';op.done=op.tipped=true;return}
  if(phase==='think'){
   if(plan.ramp&&left<=done0)tidy??=fresh();
   if(stopping||!tidy&&left<=done0){op.between=true;finish();return}
   pass=tidy?tidyPass(soil,plan,site,tidy):next(soil,plan,p,site,avoid);
   if(tidy&&!pass){op.between=true;finish();return}
   // Out of dirt: widen the pit a little, as far as the plan lets them.
   while(!tidy&&(!pass||pass.have<Math.min(1100,left*.7))&&widen(plan.source))pass=next(soil,plan,p,site,avoid);
   if(!pass){op.between=true;finish(left<total*.08?'':'No more dirt the bulldozer can reach');return}
   if(plan.level>.05&&!plan.ramp)plan.side??=pass.yaw;
   blade.mode='up';path=route(soil,p,pass.start,site);
   if(!path){avoid.push(pass);if(tidy)return void(phase='think');if(++fails>12)finish('The bulldozer can’t get round');return}
   machine.order(path[0]);phase='go';return;
  }
  if(phase==='line up'||phase==='climb'||phase==='top'||phase==='down'){
   if(machine.goal||Math.abs(p.speed)>.05)return;
   if(phase==='top'){
    if(++rest<50)return;
    machine.order(foot(plan.ramp),true);phase='down';return;
   }
   if(phase==='line up'&&p.blocked&&clearOff(p,machine,foot(plan.ramp),'line up'))return;
   if(phase==='line up'&&!p.stuck){
    path.shift();
    if(path.length)return machine.order(path[0]);
    machine.order(crest(plan.ramp),false,true);phase='climb';return;
   }
   if(phase==='climb'){
    op.climbed=Math.hypot(p.x-crest(plan.ramp).x,p.z-crest(plan.ramp).z)<.8;
    if(!op.climbed)op.note='The bulldozer couldn’t get up it';
    phase='top';return;
   }
   return finish(op.note);
  }
  if(phase==='clear'){
   if(machine.goal||Math.abs(p.speed)>.08)return;
   path=route(soil,p,onward.to,site)??[onward.to];phase=onward.phase;machine.order(path[0]);return;
  }
  if(phase==='leave'){
   if(machine.goal)return;
   if(Math.abs(p.speed)>.08)return;
   if(begun&&!p.stuck)path.shift();
   // Nosed up against something. Back off and find another way home.
   if(p.stuck&&path.length){
    if(++tries>5){op.done=true;phase='done';return}
    const d=p.yaw+(tries%2?Math.PI:0);
    path=[{x:p.x+2*Math.sin(d),z:p.z+2*Math.cos(d)},...route(soil,p,site.home,site)??[site.home]];
   }
   if(!path.length){op.done=true;phase='done';return}
   machine.order(path[0]);begun=true;return;
  }
  if(phase==='go'){
   if(machine.goal)return;
   if(p.stuck){
    if(p.blocked&&clearOff(p,machine,pass.start,'go'))return;
    avoid.push(pass);phase='think';
    if(++fails>6)return finish('The bulldozer got stuck');
    return;
   }
   path.shift();
   if(path.length){machine.order(path[0]);return}
   offs=0;
   const far=pass.end-BLADE.face+.6,s=Math.sin(pass.yaw),c=Math.cos(pass.yaw);
   machine.order({x:far*s+pass.o*c,z:far*c-pass.o*s},false,true);fails=0;phase='push';peak=0;
   blade.guide=pass.edge;return;
  }
  if(phase==='back'){
   if(machine.goal||Math.abs(p.speed)>.08)return;
   phase='think';op.between=true;return;
  }
  if(phase==='push'){
   peak=Math.max(peak,blade.load);
   const turn=Math.abs(Math.atan2(Math.sin(pass.yaw-p.yaw),Math.cos(pass.yaw-p.yaw)));
   if(blade.mode==='up'&&turn<.12)blade.mode='push';
   const s=Math.sin(p.yaw),c=Math.cos(p.yaw),face=pass.along(p.x+BLADE.face*s,p.z+BLADE.face*c);
   // Never let the tracks out over ground that isn't filled yet.
   const ahead=2.3+Math.max(0,p.speed)*.16,here=p.lift;
   const gap=[-1.06,1.06].some(l=>soil.height(p.x+l*c+ahead*s,p.z-l*s+ahead*c)<here-.42+Math.min(0,-Math.sin(p.pitch)*ahead));
   const spent=!pass.skim&&!tidy&&face>pass.m0&&blade.load<90;
   if(face>pass.m0-1.5&&gap||spent||face>pass.end)machine.order(null);
   if(machine.goal)return;
   if(Math.abs(p.speed)>.08)return;
   blade.mode='up';blade.guide=null;passes++;
   if(p.stuck)avoid.push(pass);
   phase='think';op.between=true;measure();
   // Straight back down before turning. There is no room to swing round up there.
   if(plan.ramp&&phase==='think'&&face>pass.m0){
    const b=pass.m0-BLADE.face-.8;machine.order({x:b*Math.sin(pass.yaw)+pass.o*Math.cos(pass.yaw),z:b*Math.cos(pass.yaw)-pass.o*Math.sin(pass.yaw)},true);phase='back';op.between=false;
   }
  }
 }
 return op;
}
