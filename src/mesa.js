// Surveyed in metres. The approach meets the service loop from the east.
import {aged,openDoor} from './decay.js';
import {terrainModels} from './geology.js';

const {PI,sin,cos}=Math, both=[-1,1];
const cream='#f3dfad', buff='#c8b690', sand='#e0cea5', cement='#a4937b',
 iron='#39494d', steel='#708284', blue='#467789', brass='#dd9938', rust='#995132',
 olive='#74814e', dark='#21252c', glass='#274559', soot='#594333';
const w=580,d=440;
const roads=[
 [[67,5],[57,5],[47,10],[31,10],[18,8],[-7,8],[-23,12],[-40,9],[-55,2],[-61,2]],
 [[-7,8],[-7,-9]], [[-40,9],[-40,-1],[-55,-1],[-61,2],[-66,3]],
 [[-40,9],[-27,30],[-13,35],[20,33],[39,30],[49,21],[47,10]],
 [[-12,35],[-12,27]],[[46,13],[56,21],[61,21]],[[23,9],[23,1]]
];
export const approach=[[w/2,0],[255,0],[235,9],[217,31],[200,43],[182,45],
 [168,37],[146,10],[133,1],[115,-5],[98,-4],[83,.3],[74,4],[67,5]];
const paths=[...roads,approach,[[67,5],[61,10],[64,15],[71,15],[75,11],[74,4]]];
const links=paths.flatMap(l=>l.slice(1).map(([x,z],i)=>{
 const [u,v]=l[i],a=x-u,b=z-v;
 return [u,v,a,b,a*a+b*b];
}));

// Reserve the footprint of each bank of cells, leaving the open ends and
// the gaps between banks free for the desert's natural vegetation.
const items=[];
const add=(type,x,z,variant=0,yaw=0,scale=1)=>items.push({type,x,z,variant,yaw,scale});
add('rockPortal',-7,-29);
add('caprock',-36,-36,0);
add('caprock',22,-32,1);
add('caprock',-11,-49,2);
add('airPlant',-48,-13);
add('gridYard',-68,11,0,.16);
add('powerShed',-29,-9);
add('powerShed',-29,3,1,.04);
add('rangeHall',18,-5);
add('rangeHall',41,-5,1);
add('passage',29.5,-5);
add('motorHall',-12,22,0,.066);
add('rangeHall',18,22,2,.09);
add('watchHut',60,0);
add('watchHut',60,17,1,.1);
for(const [x,z,a,v] of [[-62,-42,.15,1],[-58,-50,.15,0],[38,-53,-.36,1],
 [47,-50,-.36,0],[73,34,-.22,1],[-82,-25,.32,0]])add('ventCap',x,z,v,a);
for(const [x,z,a,s,v] of [[-26,-56,0,1.25,0],[-68,-30,.11,1.5,1],[49,-26,.46,1.81,1],
 [67,-15,.3,1.71,0],[77,-10,.74,1.1,1],[79,21,.17,1.65,2],[-49,55,.7,.93,0],
 [69,50,.2,1.4,2],[-69,64,.84,.91,0],[11,59,.2,.95,1],[5,-48,.2,1.4,2]])
 add('redSpur',x,z,v,a,s);
