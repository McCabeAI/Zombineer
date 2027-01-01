// The haul road connects two entrances to the Lowford loop. Smaller streets
// follow the earlier houses on the rise, with the diner at the shift gate.
import {byLink} from './region.js';
import {rng} from './valley.js';
import {aged,breach,openDoor} from './decay.js';

const haul=[[-49,92],[-44,54],[-54,23],[-54,-17],[-44,-34],[1,-36],[40,-30],[76,-36],[103,-26],[110,12],[99,41],[88,63],[92,92]];
const midway=[[-54,23],[-18,19],[29,23],[70,17],[110,12]];
const dock=[[-44,54],[-18,66],[17,63],[53,70],[88,63]];
const west=[[-111,92],[-106,56],[-89,30],[-91,1],[-79,-26],[-54,-17]];
const streets=[haul,midway,dock,west,
 [[-89,30],[-54,23]], [[-106,56],[-74,61],[-44,54]],
 [[-91,1],[-54,-5]], [[40,-30],[38,-5],[39,21.54],[38,42],[53,70]],
 [[17,63],[21,92]]
];
const links=streets.flatMap((s,i)=>s.slice(1).map(([x,z],j)=>[...s[j],x,z,i<3?3.1:2.4]));

// Half widths include steps, awnings and dock lips. Reuse the waterfront
// terraces and shipping sheds where the older city architecture reaches inland.
export const worksShadows={
 foundry:[21,14],stoves:[9,11],machineHall:[22,12],gantry:[17,5],
 coilWorks:[17,14],transformers:[8,11],shiftDiner:[10,6.3]
};
const limits={...worksShadows,quayShed:[14.1,11.5],saltHouse:[3.8,5],wharfRow:[3.2,3.8]};
const items=[],walks=[];
function add(type,x,z,yaw=0,variant=0,scale=1){
 const [a,b]=limits[type],w=a*scale,d=b*scale,c=Math.cos(yaw),s=Math.sin(yaw);
 items.push({type,x,z,yaw,variant,scale,w,d,c,s,cull:type==='foundry'?55:32});
}
add('quayShed',-55,-55,.19,2,.9);
add('foundry',-13,-57,.05);
add('stoves',23,-57,-.12);
add('quayShed',56,-56,.16,0,1.07);
add('quayShed',87,-52,-.28,3,.8);
add('quayShed',-34,-7,.04,1,.84);
add('machineHall',9,-10,-.065);
add('gantry',9,8,-.065);
add('coilWorks',62,-9,.13);
add('transformers',92,-8,.12);
add('quayShed',-18,42,-.09,0);
add('quayShed',16,42,.09,2,.97);
add('quayShed',67,41,.15,1,1.18);
add('shiftDiner',-65,76,.04);

// Each row turns with its portion of street. Leave a few gaps for trees and
// carry the front walks all the way to the curb.
function row(x,z,angle,variants,type='saltHouse'){
 const yaw=angle*Math.PI/180,s=Math.sin(yaw),c=Math.cos(yaw);
 const pitch=type==='wharfRow'?7.4:9.65;
 for(const variant of variants){
  if(variant!==null){
   add(type,x,z,yaw,variant);
   let walk,best=Infinity;
   const X=x+s*3,Z=z+c*3;
   for(const [a,b,u,v] of links){
    const dx=u-a,dz=v-b;
    const t=Math.max(0,Math.min(1,((X-a)*dx+(Z-b)*dz)/(dx*dx+dz*dz)));
    const p=a+t*dx,q=b+t*dz,d=(p-X)**2+(q-Z)**2;
    if(d<best){best=d;walk=[X,Z,p,q,.74]}
   }
   walks.push(walk);
  }
  x+=pitch*c;z-=pitch*s;
 }
}
row(-114,41,57,[3,2]);
row(-103,19,91,[1,0,3]);
row(-98,-16,66,[2,4]);
row(-81,-37,-20,[0,3]);
row(-74,-10,7,[16,9],'wharfRow');
row(-79,18,11,[10,17,12],'wharfRow');
row(-87,46,0,[3,2,0,4]);
row(-99,76,1,[2,1,3]);
row(-34,78,2,[11,9,16,25,12,10],'wharfRow');
row(32,80,0,[2,1,null,0,3]);
row(103,67,78,[3,4,1]);

