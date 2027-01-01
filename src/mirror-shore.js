import {lakes,lakeEdge,mirror} from './region.js';
import {houseHill} from './headwaters.js';

const {PI,sin,cos,ceil,hypot,min,max}=Math;
const join=mirror.rim[124];
const gate=[houseHill.x,houseHill.z+90];
// This is a private drive. It never participates in the atlas road strokes.
// Interpolate x against z so a switch in direction can't double back at a bend.
const controls=[join,[9402,-35670],[9378,-35728],[9320,-35833],[9350,-36070],
 [9890,-37200],[9770,-38070],[10230,-39450],[9910,-40160],[10160,-41630],
 [11280,-43410],[11330,-44900],[12160,-46130],[11850,-47140],[12190,-48980],
 [13370,-50830],[12860,-52420],[13010,-53740],[14040,-55330],[14150,-56160],
 [13670,-56900],[13450,-57032],[13316,-57141],[13340,-57238],gate];
export const hillDrive=[join],hillLinks=[];
for(let i=1;i<controls.length;i++){
 const [x,z]=controls[i-1],[a,b]=controls[i];
 const n=ceil(hypot(a-x,b-z)/(i<4||i>=controls.length-3?5:22));
 const slope=j=>{
  const [u,v]=controls[j-1]||controls[j],[r,s]=controls[j+1]||controls[j];
  return (b-z)*(r-u)/(s-v);
 };
 for(let j=1;j<=n;j++){
  const t=j/n,u=1-t;
  const pos=[x+(a-x)*t*t*(3-2*t)+u*t*(u*slope(i-1)-t*slope(i)),z+t*(b-z)];
  hillLinks.push([...hillDrive.at(-1),...pos,2.31]);
  hillDrive.push(pos);
 }
}

export const cabins=[],cabinLinks=[];
const shore=t=>lakeEdge(lakes[0],t);
// Extended families of two or three cottages share the last bend of a
// gravel driveway. Survey each pier perpendicular to its own bit of beach.
for(const [i,k] of [110,113,117,119,123,128,131,134,137,142,2,6,10,12,17,21,24,29,33,39,42,45,49,55,60,63,68,73,76,79,83,88,92,97,101,104,107].entries()){
 const t=k*PI/72,[x,z]=shore(t),[u,v]=mirror.rim[k];
 const [a,b]=shore(t+.0001);
 const delta=.0001*(43+5*(i%3))/hypot(a-x,b-z);
 const dx=u-x,dz=v-z;
 const fork=[x+.28*dx,z+.28*dz],bend=[x+.61*dx-26*sin(i)*sin(t),z+.61*dz+26*sin(i)*cos(t)];
 cabinLinks.push([...fork,...bend,1.86],[...bend,u,v,1.86]);
 for(const j of i%5===0?[0]:i%3===0?[-1,0,1]:[0,1]){
  const angle=t+j*delta,[x,z]=shore(angle),[a,b]=shore(angle-.0001),[c,d]=shore(angle+.0001);
  const yaw=Math.atan2(b-d,c-a);
  const start=[x-34*sin(yaw),z-34*cos(yaw)];
  const turn=[x-45*sin(yaw),z-45*cos(yaw)];
  cabinLinks.push([...start,...turn,1.55],[...turn,...fork,1.55]);
  cabins.push({x,z,yaw,v:(i*5+3*j+12)%12,start});
 }
}

// Both scenery placement and painting use these same strips. Narrow the
// search to a few segments near the visible tile along the long drive.
export function approachSegments(x0,z0,x1,z1){
 const roads=[];
 const overlaps=([x,z,u,v])=>min(x,u)<x1&&max(x,u)>x0&&min(z,v)<z1&&max(z,v)>z0;
 if(z1> -38900&&z0< -16000&&x0<16000&&x1> -14000)
  for(const link of cabinLinks)if(overlaps(link))roads.push(link);
 if(z0<join[1]&&z1>gate[1]&&x1>9000&&x0<14500){
  let a=0,b=hillLinks.length;
  while(a<b){
   const m=(a+b)>>1;
   if(hillLinks[m][3]>z1)a=m+1;else b=m;
  }
  for(;a<hillLinks.length&&hillLinks[a][1]>=z0;a++)if(overlaps(hillLinks[a]))roads.push(hillLinks[a]);
 }
 return roads;
}
export function paintApproaches(g,{x0,z0,x1,z1}){
 const links=approachSegments(x0-6,z0-6,x1+6,z1+6);
 if(!links.length)return;
 g.save();g.lineCap='round';g.lineJoin='round';
 for(const [x,z,u,v,r] of links){
  const len=hypot(u-x,v-z),nx=(v-z)/len,nz=(x-u)/len;
  function stroke(offset,width,colour){
   g.beginPath();g.moveTo(x+nx*offset,z+nz*offset);g.lineTo(u+nx*offset,v+nz*offset);
   g.lineWidth=width;g.strokeStyle=colour;g.stroke();
  }
  if(r<2){
   stroke(0,2*r+.56,'#978254');stroke(0,2*r,'#c3ad83');
   for(const s of [-1,1])stroke(s*.83,.48,'#dac392');
  }else{
   // Ruts at the turnoff, then pale gravel closer to the gate.
   const t=min(1,Math.max(.18,(join[1]-z)/420));
   g.globalAlpha=.15+.68*t;
   stroke(0,4.4,'#816f4188');stroke(0,3.7,'#c5ad7a9e');
   g.globalAlpha=.33+.6*t;
   for(const s of [-1,1]){
    stroke(s*.93,.69,'#846331ad');stroke(s*.96,.43,'#e3c192c4');
   }
  }
 }
 g.restore();
}
