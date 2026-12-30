// Port coordinates are measured from the turn at the end of the coastal highway.
import {aged} from './decay.js';
import {rng} from './valley.js';
const iron='#34434a',tar='#212d32',rust='#ae5138',red='#c45337',cream='#e6d5ac',
 copper='#418083',glass='#254451',brass='#dd9b43',stone='#a49a82';
const piers=[[32,4],[70,5],[108,3]];
const sheds=[[-116,24,0],[-78,24,2],[-48,24,1],[-119,81,1],[-83,81,0],[-47,81,3]];
export function portPlan(){
 const items=[];
 function add(type,x,z,variant=0){
  items.push({type,x:x+22,z:z-60,variant,scale:1,yaw:0});
 }
 for(const [x,z,v] of sheds)add('quayShed',x,z,v);
 add('harborOffice',-12,26);
 for(const [z,n] of piers)for(let i=0;i<n;i++)add('pier',23+18*i,z,i===n-1?2:i%2);
 // The lighthouse stands on a masonry extension of the south breakwater.
 add('light',74.6,108);
 return {w:266,d:134,items};
}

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
   k.cyl(x,.81,side*6,.42,1.62,tar,8);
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
export const portModels={pier,light,harborOffice,quayShed};

export function paintPort(g){
 const rand=rng(8381);
 g.save();g.translate(22,-60);
 function rect(x,z,w,d,c){g.fillStyle=c;g.fillRect(x,z,w,d)}
 function line(a,b,c,d,w,color){
   g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.moveTo(a,b);g.lineTo(c,d);g.stroke();
 }
 // Marine growth around the sheet piles and along the shadow of each pier.
 for(const [z,n] of piers){
  rect(13,z-9,18*n+5,18,'#153e4559');
  rect(13,z-7,18*n+1,14,'#0e3444a0');
  for(let j=0;j<135;j++){
   const a=(z===32?28:16)+rand()*(n*18-10),b=z+(rand()>.5?1:-1)*(6.7+rand()*5.7);
   line(a,b,a+.25+rand()*2.4,b+.13,.06+rand()*.21,'#b8f4d97a');
  }
 }
 rect(-146,8,160,113,'#4b473b');
 rect(-145,9,157,110,'#928e7f');
 for(const x of [-137,-98,-29])rect(x-4,0,8,14,'#898575');
 for(let x=-145;x<11;x+=9)for(let z=9;z<118;z+=10){
  rect(x,z,8.93,9.91,rand()<.46?'#efe4bc20':'#504b3e19');
 }
 for(const z of [43,58,99,113])line(-141,z,7,z,.32,'#f8d884');
 for(const z of [50,106])for(let x=-141;x<6;x+=7)rect(x,z,3,.28,'#efdaac');
 for(const x of [-137,-98,-29])for(let z=10;z<100;z+=6)rect(x,z,.2,2.8,'#e8dbb7');
 for(const [x,z] of sheds){
  rect(x-14,z-11,29,24,'#534e4380');
  for(let i=-12;i<=12;i+=4)rect(x+i,z+10,.16,7,'#e6ddbd');
 }
 for(let i=0;i<44;i++){
  const x=rand()*150-141,z=rand()*96+16,r=2+rand()*8;
  const gradient=g.createRadialGradient(x,z,0,x,z,r);
  gradient.addColorStop(0,i%2?'#38231d55':'#454e2982');gradient.addColorStop(1,'#44301a00');
  rect(x-r,z-r,2*r,2*r,gradient);
 }
 for(let i=0;i<158;i++){
  let x=-144+rand()*151,z=11+rand()*105;
  for(let j=0;j<3;j++){
   const a=x+rand()*3-1,b=z+rand()*2;
   line(x,z,a,b,.04+rand()*.19,'#4543307a');x=a;z=b;
  }
 }
 for(let z=10;z<118;z+=2){
  rect(11,z,3,1.9,z%4?'#453e32':'#625448');
  rect(10,z,1,1.9,z%4?brass:iron);
  if(z>22)rect(14,z,.5+rand()*2,1.85,'#e4f9d78c');
 }
 // Painted berth identifiers on the quay.
 g.textAlign='center';g.textBaseline='middle';g.font='900 5px sans-serif';g.fillStyle='#ebe0babe';
 for(const [i,[z]] of piers.entries()){
  rect(-6,z-4,12,8,'#545b54');
  g.fillStyle='#ebe0ba';g.fillText('0'+(i+1),0,z+.16);
 }
 for(let x=-144;x<14;x+=2)rect(x,118,1.93,2,x%4?'#65513d':'#513f31');
 g.restore();
}
