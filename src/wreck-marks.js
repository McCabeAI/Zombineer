// Road damage lives in the ground texture. Keep hulls, fallen bikes and
// dislodged turrets separate from it and from each other.
import {rng,TAU} from './valley.js';
import {fleet,vehicleSizes} from './fleet.js';

const wrecks=fleet.vehicles.filter(p=>p.damage==='burned'||p.damage==='impact');
const bus=wrecks.find(p=>p.type==='rammedBus');
const pileup=wrecks.find(p=>p.scene==='pileup'&&p.type==='sideTruck');

function smear(g,x,z,w,d,core,edge){
 g.save();g.translate(x,z);g.scale(w,d);
 const a=g.createRadialGradient(0,0,.14,0,0,1);
 a.addColorStop(0,core);a.addColorStop(.67,edge);a.addColorStop(1,'#20171200');
 g.fillStyle=a;g.fillRect(-1,-1,2,2);g.restore();
}

// Grit and flecks of broken glass nearest the impact, in metre units.
function flecks(g,rand,x,z,span,n,ash){
 for(let i=0;i<n;i++){
  const r=span*(.28+rand()**2),a=rand()*TAU,t=.023+rand()**3*.115;
  const u=x+r*Math.cos(a),v=z+r*Math.sin(a);
  g.fillStyle=ash?(i%4?'#21191496':'#99552b96'):['#1d2529bc','#d8efe6b8','#698d90de','#362927ac'][i%4];
  g.beginPath();g.moveTo(u,v-t);g.lineTo(u+t,v+.2*t);g.lineTo(u-t*(.38+rand()),v+t);
  g.closePath();g.fill();
 }
}

function tracks(g,x,z,tx,tz,u,v,w,d){
 // Offset a pair of curved tyre marks, fading towards the approach.
 const dx=u-x,dz=v-z,n=Math.hypot(dx,dz);
 const ink=g.createLinearGradient(x,z,u,v);
 ink.addColorStop(0,'#29222400');ink.addColorStop(.45,'#27232764');ink.addColorStop(1,'#201c20ac');
 g.strokeStyle=ink;g.lineCap='butt';
 for(const side of [-1,1]){
  const h=side*w/n;
  for(const offset of [0,d*.64]){
   g.lineWidth=offset?d*.23:d;
   g.beginPath();g.moveTo(x-dz*h,z+dx*h+offset);
   g.quadraticCurveTo(tx-dz*h,tz+dx*h+offset,u-dz*h,v+dx*h+offset);
   g.stroke();
  }
 }
}

function collision(g,s){
 const rand=rng(4201);
 g.save();g.translate(pileup.x,pileup.z);
 tracks(g,-22,-.66,-13,-.41,-7,-1.6,.69,.17);
 tracks(g,21,1.86,12,2.19,5,1.2,.76,.18);
 tracks(g,16,-1.18,5,-2.15,-.65,.68,1.05,.26);
 tracks(g,-5,1.43,-1,2.22,1.3,-5.83,.73,.145);
 smear(g,0,1,5.6,4.8,'#352822a1','#46312d46');
 if(s>3){
  flecks(g,rand,-3,.32,2.35,46,false);
  flecks(g,rand,3,2.62,2.6,41,false);
  flecks(g,rand,-.14,4.92,1.91,32,true);
  // Gouges left by the edge of the sliding box and rims.
  for(let i=0;i<12;i++){
   const z=rand()*4-1.2,x=rand()*3;
   g.lineWidth=.025+rand()*.054;
   g.strokeStyle=i%3?'#32241f8f':'#edcf975c';
   g.beginPath();g.moveTo(x,z);g.quadraticCurveTo(x+3,z-1,x+5+rand()*3,z-1.2);
   g.stroke();
  }
 }
 g.restore();
}

// A single bus-width braking trail runs through the empty channel. Short
// scrapes fan away from it, ending under the cars thrown to either side.
function runout(g,s){
 const rand=rng(8875);
 g.save();g.translate(bus.x,bus.z);
 tracks(g,-67,1.3,-49,.74,-33,.09,.94,.24);
 tracks(g,-36,.12,-27,-.44,-14,-.98,.94,.24);
 tracks(g,-19,-.78,-7,-1.65,-2,-.58,.94,.27);
 for(const [x,z,dx] of [[-35,-8,8],[-31,5,6],[-23,-5,5],[-15,6,7],[-12,-7,6],[-5,4,6],[1,-3,5],[6,2,8]]){
  tracks(g,x-dx,.2,x-2,.45*z,x,z,.71,.145);
 }
 for(const [x,z] of [[-34,.4],[-24,-.7],[-15,-.4],[-8,-.9],[-1,.31],[4.8,1.3]]){
  smear(g,x,z,3.1,1.7,'#28202478','#43342b3a');
  if(s<3)continue;
  flecks(g,rand,x,z,2.3,44,false);
  // Scraps of glass and paint stand out against the dark rubber.
  for(let i=0;i<11;i++){
   const y=z+rand()*3-1.3,l=x-3+rand()*5;
   g.lineWidth=.024+rand()*.055;
   g.strokeStyle=i%4?'#291c1db0':'#f6d9a38a';
   g.beginPath();g.moveTo(l,y);g.lineTo(l+rand()*3,y+rand()*.5-.25);g.stroke();
   g.fillStyle=['#f38024','#26252c','#ffe7b1','#a5ced3','#b33e26'][i%5];
   g.beginPath();g.moveTo(l,y);g.lineTo(l+.08+rand()*.26,y-.1);g.lineTo(l+.12,y+.08);g.fill();
  }
 }
 g.restore();
}

export function paintWrecks(g,box,s){
 if(s<.85)return;
 const {x0,x1,z0,z1}=box;
 const visible=(p,r)=>p.x>x0-r&&p.x<x1+r&&p.z>z0-r&&p.z<z1+r;
 if(bus&&visible(bus,70))runout(g,s);
 if(pileup&&visible(pileup,24))collision(g,s);
 for(const p of wrecks){
  if(!visible(p,16))continue;
  const {x,z,yaw,damage,pose,type}=p,[w,d]=vehicleSizes[type];
  const rand=rng(Math.round(x*1057+z*231));
  g.save();g.translate(x,z);
  if(p.approach){
   const {heading,shoulder}=p.approach;
   g.save();g.rotate(-heading);
   tracks(g,-shoulder,-d-6,-shoulder,-d*.56,0,0,Math.min(.93,w*.3),.15);
   g.restore();
  }
  g.rotate(-yaw);
  if(damage==='burned'){
   const tank=type==='tankWreck',loose=pose==='detached';
   if(loose)g.translate(0,-1.65);
   const width=w*(tank?1.42:loose?.77:1.17),depth=loose?2.25:d*.83;
   smear(g,0,0,width,depth,'#120f10cf','#21171880');
   for(let j=0;j<15;j++){
    const a=j*2.4+.37*rand(),r=.41+.49*rand();
    smear(g,Math.sin(a)*width*r,Math.cos(a)*depth*r,width*(.16+rand()*.26),depth*(.1+rand()*.26),'#291e18b3','#34231a58');
   }
   if(s>3)flecks(g,rand,0,0,width,tank?56:24,true);
  }else{
   const u=pose==='side'?w*.39:0,v=d*.32;
   smear(g,u,v,w*.82,w*.75,'#1c1a1ea7','#37292568');
   if(s>3&&type!=='fallenBike')flecks(g,rand,u,v,1.59,18,false);
  }
  g.restore();
 }
}
