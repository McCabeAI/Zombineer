import {createSoil,REACH_MIN,REACH_MAX,BUCKET_KG} from './soil.js';

const polar=({x,z})=>({yaw:Math.atan2(x,z),radius:Math.hypot(x,z)});
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
const rest={yaw:-1.4,radius:4.3,height:.35,curl:.29};
function reachable(p){
 const r=p&&Math.hypot(p.x,p.z);
 return r>=REACH_MIN-1e-7&&r<=REACH_MAX+1e-7;
}

// Everything the arm does is written at the speed of a quick demonstration. A
// real load takes 13 to 24 seconds in the makers' tables, and the minutes the
// player is told go by that, so this is how much slower it runs.
export const RATE=.19;
// One job moves a bucket, never a copy of a pile. Retain the load while
// waiting for a destination, then account for each batch until it lands.
export function excavation(soil=createSoil(),take=null,drop=null,bed=null,space=null,firm=null){
 const state={soil,phase:'idle',arm:{...space?.arm??rest},bucket:0,air:0,fall:[],last:null,repeat:false,
  from:null,to:null,pace:RATE,stopped:false,notice:'',scoop,send,advance,again,stow,held:0,waited:0};
 let taps=0;
 let sourceMass,start,duration,time,finish,looseOnly,turn,height,ground,payload,detour=null,tried=0;
 // A truck bed stands above the ground.
 const top=p=>bed?.(p)??soil.height(p.x,p.z);
 function begin(phase,seconds,end){
  state.phase=phase;start={...state.arm};duration=seconds;time=0;
  finish={...start,...end};turn=wrap(finish.yaw-start.yaw);detour=null;tried=0;
 }
 function scoop(p,repeat=false){
  if(state.phase!=='idle'||!reachable(p))return false;
  sourceMass=soil.loose(p.x,p.z);
  if(!repeat)looseOnly=sourceMass>.01;
  state.stopped=false;
  state.from=p;state.to=null;state.notice='';
  const a=polar(p);
  begin('aim',.45+.31*Math.abs(wrap(a.yaw-state.arm.yaw)),
   {...a,radius:Math.min(a.radius+.52,REACH_MAX),height:top(p)+.08,curl:.08});
  return true;
 }
 function reach(){
  const {from}=state,a=polar(from);
  begin('aim',.45+.31*Math.abs(wrap(a.yaw-state.arm.yaw)),{...a,radius:Math.min(a.radius+.52,REACH_MAX),height:top(from)+.08,curl:.08});
 }
 // Fold the arm up and leave it over the tracks or wherever nobody works.
 function stow(yaw){
  if(Math.abs(wrap(yaw-state.arm.yaw))<.02&&state.arm.radius<3.4)return;
  begin('stow',1.1+.5*Math.abs(wrap(yaw-state.arm.yaw)),{yaw,radius:3.3,height:1.28,curl:.31});
 }
 function send(p){
  if(!state.from||state.to||!reachable(p))return false;
  if(top(p)>2.55){state.notice='Pile too high · Choose a lower spot';return false}
  state.to=p;state.notice='';
  if(state.phase==='hold')swing();
  return true;
 }
 function again(){
  if(!state.last||state.phase!=='idle'||state.stopped)return false;
  const {from,to}=state.last;
  if(top(to)>2.55){state.notice='Pile too high · Choose a lower spot';state.repeat=false;return false}
  return scoop(from,true)&&send(to);
 }
 function swing(){
  const a=polar(state.to);
  height=Math.max(1.65,top(state.to)+1.42);
  const load=state.bucket/BUCKET_KG;
  begin('swing',(.46+.35*Math.abs(wrap(a.yaw-state.arm.yaw)))*(1+.22*load),
   {...a,height,curl:1});
 }
 function next(){
  const {from,to}=state;
  if(state.phase==='aim'){
   begin('cut',.57,{...polar(from),height:top(from)-.23,curl:.52});
  }else if(state.phase==='cut'){
   state.bucket=take?take():soil.scoop(from.x,from.z,looseOnly);
   if(!state.bucket){
    state.notice=looseOnly?'Pile cleared':'At digging limit · Pick a new cut';
    state.repeat=false;state.stopped=true;state.from=state.to=null;
    begin('park',.52,{height:1.5,curl:.3});
   }else{
    begin('lift',.48+.24*state.bucket/BUCKET_KG,{height:Math.max(1.85,top(from)+1.6),curl:1});
   }
  }else if(state.phase==='lift'){
   if(to)swing();else state.phase='hold';
  }else if(state.phase==='yield')swing();
  else if(state.phase==='draw')reach();
  else if(state.phase==='swing'){
   ground=top(to);payload=state.bucket;
   begin('tip',.52+Math.sqrt(2*(height-ground)/9.81),{curl:0});
  }else if(state.phase==='tip'&&firm&&firm()){
   // Press the load firm with the flat of the bucket. Less dirt, less pressing.
   taps=2*Math.max(1,Math.round(4*payload/BUCKET_KG));begin('press',.4,{height:top(to)+.3,curl:.5});
  }else if(state.phase==='press'&&--taps){
   begin('press',taps%2?.42:.38,{height:top(to)+(taps%2?.62:.3)});
  }else if(state.phase==='tip'||state.phase==='press'){
   const left=soil.loose(from.x,from.z);
   state.last={from,to,kg:payload,pile:soil.loose(to.x,to.z),left,depth:soil.depth(from.x,from.z)};
   // Don't loop on soil slumping back into the source or merged heaps.
   if(looseOnly&&left<.01||left>.01&&left>=sourceMass-.01){
    state.stopped=true;state.repeat=false;
    state.notice=left<.01?'Pile cleared · Tap a new source':'Soil runs back · Choose a new spot';
   }
   state.from=state.to=null;
   // Lift clear of the new heap so its crest is visible and tappable.
   const rear=to.z< -1.9&&Math.abs(to.x)<3.2;
   const yaw=rear?(to.x<0?1.85:-1.85):state.arm.yaw;
   begin('park',rear?.93:.52,{yaw,radius:3.3,height:Math.max(1.28,top(to)+1),curl:.31});
  }else if(state.phase==='stow')state.phase='idle';
  else if(state.phase==='park'){
   state.phase='idle';
   if(state.repeat)again();
  }
 }
 function pour(){
  // Four releases with independent ballistic flight times. The visible
  // fragments in each batch divide one fourth of the payload.
  const fall=Math.sqrt(2*(height-ground)/9.81);
  state.fall.length=0;
  for(let i=0;i<4;i++){
   const t=time-.24-.09*i;
   if(t<0)continue;
   const kg=payload/4;
   if(i>=released)released++;
   if(t>=fall){
    if(i>=landed){
     (drop??soil.dump)(state.to.x,state.to.z,kg);landed++;
    }
   }else for(let j=0;j<4;j++){
    const a=i*2.4+j*1.57,r=.11+t*(.18+.13*j);
    state.fall.push({x:state.to.x+Math.cos(a)*r,z:state.to.z+Math.sin(a)*r,
     lift:height-4.905*t*t+.07*j,scale:(.82+.12*j)*Math.cbrt(payload/BUCKET_KG)});
   }
  }
  state.bucket=payload*(4-released)/4;
  state.air=payload*(released-landed)/4;
 }
 function aimAt(arm,time){
  const t=ease(time/duration);
  arm.yaw=start.yaw+turn*t;
  for(const k of ['height','radius','curl'])arm[k]=mix(start[k],finish[k],t);
  if(state.phase==='aim'||state.phase==='swing'||state.phase==='stow'){
   const peak=bed&&state.phase!=='swing'?4:state.phase==='aim'?2.35:3.08; // over a truck's sides
   arm.height+=Math.max(0,peak-(start.height+finish.height)/2)*4*t*(1-t);
   // Up and in early, down and out late, to get past what is in the way.
   if(detour){const k=Math.min(1,7*t*(1-t));arm.height=Math.max(arm.height,mix(arm.height,detour.peak,k));arm.radius-=Math.max(0,arm.radius-detour.radius)*k}
  }
  if(state.phase==='tip')arm.curl=1-ease(Math.min(1,time/.45));
 }
 // Something stands in the way and isn't moving. Higher, closer in or the
 // other way round: whichever gets all the way there, the shortest first.
 function around(){
  if(!['aim','swing','stow','yield'].includes(state.phase))return false;
  tried++;
  const was={start,turn,time,detour,duration},{arm}=state,now={...arm},near=wrap(finish.yaw-now.yaw),far=near-Math.sign(near||1)*2*Math.PI;
  for(const [way,peak,radius] of [[near,3.7,9],[near,3.7,4.2],[far,3.7,9],[far,3.7,4.2]]){
   start={...now};turn=way;time=0;detour={peak,radius};duration=1+.5*Math.abs(way);
   let last={...now},ok=true;
   for(let i=1;i<=30&&ok;i++){const q={...now};state.arm=q;aimAt(q,duration*i/30);ok=space.swing(last,q);last=q}
   state.arm=arm;Object.assign(arm,now);
   if(ok){state.held=0;return true}
  }
  ({start,turn,time,detour,duration}=was);return false;
 }
 let released=0,landed=0;
 function advance(dt){
  // Folding an empty arm away is quick work.
  const rate=Math.min(1,state.phase==='stow'?state.pace*2:state.pace);dt*=rate;
  while(dt>0&&state.phase!=='idle'&&state.phase!=='hold'){
   const step=Math.min(dt,duration-time,space?.05:Infinity),arm=state.arm,was={...arm};
   aimAt(arm,time+step);
   // The arm waits for anyone or anything in its way.
   if(space&&!space.swing(was,arm)){
    Object.assign(arm,was);state.held+=dt/rate;state.waited+=dt/rate;
    if(state.held>2+tried*4&&around())continue;
    // Each waiting for the other. Swing back over the pit, let it by, then
    // try again.
    if(state.phase==='swing'&&state.held>8){state.held=0;begin('yield',2.5,{...polar(state.from),height:Math.max(2.6,top(state.from)+1.6),curl:1})}
    else if(state.phase==='yield'&&state.held>6){state.held=0;swing()}
    // Empty, with something parked close behind the bucket: draw it in and up,
    // then reach out again.
    else if(state.phase==='aim'&&state.from&&state.held>5){state.held=0;begin('draw',1.2,{radius:Math.max(3.3,was.radius-1.4),height:Math.max(3.1,was.height)})}
    else if(state.phase==='draw'&&state.held>5){state.held=0;reach()}
    return;
   }
   state.held=0;dt-=step;time+=step;
   if(state.phase==='tip'){
    pour();
   }
   if(time>=duration){released=landed=0;if(!['yield','draw'].includes(state.phase))state.waited=0;next()}
  }
 }
 return state;
}
