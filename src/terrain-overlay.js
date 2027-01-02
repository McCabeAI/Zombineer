import {RISE,RUN,clamp,relief,hilly} from './camera.js';
import {REACH_MAX,REACH_MIN} from './soil.js';
import {feet} from './units.js';
import {location} from './dig-field.js';
import {crestHeight,place} from './ramp.js';
import {BAND} from './shape.js';
import {grid} from './earthwork.js';

const compact=h=>Number(feet(h).toFixed(1));
// The height of the natural ground at the corners of the drawing's cells.
let around='';const lifts=new Map();
function lift(site,i,j){
 const at=site.x+','+site.z;if(at!==around||lifts.size>60000){lifts.clear();around=at}
 const k=grid(i,j);let h=lifts.get(k);
 if(h===undefined)lifts.set(k,h=relief.height(site.x+(i-.5)*site.soil.step,site.z+(j-.5)*site.soil.step));
 return h;
}
const gold='#ffd459',sky='#9be8ff',mint='#74f4c3',ink='#143737';
export function drawPlan(g,dims,site,screen,{plan,cells,edges,phase,stroke,job}){
 const s=dims.cam.zoom,step=site.soil.step;
 const project=(p,h=0)=>screen(location(site,p),dims,h);
 const [x,y]=screen(site,dims);
 g.save();
 g.textAlign='center';g.textBaseline='middle';g.font='850 12px system-ui';
 function tag(u,v,label,color){
  const width=g.measureText(label).width+18;
  if(u>=0&&u<=dims.w)u=clamp(u,width/2+4,dims.w-width/2-4);
  g.beginPath();g.roundRect(u-width/2,v-12,width,24,8);
  g.fillStyle=ink;g.fill();g.lineWidth=1.4;g.strokeStyle=color;g.stroke();
  g.fillStyle=color;g.fillText(label,u,v);
  return width;
 }
 if(phase==='done'){
  const {soil}=site,deep=plan.raise?plan.cuts??[]:plan.points,slope=plan.ramp??plan.finish;
  // What most of the top came to, not its one highest lump.
  if(plan.raise&&plan.points.length&&plan.level>0){
   const order=plan.points.filter(p=>!(p.top<plan.level-.02)).sort((a,b)=>soil.height(a.x,a.z)-soil.height(b.x,b.z));
   const p=slope?place(slope,slope.run):order[order.length>>1]??plan.points[0],h=slope?crestHeight(soil,slope):soil.height(p.x,p.z),[u,v]=project(p,h);
   if(h>.08)tag(u,v-(slope?52:18),compact(h)+' ft high',sky);
  }else if(plan.raise&&plan.points.length){const [u,v]=project(plan.center);tag(u,v-18,'Level',sky)}
  if(deep.length){
   const p=deep.reduce((best,q)=>soil.depth(q.x,q.z)>soil.depth(best.x,best.z)?q:best),[u,v]=project(p);
   if(soil.depth(p.x,p.z)>.05)tag(u,v+21,compact(soil.depth(p.x,p.z))+' ft deep',gold);
  }
  const h=plan.raise&&!plan.spoil?0:soil.height(plan.to.x,plan.to.z);
  if(h>.01){const [a,b]=project(plan.to);tag(a,b-h*RUN*s-16,compact(h)+' ft high',mint)}
  g.restore();return;
 }
 // While the bulldozer shapes a slope, lines would only cover it.
 if(phase==='work'&&(plan.ramp||job.finishing)){g.restore();return}
 g.save();
 g.translate(x,y);g.scale(s,s*RISE);
 if(phase==='plan'&&!site.open){
  g.beginPath();
  for(const r of [REACH_MAX,REACH_MIN]){g.moveTo(r,0);g.arc(0,0,r,0,Math.PI*2)}
  g.fillStyle='#ffde7022';g.fill('evenodd');
  g.setLineDash([5/s,5/s]);g.strokeStyle='#382810a8';g.lineWidth=3/s;g.stroke();
  g.strokeStyle='#fff2b8';g.lineWidth=1.6/s;g.stroke();g.setLineDash([]);
 }
 g.restore();g.save();
 // Every corner sits on the ground it marks.
 const real=hilly(s,dims.w,dims.h),base=real?relief.height(dims.cam.x,dims.cam.z):0;
 const sx=dims.w/2+(site.x-dims.cam.x)*s,sy=dims.h/2+(site.z-dims.cam.z)*s*RISE;
 const corner=(i,j)=>[sx+(i-.5)*step*s,sy+(j-.5)*step*s*RISE-(real?(lift(site,i,j)-base)*RUN*s:0)];
 const index=v=>Math.round(v/step+.5);
 // Trees that come down first.
 if(phase==='plan'&&plan.clearing)for(const t of plan.clearing.trees){
  const [u,v]=project({x:t.x-site.x,z:t.z-site.z}),r=Math.max(5,.9*t.scale*s);
  g.beginPath();g.ellipse(u,v,r,r*RISE,0,0,Math.PI*2);g.strokeStyle='#382810';g.lineWidth=5;g.stroke();g.strokeStyle='#ff8a3c';g.lineWidth=2.6;g.stroke();
 }
 if(cells.size){
  // Blue goes up, gold goes down. Deeper colour means a bigger change.
  for(const up of [true,false])for(const big of [false,true]){
   g.beginPath();
   for(const p of cells.values()){
    const d=(p.top??0)-(phase==='plan'?site.soil.height(p.x,p.z):0);
    if(d>0===up&&Math.abs(d)>.6===big){const i=Math.round(p.x/step),j=Math.round(p.z/step);g.moveTo(...corner(i,j));g.lineTo(...corner(i+1,j));g.lineTo(...corner(i+1,j+1));g.lineTo(...corner(i,j+1))}
   }
   g.fillStyle=phase==='work'?(up?'#8fe3ff10':'#ffcb3f19'):up?(big?'#58bfe666':'#6fcdf24d'):big?'#f58a2cc4':'#ffc93ca8';g.fill();
  }
  g.beginPath();
  for(const [a,b,c,d] of edges){g.moveTo(...corner(index(a),index(b)));g.lineTo(...corner(index(c),index(d)))}
  g.strokeStyle='#3b3320';g.lineWidth=3.8;g.stroke();
  g.strokeStyle='#fff0b4';g.lineWidth=2;g.stroke();
 }
 if(stroke&&!stroke.moving){
  const size=stroke.smoothing?BAND:.78;g.beginPath();
  for(let n=0;n<=32;n++){const a=n*Math.PI/16;g.lineTo(...project({x:stroke.last.x+Math.cos(a)*size,z:stroke.last.z+Math.sin(a)*size}))}
  g.fillStyle=stroke.erase?'#ff745989':'#fff2a540';g.fill();
  g.lineWidth=2;g.strokeStyle='#fffad3';g.stroke();
 }
 g.restore();
 // Show how high it will stand: the drawn surface, lifted to its finished top.
 if(cells.size&&phase==='plan'){
  const top=p=>p.top??0,at=(i,j)=>cells.get(grid(i,j)),list=[...cells.values()].filter(p=>top(p)>.04).sort((a,b)=>a.z-b.z);
  // Corners are shared, so a slope comes out as one sheet.
  const corner=(i,j,own)=>{let sum=0,n=0;for(const [u,v] of [[i,j],[i-1,j],[i,j-1],[i-1,j-1]]){const q=at(u,v);if(q&&Math.abs(top(q)-own)<.2){sum+=top(q);n++}}return n?sum/n:own};
  const wall=new Path2D,sheet=new Path2D,rim=new Path2D;
  for(const p of list){
   const i=Math.round(p.x/step),j=Math.round(p.z/step),h=top(p),c=[[0,0],[1,0],[1,1],[0,1]].map(([a,b])=>[p.x+(a-.5)*step,p.z+(b-.5)*step,corner(i+a,j+b,h)]);
   const to=([x,z,h])=>project({x,z},h),q=c.map(to);
   sheet.moveTo(...q[0]);for(const v of q.slice(1))sheet.lineTo(...v);sheet.closePath();
   for(const [k,u,v] of [[0,0,-1],[1,1,0],[2,0,1],[3,-1,0]]){
    const near=at(i+u,j+v),low=near?top(near):Math.max(0,site.soil.height(p.x+u*step,p.z+v*step));if(h-low<.2)continue;
    const a=c[k],b=c[(k+1)%4];rim.moveTo(...to(a));rim.lineTo(...to(b));
    if(k===2){wall.moveTo(...to(a));wall.lineTo(...to(b));wall.lineTo(...to([b[0],b[1],low]));wall.lineTo(...to([a[0],a[1],low]));wall.closePath()}
   }
  }
  g.fillStyle='#3f8fb0a8';g.fill(wall);g.fillStyle='#a5ecff8c';g.fill(sheet);
  g.strokeStyle='#123f52';g.lineWidth=3.4;g.stroke(rim);g.strokeStyle='#dff8ff';g.lineWidth=1.8;g.stroke(rim);
 }
 if(stroke?.smoothing&&phase==='plan'){
  // Which way it was dragged, and the heights it joins.
  const [ax,ay]=project(stroke.first),[bx,by]=project(stroke.last),angle=Math.atan2(by-ay,bx-ax);
  g.strokeStyle=ink;g.lineWidth=2.5;g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke();
  g.save();g.translate(bx,by);g.rotate(angle);g.beginPath();g.moveTo(-8,-5);g.lineTo(0,0);g.lineTo(-8,5);g.stroke();g.restore();
  g.beginPath();g.arc(ax,ay,4,0,2*Math.PI);g.fillStyle=ink;g.fill();
  if(stroke.levels){const say=h=>Math.abs(h)<.03?'level':compact(Math.abs(h))+' ft '+(h>0?'up':'down');tag((ax+bx)/2,(ay+by)/2-34,say(stroke.levels[0])+' → '+say(stroke.levels[1]),gold)}
 }
 let handle;
 if(plan?.to&&!plan.even){
  const dug=plan.source?.pits.length&&!plan.haul&&!stroke?.moving,[u,base]=project(plan.to),r=s*plan.radius;
  let v=base;
  const color=plan.error?'#ff8563':mint;
  g.beginPath();
  // Only the ground that really gets dug, or the whole foot of a pile.
  if(dug)for(const p of plan.source.nodes){const [a,b]=project(p);g.rect(a-step*s/2,b-step*s*RISE/2,step*s,step*s*RISE)}
  else g.ellipse(u,v,r,r*RISE,0,0,Math.PI*2);
  g.fillStyle=phase==='work'?'#36d79816':plan.error?'#e0443b69':'#16cf9e68';g.fill();
  if(!dug){g.setLineDash([6,4]);g.lineWidth=4;g.strokeStyle='#16333188';g.stroke();
  g.strokeStyle=color;g.lineWidth=2;g.stroke();g.setLineDash([])}
  if(phase==='plan'){
   const label=plan.haul&&!stroke?.moving?(plan.raise?'Truck brings dirt':'Truck takes it away'):plan.raise&&!plan.spoil?(stroke?.moving?'Dig here':'Dirt from here'):plan.error?'Move pile':plan.stackedKg?'Stack here':stroke?.moving?'Drop here':'Move pile';
   if(plan.stackedKg)v-=s*RUN*Math.max(0,site.soil.height(plan.to.x,plan.to.z));
   // The handle waits outside the rings, so it is never in the way of drawing.
   const half=g.measureText(label).width/2+9,far=(u,v)=>Math.hypot((u-x)/s,(v-y)/(s*RISE));let cx=clamp(u,half+4,dims.w-half-4),cy=v-39;
   if(!stroke?.moving){
    const a0=Math.atan2(plan.to.z,plan.to.x);
    for(let n=0;n<48;n++){
     const a=a0+(n%2?1:-1)*Math.ceil(n/2)*Math.PI/24,px=x+Math.cos(a)*s*8.7,py=y+Math.sin(a)*s*RISE*8.7+Math.sign(Math.sin(a))*8;
     if(px<half+4||px>dims.w-half-4||py<150||py>dims.h-(dims.h>540?250:130))continue;
     if([-half,0,half].every(d=>[-13,13].every(e=>far(px+d,py+e)>REACH_MAX+.15))){cx=px;cy=py;break}
    }
   }
   g.beginPath();g.moveTo(u,v);g.lineTo(cx,cy);g.strokeStyle=ink;g.lineWidth=4;g.stroke();g.strokeStyle=color;g.lineWidth=1.6;g.stroke();
   g.beginPath();g.arc(u,v,stroke?.moving?17:6,0,Math.PI*2);g.fillStyle=ink;g.fill();g.lineWidth=2;g.strokeStyle=color;g.stroke();
   const width=tag(cx,cy,label,color);
   handle={u,v,r:dug?0:r,base,cx,cy,width};
  }
 }
 if(phase==='work'&&job.workers.length){
  for(const p of job.workers){
   const [u,v]=project(p,p.lift+2.1);
   g.fillStyle=gold;g.beginPath();g.arc(u,v,3.5,0,Math.PI*2);g.fill();
  }
 }
 g.restore();return handle;
}