for(const [x,z,a,n] of [[-72,29,.12,4],[-51,24,.12,3],[-26,43,-.11,4],[-5,44,-.11,4],
 [26,41,.15,4],[47,39,.15,3]]){
 for(let i=0;i<n;i++){
  const broken=(x===-72&&i===1)||(x===-5&&i===3);
  add('solarRack',x+8.1*i*sin(a),z+8.1*i*cos(a),broken?2:i%2,a);
 }
}
// A tilted seam splits into two ridges. The inside bends overlap in
// profile so that the road disappears twice before it reaches the gate.
const ridges=[
 [-230,-54,1.9,.4,2],[-206,-73,2.6,.37,1],[-168,-88,3.45,.1,2],
 [-131,-104,4.3,.68,0],[-86,-129,4.1,.33,1],[-49,-142,4.6,.27,0],
 [-3,-137,4.95,-.23,1],[39,-124,4.22,.2,0],[92,-106,4.54,-.65,1],
 [124,-92,4.15,-.24,0],[158,-74,3.1,-.56,1],[198,-58,2.8,.2,2],
 [235,-46,1.9,-.18,0],[259,-37,1.07,.43,2],
 [-98,-72,3.6,.54,2],[-48,-91,3.28,-.18,0],[-4,-85,3.3,.06,2],
 [34,-82,3.2,-.05,1],[75,-68,3.24,-.53,0],[109,-46,2.28,.21,2],
 [144,-37,2.66,-.58,1],[181,-18,3.64,-.52,0],[202,-4,2.09,-.19,1],[188,4,2.59,-.18,1],
 [-181,-46,2.75,-.29,1],[-147,-32,3.97,-.76,0],[-131,3,3.02,-.9,1],
 [-121,29,2.28,-1.07,2],[-125,58,2.61,.19,0],[-142,85,1.52,.59,2],
 [-114,85,1.81,-.77,1],[-91,103,1.32,-.42,2],[-61,115,1.94,-.09,1],
 [-32,122,1.58,.22,2],[-11,123,1.25,.21,1],[9,139,2.21,-.16,2],
 [39,146,2.9,-.23,0],[66,141,2.44,.24,1],[87,119,2.5,.8,0],
 [108,94,3.1,.6,2],[133,67,3.36,.73,1],[114,39,2.88,.07,0],[144,58,2.05,.2,1],[132,28,1.88,.04,0],[195,22,1.38,.1,1],
 [94,28,1.36,-.62,1],[106,71,1.74,.2,2],[170,103,2.62,.06,0],
 [202,96,1.78,.6,2],[228,86,1.3,-.13,0],[248,57,1.75,.28,2],
 [129,149,1.36,.26,0],[-210,-5,.98,.27,2],[-162,41,1.47,.24,1]
];
function ridge([x,z,scale,yaw,variant]){
 return {type:'mesaWall',x,z,scale,yaw,variant,cull:24*scale};
}
items.push(...ridges.map(ridge));
// Occasional exposed beds along the same seam elsewhere in the dunes.
export function outcropPlan(){
 const items=[[-37,9,1.8,.5,1],[-9,-4,2.7,.3,0],[23,-12,2.23,.23,2],[55,-15,1.38,.46,1]].map(ridge);
 return {w:170,d:115,items,clear:(x,z,r)=>items.some(p=>Math.hypot(p.x-x,p.z-z)<12*p.scale+r)};
}
export const mesaShadows={
 mesaWall:[11,9],
 rockPortal:[23,16],caprock:[20,15],redSpur:[7,6],ventCap:[3.7,3.5],airPlant:[14,8],
 gridYard:[10,7],powerShed:[8,5],rangeHall:[10,6],motorHall:[13,7],passage:[4,2.6],
 watchHut:[3.6,3.1],solarRack:[11,3]
};
const reserved=items.map(p=>{
 const [u,v]=mesaShadows[p.type];
 return [p.x,p.z,cos(p.yaw),sin(p.yaw),u*p.scale+1,v*p.scale+1];
});
// Apron, pipe alley and inclined entrance into the cliff.
reserved.push([-7,-12,1,0,11,12],[-46,-24,1,0,6,12],[6,1,1,0,52,17],[-13,23,1,0,17,11],
 [18,24,1,0,16,8],[68,10,1,0,9,8]);
function clear(x,z,r=0){
 for(const [u,v,c,s,a,b] of reserved)
  if(Math.abs((x-u)*c-(z-v)*s)<a+r&&Math.abs((x-u)*s+(z-v)*c)<b+r)return true;
 return links.some(([u,v,a,b,len2])=>{
  const t=Math.max(0,Math.min(1,((x-u)*a+(z-v)*b)/len2));
  return (x-u-t*a)**2+(z-v-t*b)**2<(4+r)**2;
 });
}
export function mesaPlan(){return {w,d,items,clear}}

