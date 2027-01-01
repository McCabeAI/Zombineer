import {RISE,RUN,clamp} from './camera.js';
import {REACH_MAX,REACH_MIN} from './soil.js';
import {depthLabel} from './units.js';
import {location} from './dig-field.js';

const gold='#ffd459',mint='#74f4c3',ink='#143737';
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
  const p=plan.points.find(q=>site.soil.depth(q.x,q.z)>=plan.depth-.005)??plan.points[0];
  const [u,v]=project(p),[a,b]=project(plan.to);
  const h=site.soil.height(plan.to.x,plan.to.z);
  tag(u,v+21,depthLabel(site.soil.depth(p.x,p.z))+' deep',gold);
  if(h>.01)tag(a,b-h*RUN*s-16,depthLabel(h)+' high',mint);
  g.restore();return;
 }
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
  g.beginPath();
  for(const p of cells.values())g.rect(p.x-step/2,p.z-step/2,step,step);
  g.fillStyle=phase==='work'?'#ffcb3f19':'#ffbd21a8';g.fill();
  g.beginPath();
  for(const [a,b,c,d] of edges){g.moveTo(a,b);g.lineTo(c,d)}
  g.strokeStyle='#704111';g.lineWidth=3.8/s;g.stroke();
  g.strokeStyle=gold;g.lineWidth=2/s;g.stroke();
 }
 if(stroke&&!stroke.moving){
  g.beginPath();g.arc(stroke.last.x,stroke.last.z,.78,0,Math.PI*2);
  g.fillStyle=stroke.erase?'#ff745989':'#fff2a540';g.fill();
  g.lineWidth=2/s;g.strokeStyle='#fffad3';g.stroke();
 }
 g.restore();
 let handle;
 if(plan?.to){
  const [u,v]=project(plan.to),r=s*plan.radius;
  const color=plan.error?'#ff8563':mint;
  g.beginPath();g.ellipse(u,v,r,r*RISE,0,0,Math.PI*2);
  g.fillStyle=phase==='work'?'#36d79816':plan.error?'#e0443b69':'#16cf9e68';g.fill();
  g.setLineDash([6,4]);g.lineWidth=4;g.strokeStyle='#16333188';g.stroke();
  g.strokeStyle=color;g.lineWidth=2;g.stroke();g.setLineDash([]);
  if(phase==='plan'){
   const label=plan.error?'Move farther':stroke?.moving?'Drop here':'Move pile';
   const cy=v-Math.max(39,Math.min(68,r*RISE+13));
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
