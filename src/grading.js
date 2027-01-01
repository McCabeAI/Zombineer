import {paint} from './earthwork.js';
import {REACH_MIN,REACH_MAX} from './soil.js';

// The profile runs down the middle of a brush-wide straight pass. A step
// is trimmed back to the first deep edge. Continuing the line into that
// edge instead would leave a vertical lip or require soil that isn't there.
export function smoothPass(soil,cells,a,b,ft){
 const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
 if(length<soil.step*3)return {error:'Drag farther to set the slope'};
 const t=Math.max(0,Math.min(1,-(a.x*dx+a.z*dz)/(length*length)));
 if(Math.hypot(a.x+dx*t,a.z+dz*t)<REACH_MIN||Math.hypot(a.x,a.z)>REACH_MAX||
    Math.hypot(b.x,b.z)>REACH_MAX)return {error:'Keep the ramp between the rings'};
 const band=new Map(),samples=[];
 paint(band,a,b,soil.step);
 let shallow=Infinity,deep=0;
 for(const [id,p] of band){
  const along=((p.x-a.x)*dx+(p.z-a.z)*dz)/length;
  const u=Math.max(0,Math.min(length,along));
  const old=cells.get(id);
  const depth=Math.max(soil.depth(p.x,p.z),old?(old.grade??ft*.3048):0);
  samples.push({p,id,u,depth});
  shallow=Math.min(shallow,depth);deep=Math.max(deep,depth);
 }
 // On unworked ground the selected depth defines the downhill end.
 // For a step, either drag direction matches the two existing levels.
 const match=deep-shallow>.01;
 const stop=match?deep:ft*.3048;
 if(!match&&shallow>=stop-1e-6)return {error:'Drag over a step or choose a deeper cut'};
 samples.sort((p,q)=>p.u-q.u||q.depth-p.depth);
 const profile=[];
 for(const sample of samples){
  const {u}=sample;
  if(profile.length&&u-profile.at(-1).u<1e-7)continue;
  const depth=match?sample.depth:shallow+(stop-shallow)*u/length;
  // The least concave depth profile stays below every exposed shelf.
  // It can remove high ground, but never raises a low point for free.
  while(profile.length>1){
   const l=profile.at(-2),r=profile.at(-1);
   if((r.depth-l.depth)*(u-r.u)>(depth-r.depth)*(r.u-l.u)+1e-10)break;
   profile.pop();
  }
  profile.push({u,depth});
 }
 let i=1,changed=false;
 for(const {p,id,u,depth} of samples){
  while(i<profile.length-1&&u>profile[i].u)i++;
  const left=profile[i-1],right=profile[i];
  const ratio=Math.min(1,(u-left.u)/(right.u-left.u));
  const grade=Math.max(depth,left.depth+(right.depth-left.depth)*ratio);
  if(grade>depth+1e-7)changed=true;
  cells.set(id,{...p,grade});
 }
 const from=profile[0].depth,to=profile.at(-1).depth;
 return {a,b,from,to,match,deep:stop,changed};
}