export function paintMesa(g){
 function trace(points){
  g.beginPath();g.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)g.lineTo(...points[i]);
 }
 const line=(width,color)=>{g.lineWidth=width;g.strokeStyle=color;g.stroke()};
 g.lineJoin='round';g.lineCap='round';
 for(const p of items){
  const [u,v]=mesaShadows[p.type];
  g.save();g.translate(p.x,p.z);g.rotate(-p.yaw);g.scale(p.scale,p.scale);
  g.beginPath();g.ellipse(0,0,u*1.19,v*1.16,0,0,PI*2);
  g.fillStyle=p.type==='solarRack'?'#94643836':'#95513550';g.fill();
  g.restore();
 }
 for(const points of [
  [[-62,-13],[-31,-17],[-20,-12],[-15,-17],[12,-14],[51,-12],[52,3],[42,13],[-28,16],[-63,1]],
  [[-27,16],[-1,14],[1,30],[-6,35],[-20,34],[-28,29]],
  [[4,16],[29,15],[33,29],[22,33],[7,33]],[[51,4],[56,-4],[65,-4],[69,7],[61,9]],
  [[-79,3],[-61,0],[-54,11],[-62,21],[-78,18]]
 ]){
  trace(points);g.closePath();g.fillStyle='#b69977c4';g.fill();line(.6,'#997b5e80');
 }
 for(const [width,color] of [[6.4,'#7c624a85'],[5.8,'#d9c6a2'],[5.3,'#8d8575']]){
  for(const p of roads){trace(p);line(width,color)}
 }
 trace(paths.at(-1));line(4.2,'#a98864');line(3.6,'#c1a788');
 trace(approach);line(3.3,'#af896448');line(2.4,'#e7be8655');
 for(const side of both){
  trace(approach.map(([x,z],i)=>{
   const [a,b]=approach[Math.max(0,i-1)],[u,v]=approach[Math.min(i+1,approach.length-1)];
   const r=.82*side/Math.hypot(u-a,v-b);return [x+(v-b)*r,z-(u-a)*r];
  }));
  line(.4,'#85482a61');
 }
 g.setLineDash([2.4,2.2]);trace(roads[0]);line(.17,'#f8ce73bd');g.setLineDash([]);
 for(const side of both){
  trace([[-7+side*2.4,5],[-7+side*2.4,-7]]);line(.22,'#eed49d');
 }
 for(let i=0;i<5;i++){
  trace([[5+i*3,4],[4+i*3,1]]);line(.14,'#f2dfaf');
 }
 for(let i=0;i<4;i++){
  trace([[-25,25+i*2.3],[-19,26+i*2.3]]);line(.13,'#e4c895');
 }
 for(const [x,z] of [[22,25],[25,18],[14,24]]){
  const patch=g.createRadialGradient(x,z,0,x,z,7);
  patch.addColorStop(0,'#322823b8');patch.addColorStop(1,'#32282300');
  g.fillStyle=patch;g.fillRect(x-7,z-7,14,14);
 }
}

