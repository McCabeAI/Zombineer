import {RISE,RUN,clamp} from './camera.js';
import {REACH_MAX,REACH_MIN} from './soil.js';
import {depthLabel,feet} from './units.js';
import {location} from './dig-field.js';
import {LANDING,WIDE,crestHeight,grade,place} from './ramp.js';

const compact=h=>Number(feet(h).toFixed(1));
const gold='#ffd459',sky='#9be8ff',mint='#74f4c3',ink='#143737';
export function drawPlan(g,dims,site,screen,{raising=false,plan,cells,edges,phase,stroke,job,ramp}){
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
 if(phase==='done'&&plan.raise){
  // What most of it came to, not its one highest lump.
  const order=plan.points.filter(p=>!(p.top<plan.level)).sort((a,b)=>site.soil.height(a.x,a.z)-site.soil.height(b.x,b.z)),p=plan.ramp?place(plan.ramp,plan.ramp.run):order[order.length>>1],h=plan.ramp?crestHeight(site.soil,plan.ramp):site.soil.height(p.x,p.z),[u,v]=project(p,h);
  tag(u,v-(plan.ramp?52:18),h>.08?(plan.ramp?compact(h)+' ft':depthLabel(h))+' high':'Level',sky);
  g.restore();return;
 }
 if(phase==='done'){
  const p=plan.points.reduce((best,q)=>site.soil.depth(q.x,q.z)>site.soil.depth(best.x,best.z)?q:best);
  const [u,v]=project(p),[a,b]=project(plan.to);
  const h=site.soil.height(plan.to.x,plan.to.z);
  tag(u,v+21,depthLabel(site.soil.depth(p.x,p.z))+(plan.graded?' max':' deep'),gold);
  if(h>.01)tag(a,b-h*RUN*s-16,depthLabel(h)+' high',mint);
  g.restore();return;
 }
 // The ground tells the story of a ramp. Lines would only cover the machine.
 if(phase==='work'&&plan.ramp){g.restore();return}
 g.save();
 g.translate(x,y);g.scale(s,s*RISE);
 if(phase==='plan'){
  g.beginPath();
  for(const r of [REACH_MAX,REACH_MIN]){g.moveTo(r,0);g.arc(0,0,r,0,Math.PI*2)}
  g.fillStyle='#ffde7022';g.fill('evenodd');
  g.setLineDash([5/s,5/s]);g.strokeStyle='#382810a8';g.lineWidth=3/s;g.stroke();
  g.strokeStyle='#fff2b8';g.lineWidth=1.6/s;g.stroke();g.setLineDash([]);
 }
 if(cells.size){
  // Draw equal-depth strips with a single fill to keep their seams clean.
  const tones=['#ffbd21a8','#fff097ad','#ffd451bb','#ffb53cbe','#fc9136c9','#ed692ccc'];
  const bands=tones.map(()=>[]);
  for(const p of cells.values()){
   const band=phase==='work'||p.grade===undefined?0:Math.min(5,1+Math.floor(5*p.grade/(ramp?.deep||site.soil.maxDepth)));
   bands[band].push(p);
  }
  bands.forEach((points,i)=>{
   if(!points.length)return;
   g.beginPath();
   for(const p of points)g.rect(p.x-step/2,p.z-step/2,step,step);
   g.fillStyle=raising?(phase==='work'?'#8fe3ff10':'#6fcdf24d'):phase==='work'?'#ffcb3f19':tones[i];g.fill();
  });
  g.beginPath();
  for(const [a,b,c,d] of edges){g.moveTo(a,b);g.lineTo(c,d)}
  g.strokeStyle=raising?'#123f52':'#704111';g.lineWidth=3.8/s;g.stroke();
  g.strokeStyle=raising?sky:gold;g.lineWidth=2/s;g.stroke();
 }
 if(stroke&&!stroke.moving){
  g.beginPath();g.arc(stroke.last.x,stroke.last.z,.78,0,Math.PI*2);
  g.fillStyle=stroke.erase?'#ff745989':'#fff2a540';g.fill();
  g.lineWidth=2/s;g.strokeStyle='#fffad3';g.stroke();
 }
 g.restore();
 // Show how high it will stand: the same outline, lifted to the finished top.
 if(plan?.ramp&&cells.size&&phase==='plan'){
  const r=plan.ramp,end=r.run+LANDING,lift=(s,l)=>project(place(r,s,l),grade(r,s));
  const face=(list,fill)=>{g.beginPath();list.forEach(([u,v],i)=>i?g.lineTo(u,v):g.moveTo(u,v));g.closePath();g.fillStyle=fill;g.fill();g.strokeStyle='#123f52';g.lineWidth=3.4;g.stroke();g.strokeStyle='#dff8ff';g.lineWidth=1.8;g.stroke()};
  for(const l of [-WIDE,WIDE])face([lift(0,l),lift(r.run,l),lift(end,l),project(place(r,end,l))],'#4fa5c488');
  face([lift(0,-WIDE),lift(r.run,-WIDE),lift(r.run,WIDE),lift(0,WIDE)],'#a5ecff8c');
  face([lift(r.run,-WIDE),lift(end,-WIDE),lift(end,WIDE),lift(r.run,WIDE)],'#c9f5ffa0');
  // Which way is up.
  const [ax,ay]=lift(r.run*.2,0),[bx,by]=lift(r.run*.85,0),angle=Math.atan2(by-ay,bx-ax);
  g.strokeStyle=ink;g.lineWidth=3;g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke();
  g.save();g.translate(bx,by);g.rotate(angle);g.beginPath();g.moveTo(-9,-6);g.lineTo(0,0);g.lineTo(-9,6);g.stroke();g.restore();
  const [tu,tv]=lift(end,0);tag(tu,tv-26,plan.ft+' ft high',sky);
 }else if(raising&&plan?.level>0&&!plan.ramp&&cells.size&&phase!=='done'){
  const up=plan.level*RUN*s;
  g.save();g.translate(x,y-up);g.scale(s,s*RISE);
  if(phase==='plan'){g.beginPath();for(const p of cells.values())g.rect(p.x-step/2,p.z-step/2,step,step);g.fillStyle='#a5ecff8c';g.fill()}
  g.beginPath();for(const [a,b,c,d] of edges){g.moveTo(a,b);g.lineTo(c,d)}
  g.strokeStyle='#123f52';g.lineWidth=3.8/s;g.stroke();g.strokeStyle='#dff8ff';g.lineWidth=2/s;g.stroke();g.restore();
 }
 if(ramp&&phase==='plan'){
  const [ax,ay]=project(ramp.a),[bx,by]=project(ramp.b);
  const angle=Math.atan2(by-ay,bx-ax);
  g.strokeStyle=ink;g.lineWidth=2.5;
  g.beginPath();g.moveTo(ax,ay);g.lineTo(bx,by);g.stroke();
  g.save();g.translate(bx,by);g.rotate(angle);
  g.beginPath();g.moveTo(-8,-5);g.lineTo(0,0);g.lineTo(-8,5);g.stroke();g.restore();
  g.beginPath();g.arc(ax,ay,4,0,2*Math.PI);g.fillStyle=ink;g.fill();
  const y=(ay+by)/2;
  const caption=(ramp.match?'Matched  ':'')+compact(ramp.from)+' → '+compact(ramp.to)+' ft';
  tag((ax+bx)/2,y+(y>=project({x:0,z:0})[1]?32:-32),caption,gold);
 }
 let handle;
 if(plan?.to){
  for(const q of plan.source?.pits.slice(1)??[]){
   const [a,b]=project(q);g.beginPath();g.ellipse(a,b,q.r*s,q.r*s*RISE,0,0,Math.PI*2);
   g.fillStyle=phase==='work'?'#36d79816':'#16cf9e48';g.fill();g.setLineDash([6,4]);g.lineWidth=2;g.strokeStyle=mint;g.stroke();g.setLineDash([]);
  }
  const [u,base]=project(plan.to),r=s*plan.radius;
  let v=base;
  const color=plan.error?'#ff8563':mint;
  g.beginPath();g.ellipse(u,v,r,r*RISE,0,0,Math.PI*2);
  // A mound shows itself, so the ramp only rings it.
  g.fillStyle=phase==='work'||plan.ramp?'#36d79816':plan.error?'#e0443b69':'#16cf9e68';g.fill();
  g.setLineDash([6,4]);g.lineWidth=4;g.strokeStyle='#16333188';g.stroke();
  g.strokeStyle=color;g.lineWidth=2;g.stroke();g.setLineDash([]);
  if(phase==='plan'&&plan.ramp)tag(u,v+r*RISE+4,plan.short?'Too small':'Uses this mound',color);
  else if(phase==='plan'){
   if(plan.stackedKg)v-=s*RUN*Math.max(0,site.soil.height(plan.to.x,plan.to.z));
   const label=plan.haul&&!stroke?.moving?(plan.raise?'Truck brings dirt':'Truck takes it away'):plan.raise?(stroke?.moving?'Dig here':'Dirt from here'):plan.error?'Move pile':plan.stackedKg?'Stack here':stroke?.moving?'Drop here':'Move pile';
   const cy=v-(plan.stackedKg?39:Math.max(39,Math.min(68,r*RISE+13)));
   const cx=clamp(u,49,dims.w-49);
   g.beginPath();g.moveTo(u,v);g.lineTo(cx,cy);g.strokeStyle=ink;g.lineWidth=3;g.stroke();
   const width=tag(cx,cy,label,color);
   handle={x:u,y:v,cx,cy,width};
   g.beginPath();g.arc(u,v,17,0,Math.PI*2);g.fillStyle=ink;g.fill();
   g.lineWidth=2;g.strokeStyle=color;g.stroke();
   g.save();g.translate(u,v);g.beginPath();
   for(let i=0;i<4;i++){
    g.rotate(Math.PI/2);
    g.moveTo(0,0);g.lineTo(10,0);g.moveTo(7,3);g.lineTo(10,0);g.lineTo(7,-3);
   }
   g.stroke();g.restore();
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
