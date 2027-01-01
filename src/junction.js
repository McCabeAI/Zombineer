// Local coordinates are centred on the existing east-west pavement.
// All four districts use its shoulders. There is no second road under it.
import {byLink,distance,along} from './region.js';
import {box,intersects} from './districts.js';
import {curve} from './streets.js';
import {residence} from './neighborhood.js';
import {townhouse} from './urban-art.js';
import {storefront} from './downtown.js';
import {cinema} from './cinema.js';
import {ballroom} from './ballroom.js';
import {gardenModels,gardenSizes,paintGardens,plantTrees,lawn} from './gardens.js';
import {fortModels} from './forts.js';
import {terrainModels} from './geology.js';

const {PI,cos,sin,hypot,abs}=Math;
const north=curve([[-129,0],[-135,-28],[-131,-53],[-100,-81],[-57,-86],[-35,-68],[-30,-36],[-38,0]]);
const east=curve([[-30,-36],[4,-39],[38,-33],[72,-35],[101,-44],[126,-41],[141,-23],[142,0]]);
const court=curve([[-131,-53],[-105,-42],[-79,-46],[-55,-40],[-30,-36]]);
const south=curve([[-129,0],[-141,29],[-124,53],[-82,72],[-56,85],[-21,88],[21,72],[56,68],[94,79],[129,71],[150,45],[142,0]]);
const shops=curve([[-141,29],[-91,37],[-57,29],[-22,38],[0,44],[31,38],[62,30],[108,37],[150,45]]);
const promenade=curve([[-131,-53],[-159,-44],[-173,-81],[-158,-121],[-136,-139],
 [-111,-146],[-88,-140],[-62,-124],[-32,-111],[1,-105],[43,-111],[78,-121],
 [110,-118],[134,-119],[161,-90],[163,-51],[141,-23]]);
const carriage=curve([[78,-121],[78,-151],[88,-165],[110,-171],[135,-163],[141,-145],[134,-119]]);
const streets=[north,east,court,south,shops,
 curve([[-79,-46],[-74,-19],[-81,0]]),
 curve([[101,-44],[99,-62],[82,-69],[62,-60],[57,-46],[72,-35]]),
 curve([[38,-33],[36,-16],[39,0]]),
 curve([[-57,29],[-50,57],[-56,85]]),
 curve([[108,37],[99,57],[94,79]]),
 curve([[-38,0],[-34,18],[-22,38]]),curve([[39,0],[42,20],[31,38]]),promenade,carriage];
const links=streets.flatMap((path,n)=>path.slice(1).map(([x,z],j)=>[...path[j],x,z,n<2||n===4?3:2.4]));
const pavement=links.map(([x,z,u,v,r])=>box((x+u)/2,(z+v)/2,-Math.atan2(v-z,u-x),hypot(u-x,v-z)/2+.3,r+1.1));
pavement.push(box(0,0,0,200,5));
const items=[],walks=[];
const cinemaDoor=[-113,-170,-111,-146,2.4],ballroomDoor=[111,-186,110,-171,3.8];
export const neighborhoodShadows={
 ...gardenSizes,cinema:[32,24],ballroom:[39,25],
 veranda:[3.8,3.9],terrace:[3.3,3.9],paradeShop:[4.4,4.5],courtPalm:[3.25,3.25],
 wardOffice:[9,7],signalBay:[17,9],schoolhouse:[22,10],healthCentre:[13,8],
 grocer:[13,8],patioHouse:[7.6,5.4]
};
function plot(type,x,z,yaw=0,variant=0,scale=1){
 const [w,d]=neighborhoodShadows[type];
 return {...box(x,z,yaw,w*scale,d*scale),type,yaw,variant,scale};
}
function available(lot){
 return !items.some(p=>intersects(p,lot,1.1))&&!pavement.some(p=>intersects(p,lot,.4));
}
// The school clock and the motor court are seen over the smaller shops.
items.push(plot('schoolhouse',1,-69,-.06),plot('healthCentre',-7,-22,.025),
 plot('grocer',62,-17,.01),plot('wardOffice',61,-81,-.14),
 plot('signalBay',98,-87,.055),plot('spring',3,23,0,0,1.31),
 plot('spring',110,-143,0,0,1.7),plot('rotunda',0,-226,0,0,1.98),
 plot('gardenBridge',0,-180),{...plot('cinema',-115,-192,.1),cull:49},
 {...plot('ballroom',113,-209,-.09),cull:56});
