// The outer iron rail follows the wall but stands outside the patrol verge.
// Both lines leave the front drive and west generator access clear.
import {manorItems,manorModels,manorShadows} from './manor.js';
import {sentryModels,sentryShadows} from './sentry.js';
import {renewModels,renewShadows} from './renewables.js';
import {gardenModels,gardenSizes} from './gardens.js';
import {curve} from './streets.js';
import {rng} from './valley.js';
import {rock,pine} from './grove.js';
import {turbine,upperBank,upperRiver} from './headwaters.js';
import {swatch} from './landscape.js';

const {sin,cos,hypot,PI,abs}=Math;
const wall=[[-8,78],[-39,78],[-67,66],[-82,42],[-82,34],[-82,18],[-82,-48],
 [-63,-78],[-24,-85],[39,-85],[75,-73],[91,-46],[91,24],[78,50],[50,71],[24,78],[8,78]];
const fence=[[-6,86],[-41,86],[-73,72],[-90,44],[-90,30],[-90,22],[-90,-50],
 [-68,-85],[-25,-93],[41,-93],[81,-79],[99,-48],[99,25],[85,55],[54,78],[25,86],[6,86]];
const sides=[-1,1];
const turbines=[[-53,-60],[-22,-70],[12,-70],[46,-64]];
const collectors=[[59,-40],[77,-35],[59,-20],[77,-15],[59,0],[77,5]];
const lane=curve([[-102,16],[-100,24],[-91,26],[-62,26],[-53,19],[-50,11],[-36,9],[-19,9]]);
const ring=Array.from({length:81},(_,i)=>[19*cos(PI*i/40),10+14*sin(PI*i/40)]);
const service=curve([[-65,26],[-66,-2],[-68,-32],[-60,-49],[-33,-58],
 [28,-58],[51,-50],[68,-41],[68,10],[59,17],[49,16],[36,11],[19,10]]);
