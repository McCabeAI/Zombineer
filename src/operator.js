import {LIFT,layer,spilled,gradePass,sweepPass,turning,drawn,lacking,nextPass,route,missing,widen} from './dozer-plan.js';
import {crest,foot,rampPass,tidyPass} from './ramp.js';
import {BLADE} from './blade.js';

const WORTH=300; // kg a pass has to gain to be worth driving
// A character at the controls. They look at the ground, pick a pass, drive
// round behind it, drop the blade, push and back off, until the ground is the
// shape the player drew. `machine` is either the 3D bulldozer or the plain one.
export function createOperator(soil,plan,site,saved=null){
 // Anything taller than a layer goes up one layer at a time.
 const peakTop=plan.ramp?0:Math.max(...plan.points.map(p=>p.top??plan.level));
 // Everything but a slope to drive up goes up in layers.
 const layered=!plan.ramp;if(layered){plan.lift??=peakTop>.05?layer(peakTop):peakTop;plan.drawn=undefined}
 const lacks=()=>layered?lacking(soil,plan):missing(soil,plan);
 const spots=layered?new Set([...plan.points,...drawn(plan)].map(p=>p.x+','+p.z)):null;let sweeping=false,grades=0,sweeps=0,spill=0,idle=0,rolled=null,back=false;
 const total=plan.kg,done0=Math.max(40,total*.08),next=plan.ramp?rampPass:nextPass;
 // For a ramp: what has been tidied since it took shape.
 const fresh=()=>({sweeps:0,skims:0,tucks:[],list:[]});
 let tidy=null,halt=false,aside=false,machineTo=null,rest=0,climbed=false,begun=false,pass=null,path=null,parked=false,at=null,phase='think',peak=0,fails=0,avoid=[],left=lacks(),passes=saved?.passes??0,best=left,poor=0,tries=0,offs=0,onward=null,came=null,bumps=[];
 if(plan.finishing)tidy={...fresh(),sweeps:9,tucks:[1,-1]};
 const op={done:false,note:'',get phase(){return phase},get pass(){return pass},get passes(){return passes},get left(){return left},get sweeps(){return sweeps},get peak(){return peak},
  get moved(){return Math.max(0,Math.min(total,total-left))},drive,between:true};
 // Loose sides can do without the excavator, and starting it takes longer
 // than a few more passes. So stay with the top layer until it is right.
 const soft=!plan.steep||plan.easy,last=()=>soft&&plan.lift>=peakTop-1e-6;
 const even=()=>{let v=0,deep=0,n=0;for(const p of plan.points)if(!p.foot){const d=(p.top??plan.level)-soil.height(p.x,p.z);v+=Math.max(0,d);n++;if(d>.2)deep++}return v/n<.045&&deep<n*.03};
 const loose=()=>spilled(soil,plan);
 const lackAll=()=>layered?drawn(plan).length*.0625*1300*LIFT:0;
 // Leave the machine back at its parking spot, clear of the work.
 function finish(note=''){
  // A ramp isn't done until the machine has been up it.
  if(plan.ramp&&!climbed&&!halt&&left<total*.15){
   climbed=true;path=route(soil,at,foot(plan.ramp),site);
   if(path){machineTo(path[0]);phase='line up';return}
  }
  if(layered&&!sweeping&&!halt&&left<total*.7){sweeping=true;sweeps=idle=0;spill=loose();avoid=[];op.note=note;phase='think';return}
  op.note=op.note||note;const out=layered&&!parked&&backOut();
  path=!site.home||parked?null:out?[out,...route(soil,out,site.home,site)??[site.home]]:route(soil,at,site.home,site)??wayDown();back=!!out||back;parked=true;
  phase=path?'leave':'done';op.done=!path;
 }
 // No room to swing round where it stands: how far straight back there is.
 function backOut(){
  if(turning(at,site.blocks))return null;
  for(let d=.5;d<9;d+=.5){const q={x:at.x-d*Math.sin(at.yaw),z:at.z-d*Math.cos(at.yaw)};if(turning(q,site.blocks))return q}
  return null;
 }
 // Hemmed in up there: straight back down the way it came, then on.
 function wayDown(to=site.home){
  for(const d of [-2.5,-4,-5.5,-7,-8.5,2.5,4]){
   const q={x:at.x+d*Math.sin(at.yaw),z:at.z+d*Math.cos(at.yaw)},r=route(soil,q,to,site);
   if(r){back=d<0;return [q,...r]}
  }
  return null;
 }
 // Ground that stopped it once. It finds a way round until the next pass.
 const ways=()=>({...site,blocks:[...site.blocks,...bumps]});
 // Nosed into a bank: back out along the last push, which was clear.
 function retreat(p){
  if(!layered||p.blocked||!came||bumps.length>3)return false;
  if(Math.hypot(p.x-came.x,p.z-came.z)<1.2)return false;
  bumps.push({x:p.x+3.2*Math.sin(p.yaw),z:p.z+3.2*Math.cos(p.yaw),w:1,h:1,d:1,yaw:p.yaw});
  machineTo(came,Math.cos(Math.atan2(came.x-p.x,came.z-p.z)-p.yaw)<.3);phase='back';return true;
 }
 // Too close to something to turn. Go straight back a little, or forward, and
 // set off again from there.
 function clearOff(p,machine,to,then){
  if(++offs>6)return false;
  const back=offs%2>0,d=(back?-1:1)*(1.5+.5*offs);
  onward={to,phase:then};machine.order({x:p.x+d*Math.sin(p.yaw),z:p.z+d*Math.cos(p.yaw)},back);phase='clear';return true;
 }
 function measure(){
  const before=left;left=lacks();if(tidy)return;
  if(sweeping){const now=loose();avoid.push(pass);if(pass.grade)return;idle=spill-now>WORTH?0:idle+1;spill=now;return}
  // Once a pass moves less than the excavator would in the same time, it is
  // time for the next layer, or for the excavator.
  if(layered){
   if(last()&&even())return finish();
   if(before-left>(last()?120:WORTH)){poor=0;avoid=[]}else{if(++poor>0)avoid.push(pass);if(poor>(last()?6:1)&&!climbOn())finish()}
   return;
  }
  // Early passes build the ramp, so dirt carried counts as well as shape.
  if(left<best-Math.max(15,total*.008)){best=left;poor=0;avoid=[]}
  else{poor+=peak>1300?.5:1;if(peak<400||poor>=1)avoid.push(pass);if(poor>2){if(left<total*.15)tidy=fresh();else finish('The bulldozer did what it could')}}
 }
 // The tracks press what they drive over into firm ground.
 function roll(p){
  if(rolled&&Math.hypot(p.x-rolled.x,p.z-rolled.z)<.2)return;
  rolled={x:p.x,z:p.z};const s=Math.sin(p.yaw),c=Math.cos(p.yaw),seen=new Set();
  for(let d=-1.75;d<=1.76;d+=.25)for(const l of [-1.3,-1.05,-.8,.8,1.05,1.3]){
   const x=Math.round((p.x+d*s+l*c)*4)/4,z=Math.round((p.z+d*c-l*s)*4)/4,k=x+','+z;
   if(!seen.has(k)&&spots.has(k)&&soil.height(x,z)>.02){seen.add(k);soil.pack(x,z,soil.height(x,z))}
  }
 }
 // On to the next layer. False when the last one is down.
 function climbOn(){
  if(!layered||plan.lift>=peakTop-1e-6)return false;
  plan.lift=Math.min(peakTop,plan.lift+layer(peakTop));if(peakTop-plan.lift<.02)plan.lift=peakTop;
  left=best=lacks();poor=-2;avoid=[];return true;
 }
 // Dirt still standing proud further along: worth driving on for.
 function heaped(face){
  const s=Math.sin(pass.yaw),c=Math.cos(pass.yaw);
  for(let d=face+.2;d<Math.min(pass.end,face+2.5);d+=.25)for(const l of [-1.2,-.4,.4,1.2]){const x=d*s+(pass.o+l)*c,z=d*c-(pass.o+l)*s;if(soil.height(x,z)>pass.edge(x,z)+.06)return true}
  return false;
 }
 function drive({machine,blade,stopping}){
  const p=at=machine.pose;if(layered)roll(p);op.between=false;halt=!!stopping;machineTo=machine.order;
  if(p.tipped){op.note='The bulldozer tipped over';op.done=op.tipped=true;return}
  if(phase==='think'){
   if(plan.ramp&&left<=done0)tidy??=fresh();
   while(layered&&!sweeping&&!stopping&&left<=Math.max(40,lackAll()*.1)&&climbOn());
   if(stopping||!sweeping&&(!tidy&&left<=(layered?40:done0)||layered&&passes>=80)){op.between=true;finish();return}
   if(sweeping){
    pass=grades<4?gradePass(soil,plan,p,site,avoid):null;
    if(pass)grades++;
    else{
     if(grades<9){grades=9;avoid=[];idle=0;spill=loose()}
     pass=sweeps<12&&idle<2?sweepPass(soil,plan,p,site,avoid):null;
     if(!pass||pass.have<WORTH){op.between=true;finish();return}
     sweeps++;
    }
   }else pass=tidy?tidyPass(soil,plan,site,tidy):site.team&&gradePass(soil,plan,p,site,avoid,true)||next(soil,plan,p,site,avoid);
   if(tidy&&!pass){op.between=true;finish();return}
   // Out of dirt: widen the pit a little, as far as the plan lets them.
   while(!tidy&&!sweeping&&(!pass||pass.have<Math.min(plan.bite??1100,left*.7))&&widen(plan.source))pass=next(soil,plan,p,site,avoid);
   if(!pass&&climbOn())return;
   if(!pass){op.between=true;finish(left<total*.08?'':'No more dirt the bulldozer can reach');return}
   if(plan.level>.05&&!plan.ramp&&!sweeping&&!(plan.lift<=(plan.one??9)))plan.side??=pass.yaw;
   blade.mode='up';back=false;path=route(soil,p,pass.start,ways())??(layered?wayDown(pass.start):null);
   if(!path){avoid.push(pass);if(tidy)return void(phase='think');if(++fails>12)finish('The bulldozer can’t get round');return}
   machine.order(path[0],back);back=false;phase='go';return;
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
    if(++tries>10){op.done=true;phase='done';return}
    const d=p.yaw+(tries%2?Math.PI:0);
    const far=1.6+.5*tries;path=[{x:p.x+far*Math.sin(d),z:p.z+far*Math.cos(d)},...route(soil,p,site.home,site)??[site.home]];
   }
   if(!path.length){
    // Parked at an angle, a corner of the blade can sit where the excavator
    // swings its bucket. Back up out of its way.
    const s=Math.sin(p.yaw),c=Math.cos(p.yaw),tip=Math.min(...[-1.78,1.78].map(l=>Math.hypot(p.x+2.75*s+l*c,p.z+2.75*c-l*s)));
    if(tip<9.7&&!aside){aside=true;machine.order({x:p.x-1.3*s,z:p.z-1.3*c},true);return}
    op.done=true;phase='done';return;
   }
   machine.order(path[0],back);back=false;begun=true;return;
  }
  if(phase==='go'){
   if(machine.goal)return;
   if(p.stuck){
    if(offs>1&&retreat(p)){offs=0;avoid.push(pass);return}
    if((p.blocked||layered)&&clearOff(p,machine,pass.start,'go'))return;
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
   const spent=!pass.skim&&!tidy&&(!sweeping||pass.grade)&&face>pass.m0&&blade.load<90&&!heaped(face);
   if((!sweeping||pass.grade)&&face>pass.m0-1.5&&gap||spent||face>pass.end)machine.order(null);
   if(machine.goal)return;
   if(Math.abs(p.speed)>.08)return;
   blade.mode='up';blade.guide=null;passes++;came=pass.start;bumps=[];
   if(p.stuck)avoid.push(pass);
   phase='think';op.between=true;measure();
   // No room to swing round here: straight back the way it came first.
   const out=layered&&phase==='think'&&backOut();
   if(out){machine.order(out,true);phase='back';op.between=false}
   // Straight back down before turning. There is no room to swing round up there.
   if(plan.ramp&&phase==='think'&&face>pass.m0){
    const b=pass.m0-BLADE.face-.8;machine.order({x:b*Math.sin(pass.yaw)+pass.o*Math.cos(pass.yaw),z:b*Math.cos(pass.yaw)-pass.o*Math.sin(pass.yaw)},true);phase='back';op.between=false;
   }
  }
 }
 return op;
}
