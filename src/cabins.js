import {cottage} from './homes.js';
import {residence} from './neighborhood.js';

// Mirror Lake lots face the shore at z=0. The shared driveway ends at
// (0,-34). The ranch houses face back so their garages open onto the drive.
function lot(v){
 const side=v%2?-1:1,style=v%6,cabin=style>=4;
 const scale=cabin?1.29:1.06+.06*(v%3);
 const x=side*(v%4+.5),z=-15-(v*7)%5;
 const door=[-1.48,1.97,0,1.48,.1,-.53][style];
 const garage=style===2;
 const berth=garage?x+1.81*scale:x+side*6.6;
 return {x,z,side,scale,garage,berth,stoop:x+door*scale};
}

export function cabinPlan(v){
 const {x,z,scale,garage,side}=lot(v);
 const items=[
  {type:'lakeHome',variant:v,x,z,yaw:garage?Math.PI:0,scale},
  {type:'timberPier',variant:v%3,x:0,z:5.5,yaw:0,scale:1}
 ];
 if(v%3!==1)items.push({type:'splitRail',variant:v%2,x:-side*8,z:z-1,yaw:side*.11,scale:1});
 const clear=(u,t,r=0)=>
  (Math.abs(u)<3+r&&t>=-36-r&&t<=-27+r)||
  (Math.abs(u)<12+r&&t>=-30-r&&t<=-9+r)||
  (Math.abs(u)<7+r&&t>=-10-r&&t<=16+r);
 return {w:42,d:72,items,clear};
}

export function paintCabin(g,v){
 const {x,z,side,garage,berth,stoop}=lot(v);
 function path(w,c,...p){
  g.beginPath();for(const pt of p)g.lineTo(...pt);
  g.lineWidth=w;g.strokeStyle=c;g.stroke();
 }
 g.save();g.lineCap='round';g.lineJoin='round';
 // A worn yard with a gravel turning pad and a narrow walk down to the dock.
 g.beginPath();g.ellipse(x*.5,z,9.7,10.25,side*.24,0,2*Math.PI);
 g.fillStyle=v%4===3?'#ad965e66':'#99a84d88';g.fill();
 const drive=[[0,-34],[0,-30],[berth,z-7],[berth,z-(garage?3.4:5.1)]];
 const turn=garage?x-side*5.7:berth;
 for(const [extra,color] of [[.51,'#a08a60'],[0,'#cfbc91']]){
  path(3.65+extra,color,...drive);
  path(1.34+extra,color,[berth,z-6],[turn,z-6],[turn,z+4.6],[stoop,z+5.64],[stoop,z+2]);
  path(1.34+extra,color,[stoop,z+5.64],[stoop*.51,-7.7],[0,-5.9],[0,-3.8]);
 }
 g.restore();
}

function lakeHome(k,l,v){
 // Keep the same roof loss at every zoom. Use the town's existing damage
 // stages and reserve the two smallest plans for bolt-together cottages.
 const stage=[1,2,1,2,1,3,2,1,2,3,2,1][v],style=v%6;
 if(style>=4)cottage(k,l,stage*8+style-4);
 else residence(k,l,stage*8+style);
}

function splitRail(k,l,v){
 for(let i=-2;i<=2;i++){
  const z=i*2.7;
  k.box(0,.73,z,.23,1.46,.23,'#7e5939');
  if(!l)k.box(0,1.47,z,.27,.11,.27,'#bfa078');
  if(i===2)break;
  k.box(.1,.53,z+1.35,.17,.18,2.72,'#a87749');
  if(i!==v)k.box(.1,1.12,z+1.35,.17,.18,2.72,'#b28557');
 }
}

function timberPier(k,l,v){
 const plank=['#bb824a','#9e734d','#c49363'][v],post='#674831';
 function pile(x,z){
  k.cyl(x,-.47,z,.16,3.06,post,6);
  if(l<2)k.cyl(x,1.08,z,.185,.11,'#e7c992',6);
 }
 const width=[6.8,4.7,2.44][v],cx=v===1?1.39:0;
 k.box(0,.48,-1.1,1.94,.25,16.8,plank);
 k.box(cx,.48,8.4,width,.25,2.2,plank);
 for(const side of [-1,1]){
  k.box(side*.78,.33,-1.1,.21,.2,16.8,post);
  for(const z of [-9.2,-5.2,-1.2,2.8,7])pile(side*.97,z);
  pile(cx+side*(width/2-.14),9.31);
 }
 for(let i=0;i<3;i++)k.box(0,.09*(i+1),-10.36+i*.36,1.8,.18*(i+1),.37,plank);
 if(l<2){
  for(let z=-9.1;z<7.28;z+=.4)k.box(0,.611,z,1.93,.025,.037,post);
  for(let i=1;i<6;i++)k.box(cx,.61,7.3+i*.365,width,.025,.035,post);
  for(const s of [-1,1]){
   k.rod([cx+s*.38,.11,9.65],[cx+s*.38,1.13,9.65],.057,'#51636a',6);
   k.rod([cx+s*.38,1.13,9.65],[cx+s*.38,.59,9.08],.057,'#51636a',6);
  }
  for(let i=1;i<4;i++)k.box(cx,.26*i,9.65,.84,.08,.11,'#a0adb0');
 }
}

export const cabinModels={lakeHome,timberPier,splitRail};
export const cabinShadows={lakeHome:[4.1,3.9],timberPier:[1.32,9.7],splitRail:[.43,5.6]};