const edges=fence.slice(1).map(([u,v],i)=>[...fence[i],u,v]);
function reserved(x,z,r=0){
 if(x< -87&&x>=-113-r&&z> -7-r&&z<31+r)return true;
 if(abs(x)<6+r&&z>75&&z<=91+r)return true;
 // Convex perimeter, with the short opening closed for the half-plane test.
 return z<87+r&&edges.every(([a,b,u,v])=>(u-a)*(z-b)-(v-b)*(x-a)>=-(r+2)*hypot(u-a,v-b));
}
export function groundsPlan(){
 const items=manorItems.map(p=>({...p,z:p.z-32}));
 const put=(type,x,z,yaw=0,variant=0,scale=1)=>items.push({type,x,z,yaw,variant,scale});
 function surround(path,type){
  for(const [i,[x,z]] of path.entries()){
   if(i===0||i===5)continue;
   const [a,b]=path[i-1],dx=x-a,dz=z-b,len=hypot(dx,dz),n=Math.round(len/8);
   for(let j=0;j<n;j++){
    const t=(.5+j)/n;
    put(type,a+t*dx,b+t*dz,-Math.atan2(dz,dx),0,len/(8*n));
   }
  }
 }
 surround(wall,'rampart');surround(fence,'estateFence');
 put('estateGate',0,78);put('estateGate',-82,26,-PI/2);
 // Offset the rear towers from the wind rotors in the three-quarter view.
 for(const [x,z,yaw] of [[-13,78,-.62],[13,78,.62],[-67,66,-.98],[78,50,.86],
  [-82,-18,-1.36],[-63,-78,-2.29],[-37,-82.67,-2.69],[-5,-85,-2.91],
  [29,-85,2.87],[60,-78,2.66],[75,-73,2.33],[91,-6,1.46]])
  put('sentry',x,z,yaw);
 for(const [i,[x,z]] of turbines.entries())put('windTurbine',x,z,.19+sin(i)*.24,i%2);
 for(const [i,[x,z]] of collectors.entries())put('solarMast',x,z,.15-.04*i);
 // Pair the ornamental axes of the forecourt and the avenue. Side grounds
 // follow the bends of the walls and the service drive instead.
 put('spring',0,10,0,0,1.77);
 for(const s of sides){
  for(const z of [38,46,54,62,70])put('cypress',s*8.5,z,0,0,1.16);
  for(const z of [34,58])put('parterre',s*29,z,0,z===34?0:1);
  for(const x of [15,43])for(const z of [24,46,68]){
   if(z===68&&x===43)continue;
   put('cypress',s*x,z,0,1,.93);
  }
  for(const z of [-41,-32,-23,-14])put('cypress',s*44,z,0,0,1.22);
  for(const z of [-3,2,18])put('lime',s*34,z,0,2,1.12);
  for(const x of [13,21,29,37])put('roseBorder',s*x,-9);
  for(const z of [39,49,59])put('lime',s*49,z,0,z===49?2:1,1.48);
  for(let i=0;i<3;i++)put('lime',s*(57+i*5),40+sin(i*1.5+s)*7,0,i===2?2:0,1.53);
 }
 for(const z of [-43,-33,-23,-13,-3,7])put('lime',-58,z,0,z===-23?2:1,1.4);
 for(const s of sides)put('hedgeRound',s*22,-1);
 put('powerFeed',-95,3);
 return {items,w:224,d:206,clear:reserved};
}
let grass;
export function paintGrounds(g){
 g.save();g.lineJoin='round';g.lineCap='round';
 function trace(points){
  g.beginPath();for(const [x,z] of points)g.lineTo(x,z);
 }
 function line(path,width,c){
  trace(path);g.strokeStyle=c;g.lineWidth=width;g.stroke();
 }
 trace(fence);g.closePath();
 const lawn=g.createPattern(grass??=swatch('#6cb342','#caef84','#21663a',true),'repeat');
 lawn.setTransform(new DOMMatrix().scale(.051));g.fillStyle=lawn;g.fill();
 g.save();g.clip();g.rotate(-.38);g.fillStyle='#cef1732e';
 for(let x=-140;x<140;x+=10)g.fillRect(x,-160,5,320);
 g.restore();
 for(const p of [wall,fence])line(p,p===wall?4:1.1,'#385e38');
 // The narrow brass-edged cable ducts meet a single feed running to
 // the generator. The drive crosses over them on its way to the gate.
 for(const p of [[[-95,3],[-61,3],[-61,-54],[53,-54],[53,5]],[[0,-54],[0,-45]],
  ...turbines.map(([x,z])=>[[x,-54],[x,z]]),...collectors.map(([x,z])=>[[53,z],[x,z]])]){
  line(p,1.1,'#374c4c');line(p,.52,'#e3b253');
 }
 for(const [w,c] of [[5.4,'#7b8661'],[4.55,'#c2ad7e'],[3.86,'#ab9775']]){
  line(service,w,c);line(lane,w,c);
  for(const [x,z] of turbines)line([[x,z],[x,abs(x)>45?-55:-58]],w,c);
 }
 for(const s of sides){
  for(const x of [13,45])line([[s*x,x===13?20:s>0?14:10],[s*x,68]],1.8,'#e8d4a0');
  for(const z of [22,46,68])line([[s*3,z],[s*45,z]],1.9,'#efdaaa');
 }
 for(const [w,c] of [[8.2,'#897355'],[7.5,'#f3ddaf'],[6.3,'#b99a73'],[5.9,'#ddc097']]){
  line(ring,w,c);line([[0,-13],[0,-4]],w+10,c);line([[0,24],[0,90]],w,c);
 }
 for(const [r,c] of [[11,'#e4d19c'],[10,'#247444'],[9,'#93cc4f']]){
  g.beginPath();g.ellipse(0,10,r*1.32,r,0,0,2*PI);g.fillStyle=c;g.fill();
 }
 g.restore();
}
function powerFeed(k,l){
 k.rod([0,1.48,0],[12,1.48,0],.38,'#305562');
 for(let i=1;i<=11;i+=2.5)k.rod([i,1.48,0],[i+.34,1.48,0],.5,'#efac39');
 k.box(9,.72,0,1.24,1.44,1.4,'#bea889');
 k.box(11,.89,0,1.3,1.8,1.5,'#ebaa42');
}
function roseBorder(k,l,v){
 k.box(0,.61,0,7.94,1.2,1.48,'#215d3c',l===2?0:.32);
 k.box(0,1.2,0,7.88,.34,1.24,'#5a983d',l===2?0:.16);
 for(let i=-3;i<=3;i++){
  k.ball(i,1.45,.32*sin(9*i),.51,.47,.51,v?'#ffce36':i%2?'#ff8b75':'#d8364b',6);
 }
}
function hedgeRound(k,l){
 k.cyl(0,.77,0,3.46,1.55,'#236841',12);
 k.cyl(0,1.55,0,3.4,.38,'#68a137',12);
 k.ball(0,2.8,0,2,2,2,'#36783b',l?7:10);
 k.ball(0,4.2,0,1.36,1.33,1.36,'#80b744',l?7:10);
}
function parterre(k,l,v){
 // Four clipped parterres, each wrapping a circular topiary and four
 // separate rose beds, with gravel walks between the quadrants.
 k.box(0,.048,0,23.5,.1,17,'#ead6a8');
 for(const a of sides)for(const b of sides){
  const x=6*a,z=b*4.3;
  k.box(x,.38,z,10.65,.74,7.38,'#286739',l===2?0:.36);
  k.box(x,.77,z,10.45,.27,7.21,'#59933b');
  k.box(x,.92,z,8.56,.08,5.3,'#573928');
  k.group(x,.48,z,0,0,0,()=>roseBorder(k,l,v));
  for(const s of sides){
   k.box(x,1,z+s*1.93,8,.45,1.18,'#497735',l===2?0:.22);
   for(let i=0;i<7;i++)k.ball(x+i*1.14-3.42,1.28+.1*sin(i*2),z+s*1.93,
    .67,.52,.62,v?(i%2?'#ffce4c':'#ee8042'):(i%2?'#ffc19e':'#f64f68'),l?5:7);
  }
 }
 k.group(0,0,0,0,0,0,()=>hedgeRound(k,l));
}
// Rock shelves follow the wet edge. Groves behind them soften the cut
// through the clearing without growing into the forebay or the service gate.
export function powerhousePlan(){
 const items=[{type:'streamTurbine',x:0,z:0,yaw:0,variant:0,scale:1,cull:34}];
 const random=rng(412),shelf=[];
 for(const side of sides){
  for(let z=-105;z<109;z+=1.4+random()*2.3){
   if(abs(z)<12||random()<.26)continue;
   const worldZ=turbine.z+z;
   const bank=upperRiver(worldZ)-turbine.x+side*upperBank(worldZ);
   const x=bank+side*(1+random()*.63),scale=.85+random()*1.48;
   if(side>0&&z>0&&z<28)continue;
   items.push({type:'bankStone',x,z,scale,variant:z>40?1:0,yaw:.6});
   shelf.push([x,z,2.5]);
  }
  for(let j=0;j<135;j++){
   const z=random()*201-100,worldZ=turbine.z+z;
   const x=upperRiver(worldZ)-turbine.x+side*(upperBank(worldZ)+5+random()*(side>0?8:23));
   if(side>0&&(x>31||abs(z)<34)||side<0&&abs(z)<9&&x>-25||
    sin(z/10+x/7)<-.23||shelf.some(([a,b])=>hypot(a-x,b-z)<5))continue;
   const scale=.95+random()*1.06;
   items.push({type:j%4?'bankFir':'lime',x,z,scale,variant:j%2,yaw:0});
   shelf.push([x,z,scale*2.25]);
  }
 }
 return {w:132,d:252,items,clear:(x,z,r=0)=>
  (x> -21-r&&x<33+r&&abs(z)<13+r)||shelf.some(([a,b,d])=>hypot(a-x,b-z)<d+r)};
}
export const groundsModels={bankStone:rock,bankFir:pine,...manorModels,...renewModels,...sentryModels,...gardenModels,parterre,hedgeRound,roseBorder,powerFeed};
export const groundsShadows={bankStone:[1,.9],bankFir:[1.98,1.98],...manorShadows,...renewShadows,...sentryShadows,...gardenSizes,parterre:[12,9],hedgeRound:[4,4],roseBorder:[4,1]};