for(const [x,z,u,v,r] of [cinemaDoor,ballroomDoor,[1,-62,2,-39,1.6],[-7,-17,-7,0,1.6],[62,-10,62,0,1.7],
 [61,-76,66,-65,2],[98,-80,98,-60,4],[3,23,3,44,1.8],[3,23,3,0,1.8]])walks.push([x,z,u,v,r]);

// Place doors on the inside or the outside of a bend. Don't fill an odd
// gap with a squeezed lot if the full footprint won't fit.
function frontage(path,side,start,pitch,entries,type,scale=1,setback=10){
 let n=start;
 const len=distance(path);
 for(const variant of entries){
  if(n>len-3)break;
  const [u,v]=along(path,n),[a,b]=along(path,n-3),[x,z]=along(path,n+3);
  const yaw=-Math.atan2(z-b,x-a)+(side<0?PI:0);
  const p=plot(type,u-setback*sin(yaw),v-setback*cos(yaw),yaw,variant,scale);
  if(variant!==null&&available(p)){
   items.push(p);
   const r=type==='patioHouse'?1.7:type==='veranda'?.76:1.06;
   walks.push([p.x+p.s*(p.d-2),p.z+p.c*(p.d-2),u,v,r]);
  }
  n+=pitch;
 }
}
const main=[[-158,0],[158,0]];
frontage(main,1,42,10.7,[1,0,2],'paradeShop',1.02,10.9);
frontage(main,1,83,8.2,[1,3,3,4,1],'terrace',1.05);
frontage(shops,1,19,8.5,[1,3,1,2,4],'terrace',1.09);
frontage(shops,1,211,9.2,[3,4,1,1,3,2],'terrace',1.08);
frontage(shops,-1,80,8.38,[1,3,4,1,2,3,3,3],'terrace',1.08);
// Only architecture varies here. Leave all condition bits at zero.
frontage(court,1,9,12,[1,1,1,1,1,1,1,1],'veranda',1.14);
frontage(north,1,15,13,[2,0,3,3,1,0,0,0,3,2,0,1,3,2,2,2,0],'veranda',1.08);
frontage(north,-1,15,14,[3,2,0,1,3],'veranda',1.07);
frontage(east,-1,124,13,[1,1,1,1],'veranda',1.14);
frontage(south,-1,20,23,[0,1,2,null,0,3,2,null,0,1,2,1,3,0,1,null,0],'patioHouse',1,14);
frontage(south,1,25,15,[2,2,1,3,1,3,0,2,1,1,2,3,3,3,null,null,3,2,2,3],'veranda',1.15);
for(const [x,z] of [[-13,20],[19,20],[-8,30],[14,30],[-25,-59],[27,-56],
 [31,-73],[-12,-61],[12,-61],[79,-25],[80,-12],[-102,17],[-116,15],[121,-60]]){
 const p=plot('courtPalm',x,z,0,abs(x)%3,1.25);
 if(available(p)&&!byLink(x,z,walks,p.w+.5))items.push(p);
}

plantTrees((type,x,z,v,scale)=>{
 const p=plot(type,x,z,0,v,scale);
 if(available(p)&&!byLink(x,z,walks,p.w+.5))items.push(p);
});