const yards=[
 [[-75,-39],[-69,-68],[-25,-77],[14,-72],[28,-75],[69,-70],[99,-66],[108,-45],[99,-27],[48,-27],[-17,-30],[-50,-27]],
 [[-54,-17],[-43,-34],[4,-36],[36,-30],[78,-39],[106,-25],[110,12],[99,41],[82,59],[44,61],[12,63],[-41,54],[-49,23]],
 [[-78,86],[-78,64],[-61,58],[-43,62],[-46,88]]
];
function inYard(x,z,points){
 let hit=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const [a,b]=points[i],[u,v]=points[j];
  if((b>z)!==(v>z)&&x<a+(u-a)*(z-b)/(v-b))hit=!hit;
 }
 return hit;
}
function clear(x,z,r=0){
 if(byLink(x,z,links,r+1.5)||byLink(x,z,walks,r)||yards.some(y=>inYard(x,z,y)))return true;
 return items.some(p=>{
  const a=x-p.x,b=z-p.z;
  return Math.abs(a*p.c-b*p.s)<p.w+r+1&&Math.abs(a*p.s+b*p.c)<p.d+r+1;
 });
}
export function worksPlan(){return {w:252,d:176,items,clear,links}}

export function paintWorks(g){
 const random=rng(66281);
 function path(points){
  g.beginPath();g.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)g.lineTo(...points[i]);
 }
 function stroke(w,c){g.lineWidth=w;g.strokeStyle=c;g.stroke()}
 function mark(a,b,x,z,w,c){path([[a,b],[x,z]]);stroke(w,c)}
 function rect(x,z,w,d,c){g.fillStyle=c;g.fillRect(x,z,w,d)}
 function stain(x,z,r,col){
  const shade=g.createRadialGradient(x,z,0,x,z,r);
  shade.addColorStop(0,col);shade.addColorStop(1,col.slice(0,7)+'00');
  rect(x-r,z-r,2*r,2*r,shade);
 }
 g.save();g.lineCap='round';g.lineJoin='round';
 for(const lane of streets){path(lane);stroke(18,'#69492d31');stroke(13,'#a2824d52')}
 for(const [i,yard] of yards.entries()){
  g.save();path(yard);g.closePath();stroke(6,'#80582b59');stroke(2,'#a39069');
  g.clip();
  rect(-80,-80,200,175,['#8f7968','#9c9080','#878071'][i]);
  for(let z=-80;z<90;z+=7)for(let x=-80;x<115;x+=8)
   rect(x,z,7.85,6.84,random()>.47?'#edd6af1e':'#513e2b1d');
  for(let j=0;j<165;j++){
   const x=random()*190-80,z=random()*170-80;
   stain(x,z,2+random()*6,'#492e228a');
   if(j%2)mark(x,z,x+random()*3,z-1,.14,'#31261c69');
  }
  g.restore();
 }
 for(const p of items){
  const {x,z,yaw,w,d,type,variant}=p;
  g.save();g.translate(x,z);g.rotate(-yaw);
  rect(-w-.6,-d-.6,2*w+1.2,2*d+1.2,'#5e4a394a');
  if(type==='quayShed'){
   for(let j=-3;j<=3;j++)rect(j*w*.304,d,.17,4.3,'#ffe0a1b8');
   if(variant===2)stain(5,4,19,'#281e1cfb');
  }
  if(type==='saltHouse'||type==='wharfRow'){
   if(variant===4||variant>=24)stain(0,2,8,'#301f1bfa');
   else rect(-w-1,-d,.9,2*d,'#77743b99');
  }
  if(type==='gantry')for(const side of [-1,1])rect(-20,side*3.6-.14,42,.28,'#594538');
  if(type==='foundry')stain(12,5,24,'#291f1cfa');
  g.restore();
 }
 for(const [x,z,u,v] of walks)mark(x,z,u,v,1.36,'#c3aa85');
 for(let n=0;n<3;n++)for(const [i,lane] of streets.entries()){
  path(lane);stroke((i<3?6.2:4.8)+[2.1,.5,0][n],['#c8b594','#61584e',i<3?'#747470':'#868275'][n]);
 }
 for(const lane of [haul,midway]){
  path(lane);g.setLineDash([2.5,4]);stroke(.2,'#f5cf86');g.setLineDash([]);
 }
 for(const x of [-111,-49,21,92])for(let i=-2;i<=2;i++)rect(x-.25+i*.86,85,.49,1.7,'#e9dbb6');
 g.restore();
}