// Stepped flutes pick up the surrounding desert formations. The mounts
// and their caprock are a single sprite in the software renderer.
function bluff(k,x,z,a,b,h,seed){
 const n=13;
 let prev;
 for(const [r,t,color] of [[1,0,''],[.9,.15,'#c5643b'],[.82,.3,'#d37946'],[.83,.34,'#ffb664'],
  [.72,.38,'#eb9350'],[.74,.64,'#b75133'],[.71,.76,'#d86a3a'],[.75,.79,'#f69752'],
  [.73,.93,'#cc6038'],[.69,1,'#ed9753']]){
  const ring=[];
  for(let i=0;i<n;i++){
   const th=seed+i*2*PI/n,rad=r*(.94+.06*sin(5*th+seed)+.04*cos(3*th));
   ring.push([x+a*rad*sin(th),h*t+.22*sin(th*3)*sin(t*PI),z+b*rad*cos(th)]);
  }
  if(prev)for(let i=0;i<n;i++){
   const j=(i+1)%n;
   k.quad(prev[i],prev[j],ring[j],ring[i],color);
  }
  prev=ring;
 }
 for(let i=0;i<n;i++)k.tri([x,h,z],prev[i],prev[(i+1)%n],'#ffb96f');
}
function mesaWall(k,l,v){
 const h=[14,11,8][v];
 bluff(k,0,0,11,9,h,.59+v*.72);
 bluff(k,-7.3,2,5.5,6.1,h*.7,1.8+v);
 bluff(k,7.6,2.8,5,5.5,h*.51,.96+v);
}
function grille(k,l,x,y,z,r){
 const n=l===2?10:18;
 k.cyl(x,y+.63*r,z,r,1.34*r,cement,n);
 k.cyl(x,y+1.34*r,z,r*1.07,.31*r,olive,n);
 k.cyl(x,y+1.51*r,z,r*.88,.07*r,dark,n);
 for(let i=-2;i<=2;i++)k.box(x,y+1.57*r,z+i*.29*r,(1.66-.12*Math.abs(i))*r,.08*r,.09*r,steel);
 if(l<2){
  for(let i=0;i<3;i++)k.cyl(x,y+(.36+i*.3)*r,z,r*1.02,.09*r,i?iron:rust,n);
  k.ring(x,y+1.55*r,z,.92*r,.068*r,18,4,PI/2);
 }
}
function ventCap(k,l,v){
 k.cyl(0,.29,0,3,.58,cement,8);
 grille(k,l,0,.5,0,v?2.15:1.44);
}
function caprock(k,l,v){
 const h=[16.5,14.2,12][v];
 bluff(k,0,0,17,14,h,v+.2);
 bluff(k,-10,3,8,7,h*.61,1.55+v);
 bluff(k,11,-2,9,10,h*.82,.73+v);
 grille(k,l,-4,h,0,1.9);grille(k,l,2.7,h,1,1.45);
 if(!l)k.box(-.5,h+.18,.2,6,.38,.6,iron);
}
function rockPortal(k,l){
 bluff(k,0,-1,20,14,19,.57);
 for(const s of both){
  bluff(k,s*13,5,7,10,s>0?10:13,1.4+s);
  bluff(k,s*12,14,4.2,5,s>0?4.5:6.3,.95+s);
  grille(k,l,s*4,19,-2,1.88);
 }
 // Retaining wings flank the ramp. A second shutter is visible inside.
 k.box(0,3.3,13,12.6,6.6,3,dark);
 k.box(0,3.12,14.55,10,6.25,.14,'#101820');
 k.box(0,7.02,11.4,17.1,2.45,8.3,buff,l===0?.36:0);
 k.box(0,8.29,11.5,17.45,.34,8.65,cement);
 for(const s of both){
  k.box(s*6.4,3.46,13,3,6.92,6,cement);
  k.box(s*5.99,3.02,15.33,1.77,6.04,2.02,iron);
  k.box(s*5.53,2.92,16.37,.37,5.8,.28,brass);
  k.box(s*4.3,2.9,14.79,1.6,5.81,.35,steel);
  // The side walls rise steadily as the deck disappears into shade.
  const top=(i,side)=>[s*(5.65+.29*i+side*.63),4.74-.85*i,16.12+2*i];
  for(let i=0;i<5;i++){
   for(const side of both){
    const a=top(i,side),b=top(i+1,side);
    const c=[a[0],0,a[2]],d=[b[0],0,b[2]];
    if(s*side>0)k.quad(c,a,b,d,cement);else k.quad(c,d,b,a,cement);
   }
   k.beam(top(i,0),top(i+1,0),1.44,.32,sand);
   if(l<2){
    const [x,y,z]=top(i,0);
    k.cyl(x,y+.51,z,.11,.92,iron,7);
    k.cyl(x,y+.92,z,.17,.23,brass,7);
   }
  }
  const [x,y,z]=top(5,0);
  k.box(x,y*.5,z,1.26,y,.19,cement);
  if(l<2){
   const raised=i=>top(i,0).map((v,j)=>j===1?v+.92:v);
   k.rod(raised(0),raised(4),.09,brass);
  }
  k.box(4.2*s,8.57,12.9,3.6,.3,2.43,iron);
  for(let i=-2;i<=2;i++)k.box(4.2*s,8.76,12.9+i*.44,3.4,.18,.22,steel);
  for(let i=0;i<4;i++)k.box(s*(1.48+i*1.01),6.31,15.69,.45,.85,.23,i%2?iron:brass,0,0,0,-.44);
  if(l<2){
   for(let i=0;i<6;i++)k.cyl(6*s,.66+i*.93,16.42,.11,.19,steel,6,PI/2);
   for(let i=0;i<3;i++)k.box(4.32*s,1.1+i*1.6,14.99,1.54,.16,.12,iron);
  }
 }
 k.box(0,6.98,15.66,11,.58,.86,olive);
 k.cyl(0,7.18,16.18,1.22,.28,iron,16,PI/2);
 const tip=i=>[sin(i*PI/5)*(i%2?.39:.96),7.18+cos(i*PI/5)*(i%2?.39:.96),16.34];
 for(let i=0;i<10;i++)k.tri([0,7.18,16.34],tip(i+1),tip(i),cream);
 for(let i=0;i<6;i++){
  k.box(0,.085,15.48+i*1.94,10.14,.17,1.96,['#262931','#404048','#5a5959','#716b62','#827967','#938672'][i]);
  if(i>1)for(const s of both)k.box(s*4.65,.19,15.49+i*1.94,.16,.04,1.95,cream);
 }
}

