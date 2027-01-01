import {RISE,RUN,worldAt,clamp} from './camera.js';
import {REACH_MIN,REACH_MAX} from './soil.js';

export const mass=kg=>kg>=1000?(kg/1000).toFixed(2).replace(/0$/,'')+' t':Math.round(kg)+' kg';
const gold='#ffcf4c',mint='#74f4c3',ink='#183435';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function suggestion(job){
 if(job.last||job.to||job.phase==='park')return;
 return job.from?{x:job.from.x>0?-5:5,z:3.25}:{x:-5,z:3.25};
}
export function location(site,p){
 return {x:site.x+p.x,z:site.z+p.z};
}

// March the screen ray from the foreground to the first soil surface.
// Projecting straight onto the original plane misses the top of a heap.
export function pickSoil(site,{w,h,cam},x,y){
 const world=worldAt(cam,x,y,w,h),u=world.x-site.x,z=world.z-site.z;
 const {job,soil}=site;
 for(const tag of site.tags??[]){
  if(Math.abs(x-tag.x)<tag.half&&Math.abs(y-tag.y)<15)return tag.point;
 }
 // A finger on the crest or lip of the last job can select its centre
 // even if the near wall of the pit occludes the deepest point.
 if(job.last)for(const p of [job.last.to,job.last.from]){
  const b=p.z*RISE,a=b-soil.height(p.x,p.z)*RUN;
  const dy=z*RISE-clamp(z*RISE,Math.min(a,b),Math.max(a,b));
  if(Math.hypot(u-p.x,dy)<clamp(16/cam.zoom,.5,.92))return p;
 }
 let v=z;
 for(let d=4;d>=-2.4;d-=.05){
  v=z+d*RUN/RISE;
  if(d<=soil.height(u,v)+.00001)break;
 }
 const r=Math.hypot(u,v);
 // Small forgiveness band along the two dashed limits.
 if(r<REACH_MIN-.3||r>REACH_MAX+.3)return;
 const k=clamp(r,REACH_MIN,REACH_MAX)/r;
 return {x:u*k,z:v*k};
}

export function digGuides(site,g,dims,screen){
 const {job,soil}=site,s=dims.cam.zoom;
 const project=(p,height=0)=>screen(location(site,p),dims,height);
 const [cx,cy]=screen(site,dims),hint=suggestion(job);
 site.tags=[];
 const aiming=!job.to&&job.phase!=='park';
 g.save();
 if(aiming){
  g.setLineDash([5,6]);
  for(const r of [REACH_MIN,REACH_MAX]){
   g.beginPath();
   // Keep the rear half of the inner ring behind the cab.
   g.ellipse(cx,cy,r*s,r*s*RISE,0,r===REACH_MIN?.19:0,r===REACH_MIN?Math.PI-.19:Math.PI*2);
   g.lineWidth=3;g.strokeStyle='#381f1090';g.stroke();
   g.lineWidth=1.45;g.strokeStyle='#fff3bbd9';g.stroke();
  }
  g.setLineDash([]);
 }
 function cross(p,color,large){
  const [x,y]=project(p,soil.height(p.x,p.z)),r=large?15:9;
  g.save();g.translate(x,y);
  g.beginPath();g.arc(0,0,r,0,Math.PI*2);
  g.fillStyle='#183435aa';g.fill();g.strokeStyle=ink;g.lineWidth=5;g.stroke();
  g.strokeStyle=color;g.lineWidth=2.5;g.stroke();
  for(let j=0;j<4;j++){
   g.rotate(Math.PI/2);g.beginPath();g.moveTo(r*.52,0);g.lineTo(r*1.24,0);g.stroke();
  }
  g.beginPath();g.arc(0,0,2,0,Math.PI*2);g.fillStyle=color;g.fill();g.restore();
 }
 if(hint)cross(hint,job.from?mint:gold,true);
 if(job.to&&job.phase!=='tip')cross(job.to,mint,false);
 if(job.last&&job.phase==='idle'){
  const {from,to,pile,depth,left}=job.last;
  const tag=(p,label,color)=>{
   const [x,y]=project(p),w=g.measureText(label).width+16;
   // Behind the machine, put the tag above the crest, clear of the cab.
   const cy=p.z< -1.9?y-s*Math.max(1,soil.height(p.x,p.z)*RUN)-20:y+s*.99+20;
   site.tags.push({x,y:cy,half:w/2,point:p});
   g.beginPath();g.roundRect(x-w/2,cy-12,w,23,7);
   g.fillStyle=ink;g.fill();g.lineWidth=1;g.strokeStyle=color;g.stroke();
   g.fillStyle=color;g.fillText(label,x,cy);
  };
  g.font='bold 12px system-ui';g.textAlign='center';g.textBaseline='middle';
  if(depth>.01)tag(from,depth.toFixed(2)+' m',gold);
  else if(dist(from,to)>3){
   if(left>.01)tag(from,mass(left),gold);
  }
  tag(to,mass(pile),mint);
 }
 g.restore();
}