function clear(x,z,r=0){
 if(lawn(x,z,r+9))return true;
 if(byLink(x,z,links,r+1.32)||byLink(x,z,walks,r+.5))return true;
 if((x>39-r&&x<122+r&&z> -103-r&&z< -44+r)||
    (x> -25-r&&x<26+r&&z> -84-r&&z< -39+r)||
    (x> -18-r&&x<25+r&&z>6-r&&z<39+r))return true;
 return items.some(p=>{
  const a=x-p.x,b=z-p.z;
  return abs(a*p.c-b*p.s)<p.w+r+1.1&&abs(a*p.s+b*p.c)<p.d+r+1.1;
 });
}
export function neighborhoodPlan(){return {w:460,d:600,items,links,walks,clear}}
export function paintNeighborhood(g){
 g.save();g.lineCap='round';g.lineJoin='round';
 function pad(x,z,w,d,fill,r=.5){
  g.fillStyle=fill;g.beginPath();g.roundRect(x-w/2,z-d/2,w,d,r);g.fill();
 }
 function line(x,z,u,v,w,c){
  g.beginPath();g.moveTo(x,z);g.lineTo(u,v);g.strokeStyle=c;g.lineWidth=w;g.stroke();
 }
 function oval(x,z,w,d,c){
  g.beginPath();g.ellipse(x,z,w,d,0,0,2*PI);g.fillStyle=c;g.fill();
 }
 paintGardens(g);
 pad(82,-78,75,44,'#8c8470',9);
 pad(85,-72,62,21,'#736e61',5);
 pad(.5,-64,50,37,'#c0aa85',7);
 pad(.5,-52,42,10,'#9d997c',4);
 for(let x=-16;x<=17;x+=3)line(x,-56,x,-52,.13,'#f9e1bc');
 oval(3,23,20,14,'#d8c397');oval(3,23,18.2,12.8,'#58a344');
 oval(3,23,8,8,'#dbb688');
 for(const p of items){
  const {type,x,z,w,d}=p;
  if(['courtPalm','spring','rotunda','gardenBridge','lime','cypress','schoolhouse','wardOffice','signalBay'].includes(type))continue;
  g.save();g.translate(x,z);g.rotate(-p.yaw);
  if(type==='cinema'||type==='ballroom'){
   pad(0,1,w*2+8,d*2+7,'#d6a15e',9);
   pad(0,1,w*2+6,d*2+5,'#f5dbaa',8.2);
   g.restore();continue;
  }
  const home=type==='veranda'||type==='patioHouse';
  pad(0,0,w*2+2,d*2+2,home?'#8c994bd9':'#cabb97',home?2:.7);
  pad(0,0,w*2,d*2,'#cfb98e');
  if(type==='patioHouse'){
   pad(0,6.8,14,5,'#8caa57',1.5);
   pad(3.5,6.9,5,3.5,'#edd5a1',.74);
   pad(3.5,6.9,4.42,2.88,'#41c7d1',.66);
  }
  if(home)for(const sign of [-1,1])for(let i=-1;i<=2;i++)
   oval(sign*(w+.41),i*.85,.58,.64,i%2?'#597632':'#809344');
  g.restore();
 }
 for(const [x,z,u,v,r] of walks)line(x,z,u,v,2*r,r>2?'#767367':'#decca8');
 for(const [x,z,u,v,r] of [cinemaDoor,ballroomDoor]){
  line(x,z,u,v,2*r+2,'#ffdf97');line(x,z,u,v,2*r-.45,'#a83038');
 }
 // Low strips of boxwood frame the two formal approaches.
 for(const side of [-1,1])for(const x of [side*8+110,side*8-112]){
  const z=x>0?-144:-158;
  pad(x,z,2,x>0?36:8,'#326134',1);
  pad(x-.1,z-.3,1.65,x>0?35:7.5,'#589540',.8);
 }
 // Leave the entrance lane into the yard clear between the parking bays.
 for(const x of [84,89,94,102,107,112])line(x,-76,x,-70,.21,'#ead39b');
 for(const x of [84,89,102,107])line(x+.7,-71,x+4.3,-71,.14,'#f4c86b');
 for(const [w,c] of [[2.4,'#d6c8a3'],[.47,'#5b534b'],[0,'#797969']]){
  for(const [i,path] of streets.entries()){
   g.beginPath();for(const p of path)g.lineTo(...p);
   g.lineWidth=(i<2||i===4?6:4.8)+w;g.strokeStyle=c;g.stroke();
  }
 }
 g.setLineDash([2.1,3.4]);
 for(const path of [north,east,shops,promenade]){
  g.beginPath();for(const p of path)g.lineTo(...p);
  g.lineWidth=.18;g.strokeStyle='#eee3b4';g.stroke();
 }
 g.setLineDash([]);
 for(const x of [-129,-38,39,142])for(const s of [-1,1])for(let i=-2;i<=2;i++)
  pad(x+i*.83,s*6,.41,1.38,'#f3e4c0',.05);
 g.restore();
}

const cream='#f8e2a9',teal='#24868b',dark='#283b43',glass='#325e70',sky='#73b1bc',
 rust='#ba4c35',red='#d03b2b',gold='#edac32',buff='#d6b985',stone='#aa9984',olive='#737e46';