const brick='#ad4b33',clay='#cc6b43',cream='#ffe2a5',gold='#f3a42e',red='#c84631',
 steel='#4e6268',iron='#343c45',blue='#3b838b',glass='#285060',stone='#b0a28e',
 dark='#221f21',soot='#493937',sides=[-1,1],pi=Math.PI;

// A curved canopy over each loading bay, with an unevenly raised roller door.
function bay(k,lod,x,z,w,drop=1){
 k.box(x,3,z,w,5.5,.31,dark);
 k.box(x,5.62-drop/2,z+.23,w-.21,drop,.23,steel);
 k.box(x,5.6-drop,z+.31,w,.18,.28,gold);
 k.box(x,5.99,z+.89,w+1.26,.32,2.22,iron,lod?0:.13,.18);
 k.box(x,5.8,z+1.97,w+1.26,.22,.19,cream);
 for(const side of sides){
  const p=x+side*w/2;
  k.box(p,3.01,z+.17,.48,5.85,.56,steel);
  if(lod<2){
   for(let j=0;j<6;j++)k.box(p,.73+j*.42,z+.472,.41,.2,.05,j%2?gold:dark,0,0,0,.28);
   k.beam([p,4.46,z+.42],[p,5.68,z+1.72],.18,.18,iron);
  }
 }
}
function stack(k,lod,x,z,h){
 const n=lod===2?10:16;
 k.box(x,2.32,z,6.25,4.64,6.25,stone);
 k.cyl(x,(h+4)/2,z,2.92,h-4,brick,n,0,0,0,1.72);
 for(const t of [.1,.44,.75,.86,.97]){
  k.cyl(x,4+t*(h-4),z,3.05-1.2*t,t>.72&&t<.9?1.24:.37,t>.72&&t<.9?cream:iron,n);
 }
 k.cyl(x,h,z,2.09,.72,soot,n);
 k.cyl(x,h+.39,z,1.54,.08,dark,n);
 if(!lod)for(let i=0;i<13;i++){
  const t=(i+1)/15;
  k.box(x,4+(h-4)*t,z+2.91-t*1.2,.89,.12,.34,iron);
 }
}
function foundry(k,lod){
 k=aged(k,1);
 k.box(0,.34,0,41.8,.68,25.5,stone);
 k.box(0,.71,0,40,.16,24.1,soot);
 const n=lod===2?6:12;
 // Open iron shell where the eastern roof has come down over the furnace.
 k.box(0,5.94,-11.59,40,11.88,.66,brick);
 k.box(-19.69,5.94,0,.62,11.88,23.9,brick);
 k.box(19.69,5.94,-7,.62,11.88,9.85,soot);
 k.box(19.69,1.54,4.93,.62,3.08,14,soot);
 k.box(-10,5.94,11.51,20,11.88,.74,brick);
 k.box(-10,11.95,11.56,21,.52,1.09,cream);
 for(const x of [-19.6,-10,0])k.box(x,5.94,12,.76,11.88,.57,clay);
 for(let j=0;j<2;j++){
  const x=-15+j*10;
  bay(k,lod,x,11.91,7,j?2.4:.72);
  k.box(x,8.76,11.96,8.41,3.28,.22,glass);
  k.box(x,7.03,12.04,8.91,.27,.38,stone);
  for(let i=-2;i<=2;i++)k.box(x+1.41*i,8.75,12.11,.14,3.32,.14,iron);
  if(lod<2)k.box(x,8.91,12.13,8.42,.14,.15,iron);
 }
 for(const x of [-15,-5])stack(k,lod,x,-7.15,x<-10?33:27);
 const point=(s,i,z)=>[s*10+10.28*Math.sin((i/n-.5)*pi),12+4.03*Math.sin(i*pi/n),z];
 for(const s of sides){
  for(let i=0;i<n;i++){
   if(s<0)k.tri([-10,11.86,12.05],point(s,i+1,12.05),point(s,i,12.05),clay);
   for(const z of [-12,-6,0,6]){
    if(s>0&&(z>=0||(z===-6&&i>1&&i<n-2)))continue;
    if(s<0&&z===0&&i===n/2+1)continue;
    k.quad(point(s,i,z),point(s,i,z+6),point(s,i+1,z+6),point(s,i+1,z),
     s>0?soot:(i+z)%5===0?'#965239':steel);
   }
   for(const z of [-12,-6,0,6,12]){
    if(s>0&&z===12&&i>n/2)continue;
    if(s<0&&lod===2&&z<12)continue;
    k.beam(point(s,i,z),point(s,i+1,z),.34,.34,s<0&&z===12?cream:iron);
   }
  }
 }
 for(const x of [0,19.7])for(const z of [-6,0,6,12]){
  k.box(x,6,z,.45,12,.45,iron);
  if(x===0&&z<=6){
   k.box(9.86,11.91,z,20,.34,.42,iron);
   for(const s of sides)k.beam([9.86,11.9,z],[9.86+s*6.7,14.9,z],.22,.22,iron);
  }
 }
 k.cyl(8,4.49,2,3.95,7.4,'#883f2f',14,0,0,0,3.32);
 k.cyl(8,9.31,2,3.37,2.27,steel,14,0,0,0,1.57);
 for(const y of [1.5,4.6,7.8])k.cyl(8,y,2,4.25-y*.08,.42,iron,14);
 k.rod([8,10.4,2],[8,12.9,2],1.31,soot);
 k.rod([8,12.9,2],[8,12.9,-7],1.29,soot);
 k.ball(8,12.9,2,1.35,1.35,1.35,soot);
 k.box(14.8,5.05,4.08,9.63,.45,13.99,soot,0,.13,.27,-.9);
 k.beam([.14,12.02,11.94],[18.9,1.23,10.12],.5,.42,iron);
 if(lod<2)for(let j=0;j<21;j++){
  const h=1.31+Math.sin(j*.91)*.51;
  k.box(.47+.9*j,h/2,11.7,.9,h,.74,soot);
 }
}