// A pair of cooling cells, with exposed cast elbows buried into the cliff.
function airPlant(k,l){
 k.box(0,.23,0,24,.46,14.5,cement);
 for(const s of both){
  const x=s*5.74,n=l===2?12:22;
  const pipeX=3+s*1.68;
  k.rod([pipeX,2.44,-21],[pipeX,2.44,-2],.91,blue,10);
  k.rod([pipeX,2.44,-5],[x,2.44,-5],.91,blue,10);
  k.ball(pipeX,2.44,-5,.99,.99,.99,blue);
  for(const z of [-15,-10,-6]){
   k.cyl(pipeX,2.44,z,1.11,.64,brass,12,PI/2);
   k.box(pipeX,.77,z,1.6,1.54,1.43,cement);
  }
  k.cyl(x,1.12,0,5.3,1.42,iron,n);
  k.cyl(x,3,0,4.91,2.72,steel,n);
  k.cyl(x,5.49,0,5.18,2.7,blue,n,0,0,0,4.47);
  k.cyl(x,7.06,0,4.71,.76,sand,n);
  k.cyl(x,7.48,0,4.05,.21,dark,n);
  for(const y of [1.91,4.1])k.cyl(x,y,0,5.21,.35,brass,n);
  for(let i=0;i<n;i++){
   const a=i*2*PI/n;
   k.box(x+4.97*sin(a),2.95,4.97*cos(a),.31,2.28,.35,iron,0,0,a);
  }
  for(let i=0;i<7;i++){
   const a=i*2*PI/7;
   k.box(x+2.21*sin(a),7.68,2.21*cos(a),1.19,.17,2.9,steel,0,.07,a+.32);
  }
  k.cyl(x,7.92,0,1,.64,brass,10);
  if(l<2){
   k.cyl(x,8.25,0,.54,.19,iron,8);
   for(const r of [2.64,3.91])k.ring(x,8.13,0,r,.074,18,4,PI/2);
   for(let i=0;i<3;i++)k.box(x,8.16,0,8.2,.1,.15,iron,0,0,i*PI/3);
  }
 }
}
function gridYard(k,l){
 k.box(0,.15,0,18,.3,13,cement);
 for(const x of [-6,0,6]){
  k.box(x,1.92,.9,4.4,3.44,5.8,steel,l?0:.2);
  k.box(x,3.58,.9,4.86,.41,6.15,olive);
  for(let j=-2;j<=2;j++)k.box(x+j*.79,1.8,3.96,.31,2.56,.76,iron);
  for(const u of [-1.4,0,1.4]){
   k.cyl(x+u,4.64,.9,.37,1.97,cream,7);
   k.rod([x+u,5.44,.9],[x+u,6.72,-4.7],.086,iron,6);
   if(l<2)for(let i=0;i<3;i++)k.cyl(x+u,4.26+i*.44,.9,.53,.21,steel,8);
  }
 }
 for(const z of [-4.7,-3.8]){
  k.box(0,6.69,z,17.31,.36,.38,iron);
  for(const s of both)k.box(s*8,3.42,z,.46,6.84,.46,iron);
 }
 for(const s of both){
  k.box(8.74*s,1.32,0,.25,2.64,12.96,iron);
  k.box(s*5.6,1.02,6.32,6.44,2.04,.26,buff);
 }
}
function powerShed(k,l,v){
 k.box(0,.27,0,13,.54,8,cement);
 k.box(0,2.46,0,12,4.1,7.3,buff);
 k.box(0,4.71,0,12.7,.55,7.92,iron);
 k.box(0,5.02,0,12.34,.47,7.62,v?olive:blue);
 for(const s of both){
  const x=s*4.49;
  k.box(x,2.44,3.72,2.52,2.85,.24,iron);
  for(let i=0;i<5;i++)k.box(x,1.28+i*.53,3.88,2.51,.21,.3,steel,0,.28);
  k.cyl(x,5.48,-1.71,.9,4.36,iron,9);
  k.cyl(x,7.64,-1.71,1.02,.44,brass,9);
  k.cyl(x,7.88,-1.71,.73,.08,dark,9);
  if(!l)k.cyl(x,6,-1.71,1,.17,steel,9);
 }
 openDoor(k,l,0,1.79,3.72,2.6,3.11,olive);
 k.box(0,3.62,4.2,4.4,.28,1.37,v?rust:brass,0,.13);
}

