// Port coordinates are measured from the turn at the end of the coastal highway.
import {aged} from './decay.js';
import {townhouse as wharfRow} from './urban-art.js';
import {wharfModels} from './wharf.js';
export {portPlan,paintPort} from './dockside.js';
const iron='#34434a',tar='#212d32',rust='#ae5138',red='#c45337',cream='#e6d5ac',
 copper='#418083',glass='#254451',brass='#dd9b43',stone='#a49a82';
function quayShed(k,lod,v){
 const broken=v===2, roof=[copper,'#a64f37','#745446','#4e6b7b'][v];
 const fine=lod===0;
 k=aged(k,broken?2:1);
 // Paired barrel roofs on a brick shell. One loading hall has lost its
 // roof skins and a corner of the front wall, exposing the steel trusses.
 k.box(0,.26,0,28,.52,20,stone);
 k.box(0,.55,0,26,.14,18,iron);
 k.box(0,3.6,-9.27,27,6.6,.6,broken?'#625749':'#ab7050');
 for(const side of [-1,1]){
  const x=side*6.7,open=broken&&side===1;
  k.box(x+side*6.45,3.57,open?-4:0,.5,6.68,open?10.4:19,broken?'#7e5742':'#b16c45');
  if(!open){
   k.box(x,3.6,8.93,13.4,6.8,.78,broken?'#665349':'#b87250');
   k.box(x,3.12,9.37,9.22,5.37,.31,iron);
   k.box(x,3.1,9.57,8.4,5.05,.12,'#182428');
   const drop=v===side?1.86:.82;
   k.box(x,5.63-drop/2,9.74,8.34,drop,.15,'#667c78');
   k.box(x,5.6-drop,9.86,8.36,.17,.15,brass);
   for(const sign of [-1,1]){
    k.box(x+sign*5.9,3.5,9.52,.84,6.2,.71,stone);
    if(lod<2)for(let j=0;j<5;j++)k.box(x+sign*4.64,1+j*.62,9.63,.28,.43,.24,j%2?tar:brass);
   }
   k.box(x,6.08,10.05,11.26,.26,2.4,roof,.08,.08);
   k.box(x,6,11.26,11.26,.23,.15,cream);
   k.box(x,7.6,9.18,10.8,1.55,.34,glass);
   for(let j=-4;j<=4;j++)k.box(x+j*1.23,7.57,9.42,.18,1.66,.16,iron);
  }
  function node(i,z){
   const a=Math.PI*(i/8-.5);
   return [x+6.78*Math.sin(a),6.91+3*Math.cos(a),z];
  }
  for(let j=0;j<8;j++){
   if(!open)k.tri([x,6.84,9],node(j+1,9),node(j,9),stone);
   for(let i=0;i<4;i++){
    const z=-10+i*5;
    if(open&&j>0&&(j%3!==0||i>0))continue;
    if(v===3&&side===-1&&((i===1&&j>1&&j<6)||(i===2&&j>3&&j<7)))continue;
    k.quad(node(j,z),node(j,z+5),node(j+1,z+5),node(j+1,z),
      (i+3*j+v)%9===1?'#845439':open?'#604e46':roof);
   }
   for(const z of [-10,-5,0,5,10]){
    if(open&&z>=5&&j>1)continue;
    if(lod===2&&!open&&v!==3&&z<10)continue;
    k.beam(node(j,z),node(j+1,z),.23,.23,open?iron:z===10?cream:'#596262');
   }
  }
  for(const z of [-9.5,-5,0,5,9.5]){
   if(open&&z>1)continue;
   k.box(x,6.84,z,13.54,.26,.23,iron);
   if(open||fine)for(const s of [-1,1]){
    k.beam([x,6.89,z],[x+s*4.67,9.07,z],.16,.16,iron);
   }
  }
  k.box(x+side*6.56,6.91,0,.32,.39,20,iron);
 }
 if(broken){
  k.box(8,2.32,5,9,.36,7,'#6a5141',0,.17,-.27,-.27);
  k.beam([.1,6.9,9.5],[12,1.1,8.9],.41,.4,iron);
 }
 if(lod<2)for(let i=-5;i<=5;i++)if(!broken||i<0)
   k.box(i*2.3,2.3+Math.sin(i),-9,.42,1.2,.25,'#865335');
}
function harborOffice(k,lod){
 k=aged(k,1);
 k.box(0,.43,0,20,.86,16,stone);
 k.box(0,4.21,0,19,7.2,15,'#bca67d',lod?0:.3);
 k.box(0,4.65,0,19.56,.51,15.64,rust);
 for(let i=-4;i<=4;i++){
  k.box(i*2,6.31,7.57,1.56,1.77,.27,i===3?tar:glass);
  if(Math.abs(i)>1)k.box(i*2,2.65,7.59,1.5,1.98,.29,i===-4?tar:glass);
 }
 k.box(0,2.42,7.7,4.2,3.44,.33,tar);
 k.box(-2.21,2.42,8.58,2.03,3.42,.19,copper,0,0,1.2);
 k.box(0,4.28,8.67,6,.32,2.93,copper);
 k.box(0,7.93,0,20,.63,16,copper,.18);
 k.box(0,8.29,0,18.57,.19,14.6,'#497477');
 // Raised letters on the inclined parapet can be read from the game camera.
 k.group(0,9.09,7.2,-.52,0,0,()=>{
  k.box(0,0,0,14,3.24,.48,iron,.16);
  const letters=['111101111100100','111101101101111','110101110101101','111010010010010'];
  letters.forEach((word,i)=>{
   for(let j=0;j<15;j++)if(word[j]==='1')
    k.box((i-1.5)*2.87+((j%3)-1)*.59,1.04-.52*Math.floor(j/3),.29,.6,.53,.17,cream);
  });
 });
 for(let i=0;i<3;i++)k.box(0,.14+i*.28,9.84-i*.62,5.6,.28,.76,stone);
 for(const s of [-1,1])k.box(s*9,4.13,7.61,.57,7.13,.78,rust);
 // An octagonal glazed pilot house, set back from the shipping office.
 k.cyl(3,10.04,-2.35,4.24,4.4,cream,8);
 k.cyl(3,12.09,-2.35,5.68,.76,red,8);
 k.cyl(3,13.83,-2.35,4.75,3,glass,8);
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4;
  k.cyl(3+Math.cos(a)*4.66,13.83,-2.35+Math.sin(a)*4.66,.21,3.11,cream,6);
 }
 k.cyl(3,15.51,-2.35,5.77,.63,iron,8);
 k.cyl(3,16.8,-2.35,5.82,2.1,'#bd5437',8,0,0,0,2.3);
 k.cyl(3,17.97,-2.35,2.5,.41,brass,8);
}
function pier(k,lod,v){
 k.box(0,.56,0,18,1.1,12,'#594738');
 k.box(0,1.12,0,18,.16,11.9,v===1?'#a57852':'#9d7451');
 for(const side of [-1,1]){
  k.box(0,.9,side*5.96,18,.57,.33,iron);
  k.box(0,1.23,side*5.59,18,.14,.22,'#e6b55f');
  for(let x=-8;x<9;x+=4){
   k.cyl(x,-.3,side*6,.42,3.84,tar,8);
   k.cyl(x,1.67,side*6,.42,.18,v===2?brass:stone,8);
  }
 }
 if(lod<2)for(let i=0;i<27;i++){
  k.box(-8.66+i*2/3,1.205,0,.071,.04,11.6,'#624a3a');
 }
 if(v===2)k.box(8.9,1.23,0,.22,.15,11.43,cream);
}
function light(k,lod){
 k=aged(k,1);
 const n=12;
 // The footing is sunk into the sea bed past the end of the pier.
 k.cyl(0,-1.4,0,6.6,2.9,iron,n);
 k.cyl(0,1,0,7,2,iron,n);
 k.cyl(0,2,0,6.7,.64,stone,n);
 for(let i=0;i<4;i++)
   k.cyl(0,4.35+4*i,0,4.5-i*.48,4,i%2?red:cream,n,0,0,0,4.02-i*.48);
 k.box(0,4.01,4.16,2,3.28,.55,tar);
 k.cyl(0,18.53,0,4.25,.74,iron,n);
 k.cyl(0,19.04,0,3.84,.38,cream,n);
 k.cyl(0,20.44,0,2.34,2.68,glass,n);
 for(let i=0;i<n;i++){
  const a=i*2*Math.PI/n;
  if(i%2===0)k.cyl(2.33*Math.cos(a),20.46,2.33*Math.sin(a),.136,2.86,brass,6);
  if(!lod)k.cyl(3.79*Math.cos(a),19.59,3.79*Math.sin(a),.078,1.13,iron,5);
 }
 if(!lod)k.ring(0,20.09,0,3.79,.075,iron,n,4,Math.PI/2);
 k.cyl(0,22.46,0,3.38,1.58,red,n,0,0,0,.66);
 k.ball(0,23.37,0,.52,.52,.52,brass);
}
// A shuttered cold store, older than the ribbed loading sheds. Chimney and
// faded white paint run up the brickwork, with a missing corner of the parapet.
function iceWorks(k,lod){
 k=aged(k,2);
 const brick='#a2563e';
 k.box(0,6,0,23.8,12,14,brick);
 k.box(0,.67,0,24,1.3,14.4,stone);
 for(const s of [-1,1]){
  for(let y=2.8;y<12;y+=3.55)for(let i=-3;i<=3;i++){
   k.box(i*3.2,y,7*s,2.3,2.2,.36,(i===2&&y>8)||i===-2?tar:glass);
   k.box(i*3.2,y-1.1,7.23*s,2.53,.23,.47,stone);
   if(lod<2){
    k.box(i*3.2,y,7.21*s,.12,2.1,.1,iron);
    k.box(i*3.2,y+.2,7.21*s,2.3,.13,.1,iron);
   }
  }
  for(let i=-1;i<=1;i++){
   k.box(11.95*s,8.5,3.8*i,.45,2.62,2.2,glass);
   k.box(11.95*s,4.8,3.8*i,.48,2.59,2.2,tar);
  }
  k.box(11.7*s,12.55,0,.66,1.4,14,brick);
 }
 k.box(0,12.1,0,23,.26,13.5,iron);
 k.box(0,12.62,6.82,23.7,1.73,.6,brick);
 k.box(0,13.55,6.87,24,.22,.84,cream);
 k.box(3,12.62,-6.83,17,1.5,.53,brick);
 k.box(0,2.4,7.32,5.6,4.78,.48,tar);
 k.box(0,4.85,7.52,6.5,.42,2.84,copper);
 k.box(-8,13,-3,5.6,3.1,6.4,'#734333');
 k.cyl(-8,20,-3,2.47,14,'#994735',14,0,0,0,1.57);
 for(let j=0;j<4;j++)k.cyl(-8,19+j*2.2,-3,2.25-j*.138,.4,j>1?cream:iron,14);
 k.cyl(-8,27,-3,1.83,.7,brick,14);k.cyl(-8,27.36,-3,1.24,.06,tar,14);
 k.group(0,14,6.2,-.55,0,0,()=>{
  k.box(0,0,0,10.2,4.1,.3,copper);
  for(const [x,bars] of [[-3,'111010111'],[0,'111100111'],[3,'111110111']]){
   for(let i=0;i<9;i++)if(bars[i]==='1')
    k.box(x+(i%3-1)*.77,1-Math.floor(i/3),.19,.8,1.01,.14,cream);
  }
 });
}
function yardRail(k,lod){
 k.box(0,1.04,0,3.97,1.75,.08,'#686b60');
 k.box(0,2.1,0,4,.17,.14,rust);
 k.box(-1.92,1.16,0,.19,2.32,.17,iron);
 if(!lod)for(let i=-4;i<5;i++)k.box(i*.42,1.06,0,.09,1.84,.16,'#4c514a');
}
function towShop(k,lod){
 k=aged(k,2);
 k.box(0,1.86,0,13,3.7,6.6,'#b58148');
 k.box(0,3.87,0,13.7,.44,7.4,'#715138');
 for(const x of [-3.9,.13,4.05]){
  k.box(x,1.6,3.35,3.2,3.2,.3,tar);
  k.box(x,2.71,3.57,3.19,.94,.15,'#58686c');
 }
 k.group(0,4.2,3.16,-.56,0,0,()=>{
  k.box(0,0,0,7.7,2.4,.33,rust);
  k.box(-2.36,.67,.19,1.91,.42,.22,cream);k.box(-2.36,0,.2,.4,1.66,.22,cream);
  for(const s of [-1,1]){
   k.box(.67*s,0,.19,.4,1.68,.24,cream);k.box(0,.65*s,.19,1.41,.4,.23,cream);
   k.box(2.42+.81*s,0,.21,.34,1.77,.21,cream,0,0,0,-.18*s);
   k.box(2.42+.31*s,-.3,.21,.33,1.19,.21,cream,0,0,0,.42*s);
  }
 });
}
export const portModels={wharfRow,pier,light,harborOffice,quayShed,towShop,yardRail,iceWorks,...wharfModels};