// Hot-blast stoves with a shared air main and mustard expansion collars.
function stoves(k,lod){
 k=aged(k,2);
 k.box(0,.38,0,17.4,.76,20,stone);
 for(const [x,z] of [[-4.11,-4.24],[4.11,-4.24],[-4.11,4.24],[4.11,4.24]]){
  k.cyl(x,7.1,z,3.49,13,steel,12);
  k.ball(x,13.41,z,3.49,2.79,3.49,blue,12);
  for(const h of [1,5.6,9.8,13.31])k.cyl(x,h,z,3.67,.29,h===13.31?gold:iron,12);
  k.cyl(x,16.73,z,.85,2.47,iron);
  k.cyl(x,16.31,z,1.18,.4,gold);
  k.ball(x,17.98,z,.91,.91,.91,iron);
 }
 for(const s of sides)k.rod([4.11*s,17.98,-4.24],[4.11*s,17.98,4.24],.86,iron);
 k.rod([-8.62,17.98,0],[4.18,17.98,0],.83,iron);
 k.rod([-8.17,17.98,0],[-8.17,1.15,0],.76,iron);
 for(const x of [-6.43,-1.82,1.82])k.cyl(x,17.98,0,1.08,.47,gold,10,0,0,pi/2);
}

function machineHall(k,lod){
 k=aged(k,1);
 k.box(0,4,-.7,43.1,8,20.4,'#b87745');
 k.box(0,.5,-.7,43.48,1,20.78,stone);
 k.box(0,7.93,-.7,43.53,.37,20.83,cream);
 for(const side of sides){
  k.group(side*21.59,0,-.7,0,side*pi/2,0,()=>{
   for(let i=-2;i<=2;i++){
    k.box(i*3.94,4.64,0,3.22,4.16,.23,glass);
    if(lod<2)k.box(i*3.94,4.74,.14,3.24,.17,.15,steel);
   }
  });
 }
 // Daylight glazing faces the camera. The folded skin rises away from
 // each clerestory, giving the shop its distinctive sawtooth silhouette.
 for(let j=0;j<3;j++){
  const z=9.62-6.92*j;
  k.box(0,9.59,z,43.4,3.09,.25,glass);
  k.box(0,9.59,z-3.44,43.82,.24,7.67,blue,0,-.437);
  k.box(0,11.23,z,43.96,.28,.34,cream);
  for(const side of sides){
   const x=side*21.6;
   k.tri([x,8,z],[x,11.17,z],[x,8,z-6.92],clay);
   k.tri([x,8,z],[x,8,z-6.92],[x,11.17,z],clay);
  }
  for(let i=-5;i<=5;i++){
   const x=i*4.29;
   k.box(x,9.57,z+.13,.24,3.08,.24,iron);
   if(lod<2)k.box(x,9.73,z-3.44,.13,.12,7.63,steel,0,-.437);
  }
 }
 for(const [i,x] of [-16,-5.33,5.33,16].entries())bay(k,lod,x,9.56,8,[.5,1.23,3.7,1.19][i]);
 breach(k,lod,8,9.76,-.77,5.7,4.1,-pi/2-.437,true);
}