function roof(k,l,x,y,z,w,d,paint,damage=false){
 // A shallow vault built bay by bay, with exposed trusses on the ruined wing.
 const point=(i,u)=>[u,y+1.56*cos(PI*(i-3)/6),z+d*.5*sin(PI*(i-3)/6)];
 const n=Math.round(w/3),step=w/n,start=x-w/2;
 for(let j=0;j<n;j++){
  const a=start+j*step,b=a+step;
  for(let i=0;i<6;i++){
   if(damage&&j>=n-3&&i>0&&i<5&&!(j===n-1&&i<2))continue;
   k.quad(point(i,a),point(i+1,a),point(i+1,b),point(i,b),
    (j===1&&i===3)||j===4&&damage?cement:paint);
  }
 }
 for(let j=0;j<=n;j++){
  if(l===2&&j%2&&j!==n)continue;
  const u=start+j*step;
  for(let i=0;i<6;i++){
   const torn=damage&&j===n-2;
   if(torn&&i>1&&i<5)continue;
   k.beam(point(i,u),point(i+1,u),.19,.19,damage?iron:j===0||j===n?cream:steel);
   if(j===0)k.tri([u,y,z],point(i+1,u),point(i,u),buff);
   if(j===n&&!damage)k.tri([u,y,z],point(i,u),point(i+1,u),buff);
  }
 }
}
function rangeHall(k,l,v){
 const damaged=v===2;
 k=aged(k,damaged?2:1);
 k.box(0,.21,0,18.5,.42,10,damaged?soot:cement);
 k.box(-.1,2.18,-4.47,17.8,4.15,.54,buff);
 k.box(-8.79,2.18,0,.48,4.2,9.44,sand);
 k.box(8.79,damaged?.92:2.18,0,.48,damaged?1.84:4.2,9.44,damaged?soot:sand);
 for(let i=-2;i<=2;i++){
  const x=i*3.56,broken=damaged&&i>0,h=broken?(i===1?1:2.2):4.34;
  k.box(x,h*.5,4.42,3.56,h,.58,broken?soot:buff);
  if(broken||i===0)continue;
  k.box(x,2.65,4.73,3.56,1.47,.12,iron);
  k.box(x,2.65,4.81,3.21,1.18,.09,glass);
  k.box(x,3.42,4.95,3.52,.12,.78,cream);
  if(l<2)for(const u of [-.66,.66])k.box(x+u,2.65,4.91,.098,1.22,.09,steel);
 }
 openDoor(k,l,0,1.88,4.8,2.2,3.26,olive);
 k.box(0,3.76,5.44,3.85,.33,2.43,brass,0,.14);
 roof(k,l,0,4.3,0,18.4,9.95,v===0?blue:olive,damaged);
 if(damaged){
  k.beam([-.65,4.3,-4.14],[6.68,.53,3.42],.33,.42,rust);
  k.box(4.5,1.5,-.2,6.6,.27,5,soot,0,.31,.17,-.11);
  k.beam([2.4,4.4,4.3],[6.35,1,4.6],.37,.39,iron);
 }else{
  k.box(0,.32,5.47,3.2,.64,1.38,cement);
  if(!v){
   k.box(-4.68,5.98,0,3.4,.63,2.35,cream);
   k.cyl(-4.68,7.23,0,.16,2.54,iron);
   k.cyl(-4.68,10.07,0,.07,3.5,iron);
   for(const y of [9.37,10.3,11.23])k.box(-4.68,y,0,2.45,.086,.12,steel);
  }
 }
}
function passage(k,l){
 k.box(0,1.61,0,5.35,3.22,3.61,cement);
 k.box(0,2.04,0,5.35,1.34,3.74,glass);
 for(const x of [-2,-1,0,1,2])k.box(x,2,0,.12,1.46,3.87,iron);
 roof(k,l,0,3.2,0,5.35,4.05,sand);
}
function motorHall(k,l){
 k.box(0,.23,0,22,.46,11,cement);
 k.box(0,3.21,0,21,6.42,10.3,buff);
 for(let i=-1;i<=1;i++){
  const x=6.7*i;
  k.box(x,2.78,5.24,5.76,5.27,.31,iron);
  k.box(x,2.72,5.42,5.08,4.86,.15,dark);
  const h=[1.27,3.95,.58][i+1];
  k.box(x,5.12-h/2,5.58,5.05,h,.13,i===0?olive:steel,0,0,0,i<0?-.08:0);
  if(l<2)for(let j=0;j<h;j+=.46)k.box(x,5.07-j,5.66,4.97,.1,.04,iron);
 }
 k.box(0,5.7,5.79,21.46,.34,2.03,brass,0,.09);
 roof(k,l,0,6.39,0,21.8,11.3,blue);
}
function watchHut(k,l,v){
 k.box(0,.18,0,6.55,.36,5.6,cement);
 k.box(0,2.06,0,5.71,3.67,4.66,buff);
 k.box(0,2.45,0,5.91,1.48,4.84,glass);
 for(const x of [-2.81,0,2.81])k.box(x,2.43,0,.21,1.57,5,cream);
 openDoor(k,l,1.42,1.67,2.51,1.58,2.93,iron);
 k.box(0,3.62,0,6.4,.26,5.5,brass);
 k.box(0,4.12,0,6.68,.93,5.69,v?steel:olive,l?0:.44);
 if(!v){
  k.box(.4,2.25,7.94,.43,4.51,.44,iron);
  k.box(.4,4.56,4.92,2.1,.48,7.02,olive);
  for(let i=0;i<7;i++)k.box(1.46,4.54,2.02+i*.97,.11,.46,.49,brass,0,.28);
 }
}

