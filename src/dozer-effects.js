import {actors} from './driver.js';
import {vehicleSizes} from './fleet.js';
import {rng,TAU} from './valley.js';

// Track centres and shoe spacing match the crawler in machinery.js.
const pitch=.315;
export function dozerEffects(){
 let marks,bits,rand,last,spacing,scrape,slip,puff;
 const disturbed=new Set(),landed=new Set();
 function reset(){
  disturbed.clear();landed.clear();
  marks=[];bits=[];rand=rng(8083);last=null;
  spacing=slip=puff=0;scrape=.16;
 }
 reset();
 // Emit at the actual break and crown impact. A wreck can hit a tree
 // several metres to the side of the blade.
 function scatter(){
  for(const [item,q] of actors.scenery){
   if(q.loose&&!disturbed.has(q)){
    disturbed.add(q);
    for(let i=0;i<10;i++){
     const a=rand()*TAU,v=1+rand()*2;
     bits.push({x:item.x,z:item.z,vx:v*Math.cos(a),vz:v*Math.sin(a),
      age:0,life:.45+rand()*.42,soil:true});
    }
   }
   if(q.fallen&&!landed.has(q)){
    landed.add(q);
    const d=q.scale*(item.type==='tree'?3.5:3);
    for(let i=0;i<16;i++){
     const a=rand()*TAU,v=1+rand()*2.5;
     bits.push({x:q.x+d*Math.sin(q.yaw),z:q.z+d*Math.cos(q.yaw),vx:v*Math.cos(a),vz:v*Math.sin(a),
      age:0,life:.52+rand()*.43,leaf:i%2?'#91aa38':'#658c32'});
    }
   }
  }
 }
 function step(p,dt){
  const visible=marks.length||bits.length;
  for(const m of marks)m.age+=dt;
  while(marks.length&&marks[0].age>=5)marks.shift();
  for(let i=bits.length-1;i>=0;i--)if((bits[i].age+=dt)>=bits[i].life)bits.splice(i,1);
  if(p){
   if(actors.scenery)scatter();
   const {x,z,yaw,speed,load}=p,c=Math.cos(yaw),s=Math.sin(yaw);
   const at=(u,v)=>({x:x+c*u+s*v,z:z-s*u+c*v});
   const travel=last?Math.hypot(x-last.x,z-last.z):0;
   last={x,z};
   // Space prints by travel, including during a slow push or a dropped frame.
   if(travel>0&&travel<1){
    spacing+=travel;
    while(spacing>=pitch){
     spacing-=pitch;
     const back=speed<0?1.32+spacing:-2.64-spacing;
     const ends=[-1.01,1.01].flatMap(u=>[at(u-.32,back),at(u+.32,back)]);
     marks.push({ends,load,age:0});
    }
   }
   if(p.pushing&&speed>0){
    scrape-=travel;
    if(scrape<=0){
     scrape=1.25+rand()*1.8;
     // Scatter filings beyond the visible corner of the blade.
     const side=Math.abs(s)>.25?-Math.sign(s):rand()<.5?-1:1;
     for(let i=0;i<3;i++){
      const v=side*(3+rand()*2),back=.5+rand()*1.5;
      bits.push({...at(side*1.75,2.72),vx:c*v-s*back,vz:-s*v-c*back,
       age:0,life:.2+rand()*.18,spark:true});
     }
    }
   }else scrape=.16;
   // A jam kicks up a brief burst, then even a stalled machine goes quiet.
   slip=p.stalled?slip+dt:0;
   if(p.stalled?slip<.7:load>.65&&travel>.001){
    puff-=dt;
    if(puff<=0){
     puff=.11;
     for(const side of [-1,1]){
      const v=side*(1.1+rand()),back=.9+rand();
      bits.push({...at(side*1.27,-2.6),vx:c*v-s*back,vz:-s*v-c*back,
       age:0,life:.48+rand()*.35});
     }
    }
   }else puff=0;
  }else last=null;
  return !!(visible||marks.length||bits.length);
 }
 function draw(g,project,zoom){
  if(zoom<3||!marks.length&&!bits.length)return;
  // The overlay sits above the vehicles. Hide prints under the crawler
  // and under any wreck that has been pushed across an earlier pass.
  const cover=[];
  const ridge=actors.dig?.dozer;
  for(const [vehicle,p] of [...actors.moved,...ridge?[[ridge,ridge.pose]]:[]]){
   const [w,d]=vehicleSizes[vehicle.type],c=Math.abs(Math.cos(p.yaw)),s=Math.abs(Math.sin(p.yaw));
   const r=(w*c+d*s)/2,h=(w*s+d*c)/2;
   const [left,top]=project({x:p.x-r,z:p.z-h},w>2.35?3.1:2);
   const [right,bottom]=project({x:p.x+r,z:p.z+h});
   cover.push({left,top,right,bottom});
  }
  const hidden=([x,y])=>cover.some(b=>x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom);
  g.save();g.lineCap='butt';g.lineWidth=Math.max(1,.12*zoom);g.strokeStyle='#332821';
  for(const m of marks){
   g.globalAlpha=(.3+.16*m.load)*Math.min(1,(5-m.age)/2);
   g.beginPath();
   for(const i of [0,2]){
    const a=project(m.ends[i]),b=project(m.ends[i+1]);
    if(!hidden(a)&&!hidden(b)){g.moveTo(...a);g.lineTo(...b)}
   }
   g.stroke();
  }
  for(const b of bits){
   const t=b.age,f=t/b.life;
   const at=u=>project({x:b.x+b.vx*u,z:b.z+b.vz*u},b.leaf?4.9*u*(b.life-u)+.7*(1-f):b.spark?4.9*u*(b.life-u):.14+u*.7);
   const pos=at(t);
   if(hidden(pos))continue;
   if(b.leaf){
    g.globalAlpha=1-f*f;g.fillStyle=b.leaf;
    g.beginPath();g.ellipse(...pos,zoom*.11,zoom*.055,b.vx+7*t,0,TAU);g.fill();
   }else if(b.spark){
    g.lineCap='round';g.lineWidth=Math.max(1,.085*zoom);
    g.globalAlpha=1-f;g.strokeStyle=f<.5?'#fff3aa':'#f39337';
    g.beginPath();g.moveTo(...pos);g.lineTo(...at(Math.max(0,t-.07)));g.stroke();
   }else{
    g.globalAlpha=.34*(1-f);g.fillStyle=b.soil?'#b88450':'#e4bf89';
    g.beginPath();g.arc(...pos,zoom*(.17+.48*f),0,TAU);g.fill();
   }
  }
  g.restore();
 }
 return {step,draw,reset};
}