function gantry(k,lod){
 k=aged(k,1);
 for(const x of [-15.4,15.4]){
  for(const s of sides){
   k.box(x,.36,3.6*s,2.35,.72,1.34,iron);
   k.beam([x,.57,3.6*s],[x,9.73,.54*s],.82,.92,gold);
   k.beam([x,3.42,2.65*s],[x,6.34,-1.64*s],.27,.36,iron);
  }
  k.box(x,9.61,0,2.24,.84,3.36,iron);
 }
 k.box(0,10.27,0,33.7,1.29,2.56,gold,lod?0:.15);
 k.box(0,11.04,0,33.74,.26,2.72,iron);
 k.box(-5.04,11.83,0,4.32,1.62,3.28,red,lod?0:.24);
 k.box(-5.04,9.38,0,3.83,.55,3.1,steel);
 for(const side of sides)k.cyl(-5.04+side*.81,7.48,0,.104,3.36,iron,6);
 k.box(-5.04,5.83,0,2.33,.84,1.12,gold);
 k.ring(-5.03,5.06,0,.62,.182,iron,10,5);
 if(lod<2)for(let j=-10;j<=10;j++)k.cyl(j*1.51,10.28,1.294,.126,.084,iron,6,pi/2);
}

// Coil winding plant. A round stair tower carries the old lightning medallion.
function coilWorks(k,lod){
 k=aged(k,1);
 k.box(0,5.53,-1.23,31.8,11.06,17.64,'#e1b56e',lod?0:.4);
 k.box(0,.42,-1.23,32.24,.84,18.06,stone);
 for(const y of [6.66,11.24])k.box(0,y,-1.23,32.84,.54,18.46,cream);
 k.box(0,11.62,-1.23,31.95,.34,17.96,blue);
 for(const side of sides){
  bay(k,lod,9.49*side,7.6,7.2,side>0?1:2.3);
  k.group(15.92*side,0,-1.23,0,side*pi/2,0,()=>{
   for(const y of [3.69,8.92])for(let j=-2;j<=2;j++)k.box(j*3.36,y,0,2.54,2.68,.17,glass);
  });
  k.box(8.91*side,12.5,-1.52,10.92,1.9,7.4,steel);
  k.box(8.91*side,13.54,-1.52,11.32,.31,7.82,iron);
  for(let i=-2;i<=2;i++){
   const x=side*(9.6+2.52*i);
   k.box(x,8.91,7.69,2.07,2.78,.26,i===1&&side>0?dark:glass);
   if(lod<2)k.box(x,9.22,7.88,2.12,.1,.13,cream);
  }
  for(let i=-1;i<=1;i++){
   const x=8.91*side+i*3.33;
   k.cyl(x,13.74,-1.52,1.46,.33,blue,10);
   k.cyl(x,13.92,-1.52,1.13,.11,dark,10);
   if(lod<2)for(const a of [0,pi/3,2*pi/3])k.box(x,14,-1.52,2.45,.1,.13,steel,0,0,a);
  }
 }
 k.cyl(0,7.57,6.56,4.75,15.14,blue,14);
 k.cyl(0,15.26,6.56,5.31,.56,cream,14);
 k.cyl(0,15.77,6.56,4.86,.58,steel,14);
 k.box(0,1.87,11.18,3.36,3.74,.47,iron);
 openDoor(k,lod,0,1.81,11.46,2.36,3.47,red);
 k.group(0,9.86,12.15,-.23,0,0,()=>{
  k.cyl(0,0,0,4.11,.69,gold,16,pi/2);
  k.cyl(0,0,.37,3.6,.22,iron,16,pi/2);
  k.quad([-.36,2.69,.51],[-1.83,-.42,.51],[-.2,-.42,.51],[1.44,2.69,.51],gold);
  k.tri([-.2,.4,.52],[-.93,-2.93,.52],[1.83,.4,.52],gold);
  if(lod<2)for(const s of sides)k.cyl(s*2.79,0,.55,.27,.21,cream,6,pi/2);
 });
}