function solarRack(k,l,v){
 for(const x of [-7.16,0,7.16]){
  k.box(x,.21,0,1.84,.42,1.81,cement);
  k.box(x,1.29,0,.34,2.43,.4,iron);
  if(l<2)k.beam([x,.56,0],[x,2.81,-1.8],.17,.21,steel);
 }
 k.box(0,2.06,0,18.8,.36,.42,iron);
 k.group(0,2.38,0,.46,0,0,()=>{
  // Individual glazed modules face south. A few frames have lost their glass.
  k.box(0,0,0,19.2,.26,4.61,steel);
  for(let i=0;i<10;i++){
   const x=(i-4.5)*1.9;
   for(const s of both){
    const broken=v===2&&((i===2||i===4)&&s===1||i===3);
    const tint=['#24496f','#245782','#285c90','#274f7c'][(i*7+v+s+1)%4];
    k.box(x,.16,s*1.11,1.81,.08,2.1,broken?soot:tint);
    if(broken){
     k.beam([x-.81,.24,s*1.11-.95],[x+.81,.24,s*1.11+.95],.08,.05,iron);
     continue;
    }
    if(!l){
     // Screen-printed cell dividers sit on the glass, with a heavier centre bus.
     for(let j=-1;j<=1;j++){
      const z=s*1.11+j*.53;
      k.quad([x-.9,.21,z-.028],[x-.9,.21,z+.028],[x+.9,.21,z+.028],[x+.9,.21,z-.028],'#5484a1');
     }
     k.box(x,.217,s*1.11,.055,.018,2.08,'#71a4b8');
    }
   }
   if(l<2)k.box(x-.928,.201,0,.062,.06,4.46,'#aec5c8');
  }
  for(const z of [-2.25,0,2.25])k.box(0,.218,z,19.2,.1,.08,'#b7cecd');
 });
}
export const mesaModels={mesaWall,rockPortal,caprock,redSpur:terrainModels.mesa,airPlant,ventCap,
 gridYard,powerShed,rangeHall,passage,motorHall,watchHut,solarRack};