const sides=[-1,1];
// The mullions and continuous rails frame the window ribbon.
function ribbon(k,l,x,y,z,w,h,panes,trim=cream){
 k.box(x,y,z,w,h,.15,glass);
 k.box(x,y+h*.51,z+.11,w+.24,.17,.51,trim);
 if(l===2)return;
 k.box(x,y+h*.23,z+.1,w,.34*h,.04,sky);
 k.box(x,y-h*.49,z+.07,w,.16,.29,trim);
 for(let i=0;i<=panes;i++)k.box(x-w/2+i*w/panes,y,z+.16,.13,h,.12,trim);
}
function schoolhouse(k,l){
 // Twin classroom wings flank a clock tower and a covered drop-off.
 for(const s of sides){
  k.box(12*s,3.42,-.6,16,6.84,10.6,'#ce6740',l?0:.19);
  k.box(12*s,3.4,-.6,16.3,.32,10.9,buff);
  k.box(12*s,6.8,-.6,16.52,.4,11,cream);
  for(const face of sides){
   k.group(12*s,0,-.6,0,face<0?PI:0,0,()=>{
    for(let i=0;i<2;i++)ribbon(k,l,0,1.93+i*3.19,5.35,14.7,1.93,8);
   });
   k.box(12*s,7.57,-.6+2.71*face,16.77,.34,5.82,teal,0,.216*face);
  }
  k.box(12*s,8.23,-.6,16.82,.23,.42,gold);
  k.box(19.2*s,7.95,-3,.87,3,.92,rust);
  k.box(19.2*s,9.47,-3,1.1,.2,1.15,cream);
  if(!l)for(let i=0;i<=6;i++)for(const side of sides){
   k.box(12*s-7.77+i*2.59,7.78,-.6+2.71*side,.09,.09,5.86,glass,0,.216*side);
  }
 }
 k.box(0,4.5,0,8.9,9,13.6,'#e8c184',l?0:.22);
 k.box(0,9.1,0,9.3,.42,14,cream);
 k.box(0,9.55,0,9.56,.7,14.16,teal,l?0:.21);
 k.box(0,7.49,4.47,5.6,9.4,5.68,rust,l?0:.25);
 k.box(0,12.06,4.47,6.27,.5,6.29,cream);
 k.cyl(0,13.8,4.45,4.4,3.25,teal,4,0,PI/4,0,.69);
 k.ball(0,15.51,4.45,.52,.61,.52,gold);
 k.cyl(0,9.24,7.38,2.15,.32,dark,24,PI/2);
 k.cyl(0,9.24,7.59,1.88,.1,cream,24,PI/2);
 if(l<2)for(let i=0;i<12;i++){
  const a=i*PI/6;
  k.box(1.57*sin(a),9.24+1.57*cos(a),7.68,.1,.26,.06,rust,0,0,0,-a);
 }
 k.beam([0,9.24,7.74],[.6,10.32,7.74],.19,.19,dark);
 k.beam([0,9.24,7.74],[-1.46,9.24,7.74],.16,.16,dark);
 k.box(0,.24,7.67,9,.48,3.29,stone);
 for(const s of sides){
  k.box(1.19*s,2.03,7.47,2.06,3.22,.21,teal);
  k.box(1.19*s,2.56,7.59,1.74,1.85,.09,glass);
  k.cyl(3.63*s,2.3,8.65,.26,4.6,cream);
 }
 k.box(0,4.5,7.63,9.64,.69,3.72,gold,l?0:.3);
}
function healthCentre(k,l){
 k.box(0,3.64,-1,23.8,7.28,11.8,'#ebe2c1',l?0:.54);
 k.box(0,3.71,-1,24.2,.33,12.06,teal);
 k.box(0,7.46,-1,24.31,.55,12.4,teal,l?0:.24);
 for(const s of sides){
  for(let i=0;i<2;i++)ribbon(k,l,7.46*s,1.95+i*3.65,4.96,7.62,1.93,5);
  k.box(s*8,8.15,-3.2,3.82,1.08,3.56,stone);
  k.cyl(s*8,8.74,-3.2,1.44,.18,dark,12);
  if(!l)for(let i=-2;i<=2;i++)k.box(s*8+.45*i,8.89,-3.2,.12,.15,2.19,stone);
 }
 k.box(0,4.15,3.79,6.4,8.3,4.57,teal,l?0:.43);
 k.box(0,2.07,6.09,4.77,4.01,.18,dark);
 k.box(0,3.98,6.43,8.6,.5,2.71,cream,l?0:.21);
 k.box(0,6.54,6.25,4.17,4.14,.55,cream,l?0:.36);
 k.box(0,6.54,6.58,3.25,1.03,.29,red);
 k.box(0,6.54,6.58,1.02,3.29,.29,red);
 for(const s of sides)k.box(2.06*s,1.85,6.28,1.8,3.44,.13,glass);
}
function grocer(k,l){
 k.box(0,2.65,-.8,24,5.3,11.6,'#dfae6d');
 k.box(0,5.34,-.8,24.67,.33,12.22,cream);
 k.box(0,5.69,-.8,24.13,.45,11.92,teal);
 for(const s of sides)ribbon(k,l,7*s,1.92,5,8.36,2.32,6);
 k.box(0,1.72,5,4.33,3.44,.19,dark);
 for(let i=-10;i<=10;i++){
  const col=i%2?cream:rust;
  k.box(i*1.13,4.03,6.04,1.13,.25,2.7,col,0,.32);
  k.box(i*1.13,3.42,7.26,1.13,.57,.16,col);
 }
 // An apple on a broad fascia.
 k.box(0,5.96,5.02,7.5,3.88,1.1,teal,l?0:.53);
 for(const s of sides)k.ball(.62*s,6.38,5.76,1.22,1.47,.49,red);
 k.rod([0,7.32,5.76],[.32,8.62,5.76],.17,dark);
 k.ball(1.03,8.29,5.76,.93,.43,.26,olive);
}
function signalBay(k,l){
 k.box(0,.16,0,32,.32,16,stone);
 k.box(0,3.51,0,31.6,6.84,15.3,buff);
 k.box(0,7,0,32.2,.54,15.97,olive);
 k.box(0,7.42,0,31.55,.3,15.41,'#8e9853');
 for(let i=-2;i<=2;i++){
  const x=i*6.11,drop=5.1;
  k.box(x,2.94,7.7,5.31,5.24,.18,'#251f22');
  k.box(x,5.59-drop/2,7.84,5.22,drop,.15,olive);
  k.box(x,5.57-drop,7.97,5.2,.24,.23,gold);
  if(l<2)for(let j=.28;j<drop;j+=.41)k.box(x,5.65-j,7.98,5.2,.07,.075,dark);
  k.box(x,5.9,8.02,5.9,.42,1.29,dark);
  if(i<2)k.box(x+3.05,3.5,0,.29,7.1,16.25,olive);
 }
 const mast=-11;
 for(let j=0;j<4;j++){
  const a=j*PI/2+PI/4,b=a+PI/2;
  const point=(i,t)=>[mast+(2.12-i*.23)*cos(t),7.57+i*3.13,-1+(2.12-i*.23)*sin(t)];
  k.rod(point(0,a),point(5,a),.18,cream);
  for(let i=0;i<5;i++){
   k.rod(point(i,a),point(i+1,b),.12,i%2?red:cream);
   if(l<2)k.rod(point(i,a),point(i,b),.105,dark);
  }
 }
 k.cyl(mast,23,-1,1.24,.47,olive,8);
 k.cyl(mast,25.2,-1,.14,4.3,cream,8);
 k.ball(mast,27.38,-1,.34,.35,.34,red);
 for(const s of sides){
  k.rod([mast,20+s*2,-1],[mast+s*2,20+s*2,0],.23,dark);
  k.cyl(mast+s*2,20+s*2,0,1.39,.75,stone,12,1.12,s*.6,0,1.73);
  k.cyl(mast+s*2,20+s*2+.21,.34,1.3,.11,cream,12,1.12,s*.6);
 }
 const tip=i=>[sin(i*PI/5)*(i%2?.52:1.34),6.89+cos(i*PI/5)*(i%2?.52:1.34),8.72];
 k.cyl(0,6.89,8.47,1.65,.45,dark,16,PI/2);
 for(let i=0;i<10;i++)k.tri([0,6.89,8.72],tip(i+1),tip(i),cream);
}
function patioHouse(k,l,v){
 const wall=[buff,'#e2d5b2','#d38e63',stone][v],roof=[teal,rust,'#536e83',olive][v];
 k.box(0,1.77,-.55,14,3.54,7.8,wall,l?0:.3);
 k.box(0,3.54,-.55,14.64,.35,8.59,cream);
 k.box(0,3.91,-.55,14.36,.45,8.44,roof,l?0:.2);
 const offset=v%2?-2.6:2.6;
 k.box(offset,5.57,-.9,7.71,3.18,6.18,wall,l?0:.24);
 k.box(offset,7.27,-.9,8.42,.35,6.98,cream);
 k.box(offset,7.62,-.9,8.14,.41,6.89,roof,l?0:.15);
 for(const s of sides)k.group(0,0,-.55,0,s<0?PI:0,0,()=>{
  ribbon(k,l,s*offset,5.59,3.12-s*.35,6.7,1.68,5);
  ribbon(k,l,-4.28,1.9,3.99,4.54,1.78,3);
  ribbon(k,l,4.28,1.9,3.99,4.54,1.78,3);
 });
 k.box(0,1.45,3.45,1.74,2.84,.16,roof);
 k.box(0,1.85,3.57,1.31,1.47,.12,glass);
 k.box(0,3.34,4.06,3.82,.18,2.1,cream);
}
export const neighborhoodModels={
 veranda:residence,terrace:townhouse,paradeShop:storefront,cinema,ballroom,...gardenModels,
 wardOffice:fortModels.fortHQ,courtPalm:terrainModels.palm,
 signalBay,schoolhouse,healthCentre,grocer,patioHouse
};