function transformers(k,lod){
 k=aged(k,1);
 k.box(0,.18,0,15.8,.36,21,stone);
 for(const z of [-7,0,7]){
  k.box(0,1.98,z,6.36,3.34,4.67,blue,lod?0:.28);
  k.box(0,3.68,z,6.97,.39,4.96,steel);
  for(let j=-1;j<=1;j++){
   const x=j*2;
   k.cyl(x,4.91,z,.24,2.24,cream,7);
   for(let i=0;i<4;i++)k.cyl(x,4.2+i*.43,z,.43,.17,iron,7);
   k.cyl(x,6.13,z,.23,.27,gold,7);
  }
  for(const s of sides){
   k.box(s*5.71,4.86,z, .4,9.6,.4,iron);
   k.beam([s*5.7,7,z],[s*3,9.26,z],.25,.21,steel);
   if(lod<2)for(let i=-3;i<=3;i++)k.box(s*3.29,1.94,z+.52*i,.66,2.58,.23,steel);
  }
  k.box(0,9.41,z,12.54,.42,.47,steel);
 }
 for(const x of [-2,0,2]){
  k.rod([x,9.65,-7],[x,9.65,7],.089,iron,5);
  for(const z of [-7,0,7])k.rod([x,9.65,z],[x,6.2,z],.09,iron,5);
 }
}

function shiftDiner(k,lod){
 k=aged(k,1);
 k.box(0,.23,0,19,.46,9.6,stone);
 k.box(0,2.11,0,17.74,3.82,8.44,'#7fbab0',.72);
 k.box(0,2.3,0,17.92,1.84,8.56,glass,.57);
 k.box(0,3.58,0,18.99,.43,9.54,red,.19);
 k.box(0,4.03,0,18.72,.54,9.38,cream,.23);
 k.box(0,4.49,0,17.25,.58,8.16,blue,.28);
 for(const s of sides)for(let i=1;i<5;i++){
  k.box(s*i*1.94,2.31,4.33,.14,2.17,.16,cream);
  if(lod<2)k.box(s*i*1.94,3.06,4.37,1.83,.12,.12,red);
 }
 k.box(0,1.88,4.39,3.22,3.39,.48,red);
 openDoor(k,lod,0,1.88,4.67,1.76,2.98,blue);
 k.box(0,.17,5.38,3.29,.34,1.6,stone);
 // A porcelain coffee cup sign fixed to the ridge over the door.
 k.cyl(0,4.94,1.26,2.59,.31,red,12);
 k.cyl(0,6.03,1.26,1.46,2.12,cream,14,0,0,0,1.96);
 k.cyl(0,7.11,1.26,1.58,.06,soot,14);
 k.ring(1.91,6.1,1.26,.78,.21,cream,12,5);
}
export const worksModels={foundry,stoves,machineHall,gantry,coilWorks,transformers,shiftDiner};
