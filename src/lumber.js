// The two truck drives meet the same public road. The narrower skid paths
// loop into uncut woodland behind the kilns.
import {rng} from './valley.js';

const plots=[
 // Model, position, angle, condition, half-width/depth of the working pad.
 ['sawHall',-2,-11,0,0,17.6,8.3],
 ['logDeck',-28,-11,0,0,9.6,3.3],
 ['logDeck',24,-11,0,1,9.6,3.3],
 ['logGantry',-44,-11,0,0,7,9],
 ['dustSilo',9,-26,0,0,4.6,8.5],
 ['dryKiln',40,-14,0,0,6,10.5],
 ['dryKiln',53,-12,-.04,1,6,10.5],
 ['timberShed',-33,15,-.16,1,12,7],
 ['timberShed',-2.42,15,.04,0,12,7],
 ['timberShed',28.33,12,.23,0,12,7],
 ['millOffice',-10,39,.17,0,8.5,6.6],
 ['toolShop',51,31,.48,0,10.5,7.8]
];
const roads=[
 [[-45,62],[-44,51],[-39,34],[-53,16],[-58,0],[-58,-21],[-50,-27],[-30,-32],[-9,-36],[22,-36],[45,-31],[62,-25],[66,-12],[65,3],[48,14],[35,24],[17,28],[17,40],[24,50],[30,55],[30,62]],
 [[-53,16],[-49,3.52],[-26,1],[-5,2],[22,.2],[39,-1],[46,1],[52,3],[65,3]],
 [[-39,34],[-30,28],[-14,27],[17,28]],
 [[-17,1.4],[-17.5,12],[-19,27.3]],
 [[12.54,.83],[12.45,16],[17,28]]
];
const trails=[
 [[-50,-27],[-61,-29],[-67,-38],[-63,-45],[-48,-53],[-39,-51],[-35,-44],[-30,-32]],
 [[-35,-44],[-23,-48],[-16,-46],[-9,-36]]
];
const lanes=[];
for(const line of [...roads,...trails])for(let i=1;i<line.length;i++){
 const [x,z]=line[i-1],[u,v]=line[i];
 const dx=u-x,dz=v-z;
 lanes.push([x,z,dx,dz,dx*dx+dz*dz,trails.includes(line)?2.4:4.4]);
}
const pads=plots.map(([,x,z,a,,w,d])=>[x,z,Math.cos(a),Math.sin(a),w,d]);
function clear(x,z,r=0){
 for(const [u,v,c,s,w,d] of pads){
  const dx=x-u,dz=z-v;
  if(Math.abs(dx*c-dz*s)<w+r+1 && Math.abs(dx*s+dz*c)<d+r+1)return true;
 }
 for(const [u,v,dx,dz,l,width] of lanes){
  const t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*dz)/l));
  if((x-u-t*dx)**2+(z-v-t*dz)**2<(width+r)**2)return true;
 }
 return false;
}
export function lumberPlan(){
 const items=plots.map(([type,x,z,yaw,variant])=>({type,x,z,yaw,variant,scale:1}));
 return {w:146,d:116,items,clear,roads};
}

export function paintLumber(g){
 const rand=rng(5818);
 function lane(line,width,c){
  g.beginPath();
  for(const [x,z] of line)g.lineTo(x,z);
  g.strokeStyle=c;g.lineWidth=width;g.stroke();
 }
 g.save();g.lineCap=g.lineJoin='round';
 for(const [type,x,z,a,v,w,d] of plots){
  g.save();g.translate(x,z);g.rotate(-a);
  g.fillStyle='#a48656';g.beginPath();g.roundRect(-w-.9,-d-.9,2*w+1.8,2*d+1.8,2.2);g.fill();
  g.fillStyle=type==='timberShed'&&v?'#665045':type==='dryKiln'?'#b2a489':'#c29d6d';
  g.fillRect(-w,-d,2*w,2*d);
  if(type==='timberShed'&&!v)for(let i=-2;i<=2;i++)lane([[4.3*i,4],[4.3*i,8]],.15,'#f6d291');
  if(type==='logDeck')for(let i=0;i<29;i++){
   g.fillStyle='#ffd16f69';g.beginPath();g.arc(rand()*17-8.5,rand()*6-3,.2+rand()*.81,0,Math.PI*2);g.fill();
  }
  g.restore();
 }
 for(const line of trails){lane(line,4.3,'#947243');lane(line,3.75,'#cba469');lane(line,1.52,'#ac9a57')}
 for(const [width,color] of [[8.6,'#816548'],[7.85,'#ad8b62'],[6.32,'#c6a175'],[3.4,'#b79066']])
  for(const line of roads)lane(line,width,color);
 // Gravel, old wheel marks and the fire scar stay fixed through zoom.
 for(let i=0;i<770;i++){
  const x=rand()*134-67,z=rand()*99-45;
  if(!clear(x,z,-1.3))continue;
  g.fillStyle=i%3?'#67453539':'#ffdd9b44';g.beginPath();
  g.ellipse(x,z,.08+rand()**3*1.44,.13+rand()*.52,rand()*3,0,Math.PI*2);g.fill();
 }
 for(let i=0;i<33;i++){
  g.fillStyle='#36282765';g.beginPath();g.arc(-31+rand()*12-6,8+rand()*13,rand()*3,0,Math.PI*2);g.fill();
 }
 g.restore();
}

const oak='#b16b36',pine='#df9c52',wood='#794128',rail='#82492f',cream='#f7d591',
 red='#b83e2b',teal='#327673',rust='#89442b',yellow='#f1a323',glass='#345560',
 iron='#40414a',steel='#657986',ash='#4b3833',black='#282227',sides=[-1,1],half=Math.PI/2;

// A half-ellipse in YZ. A failed sheet leaves the underlying truss exposed.
function arch(k,lod,w,d,h,r,tone,bays,failed){
 const n=lod===2?6:10;
 const p=(x,i)=>[x,h+r*Math.sin(i*Math.PI/n),-d*Math.cos(i*Math.PI/n)];
 for(let i=0;i<n;i++){
  for(let j=0;j<=bays;j++){
   const x=w*(2*j/bays-1),u=x+2*w/bays,end=!j||j===bays;
   if(end||lod<2||j%2===0)k.beam(p(x,i),p(x,i+1),end?.36:.2,end?.36:.21,end?cream:iron);
   if(j===bays||failed(j,i/n))continue;
   const panel=(7*j+3*i)%19;
   const color=panel===7?rust:panel===16?'#926144':tone;
   k.quad(p(x,i),p(x,i+1),p(u,i+1),p(u,i),color);
   if(lod===0&&i%2===0)k.beam(p(x,i),p(u,i),.077,.09,iron);
  }
  for(const s of sides)k.tri([s*(w-.12),h,0],p(s*(w-.12),i+(s<0?1:0)),p(s*(w-.12),i+(s<0?0:1)),wood);
  if(!lod&&i%2)for(const s of sides){
   const [,y,z]=p(w,i);
   k.cyl((w+.19)*s,y,z,.139,.18,iron,6,0,0,half);
  }
 }
 for(const s of sides)k.box(0,h,d*s,2*w,.31,.36,pine);
}

function sawHall(k,lod){
 k.box(0,.22,0,33,.44,13.3,iron);
 k.box(0,3,-6.24,32,6,.42,wood);
 k.box(0,5.98,0,32.2,.44,12.8,ash);
 // The roller lines pass through both side openings at the same height.
 k.box(0,1.32,0,33.4,.48,2.52,iron);
 for(const x of [-13,-6,1,8,15])k.box(x,.89,0,.51,.94,2,steel);
 for(const x of [-16,-1,0,1,2,16])k.cyl(x,1.78,0,.34,2.51,steel,8,half);
 for(const s of sides){
  for(const z of [-4.44,4.44])k.box(s*15.89,2.9,z,.32,5.78,3.56,oak);
  k.box(s*15.8,5.22,0,.46,1.54,6.33,pine);
  k.box(s*8.86,2.98,6,12.3,5.68,.4,oak);
  k.box(s*8.6,3.5,6.27,10.87,2.6,.19,glass);
  k.box(s*8.6,4.54,6.4,10.88,.48,.1,'#73968e');
  k.box(s*8.6,2.13,6.46,10.98,.29,.41,pine);
  k.box(s*4.34,2.78,6.81,3.12,4.7,.25,teal);
  k.beam([s*2.97,.62,7],[s*5.67,4.86,7],.24,.21,cream);
  for(const x of [3,7.61,12,15.76]){
   k.box(s*x,3.1,6.51,.48,6.2,.56,wood);
   if(lod<2){
    k.box(s*x,.58,6.51,.73,1.16,.71,iron);
    k.box(s*x,5.5,6.82,.73,.83,.11,yellow);
    k.cyl(s*x,5.5,6.93,.16,.16,iron,6,half);
    k.beam([s*x,4.6,6.68],[s*(x-1.34),5.89,6.68],.26,.29,pine);
   }
  }
  if(lod<2)for(let i=0;i<6;i++)k.box(s*(6.8+1.4*i),3.42,6.48,.16,2.45,.23,wood);
 }
 k.box(0,5.68,6.69,32.7,.63,.67,rail);
 arch(k,lod,16.55,7,6.2,4.85,red,8,(j,i)=>j===6&&i>=.5&&i<.8);
 k.beam([8.3,10.86,.3],[12.5,6.05,4.96],.29,.24,oak);
 k.beam([12.5,10.86,.3],[8.3,6.05,4.96],.29,.24,rail);
 // Enamel circular saw over the open doors.
 k.group(0,7.15,7.13,-.51,0,0,()=>{
  k.cyl(0,0,0,3.25,.49,iron,20,half);
  k.cyl(0,0,.25,2.91,.18,teal,20,half);
  k.cyl(0,0,.37,2.12,.15,cream,20,half);
  for(let i=0;i<14;i++){
   const a=i*Math.PI/7;
   const tip=(t,r)=>[r*Math.cos(a+t),r*Math.sin(a+t),.44];
   k.tri(tip(0,1.8),tip(.39,2.73),tip(.39,1.82),cream);
  }
  k.cyl(0,0,.46,.86,.2,rust,10,half);
  k.cyl(0,0,.63,.45,.23,yellow,6,half);
  if(lod<2)for(const s of sides)
   for(const t of sides)k.cyl(1.72*s,1.72*t,.46,.096,.14,iron,6,half);
 });
}

function logDeck(k,lod,v){
 const d=v?1.36:1.94;
 for(const s of sides){
  k.box(0,1.43,s*d,18.9,.71,.39,yellow);
  k.box(0,1.14,s*d,18.94,.2,.5,iron);
  for(const x of [-8,-4,0,4,8]){
   k.box(x,.62,s*d,.47,1.24,.51,iron);
   k.box(x,.23,s*d,.83,.46,.88,steel);
  }
 }
 for(let i=-8;i<=8;i+=lod===2?2:1){
  if(v&&i===4)continue;
  k.cyl(i*1.09,1.78,0,.34,d*2,i%5?steel:rust,8,half);
  if(lod<2)k.cyl(i*1.09,1.62,d+.22,.135,.19,iron,6,half);
 }
}

function logGantry(k,lod){
 // The bridge is fixed over a recessed receiving bed.
 for(const s of sides){
  const x=s*5.58;
  k.box(x,.17,0,1.15,.34,17.18,iron);
  k.box(x,.39,0,.43,.19,17.18,steel);
  for(const z of [-3.2,3.2]){
   k.box(x,.82,z,1.39,.9,2.39,iron);
   k.beam([x,1.24,z],[x,8.77,0],.84,.91,yellow);
   if(lod<2)k.cyl(x,1.15,z,.36,1.57,steel,8,0,0,half);
  }
  k.box(x,3.4,0,.89,.4,4.69,yellow);
  k.box(0,8.72,s*.91,14.14,1.28,.65,yellow);
  k.box(0,9.36,s*.91,14.28,.2,.75,iron);
  if(lod<2)for(let i=-5;i<=5;i++)k.box(i*1.2,8.71,s*1.24,.16,1.08,.09,rust);
  k.rod([2+s*.61,8.51,0],[2+s*.34,5.56,0],.08,iron);
  k.beam([2,5.6,0],[2+s,4.79,0],.35,.44,iron);
  k.beam([2+s,4.79,0],[2+s*.58,3.68,0],.35,.44,steel);
  for(const z of [-7,-4,0,4,7])k.box(s*2,.24,z,3.67,.48,.65,wood);
 }
 k.box(2,9.79,0,2.65,.76,3.31,steel,lod?0:.15);
 k.cyl(2,5.47,0,.51,.72,yellow,8,half);
 k.box(-4.48,8.65,1.76,2.5,2.5,2.34,yellow,lod?0:.16);
 k.box(-4.48,8.95,1.76,2.54,1.15,2.39,glass);
 k.box(-4.48,9.99,1.76,2.85,.31,2.71,rust);
}

function dustSilo(k,lod){
 for(const x of sides)for(const z of sides){
  k.box(x*2.22,3,z*2.22,.51,6,.51,iron);
  k.beam([x*2.22,.5,z*2.22],[-x*2.22,5.8,z*2.22],.23,.23,steel);
 }
 k.cyl(0,4.21,0,.58,4.37,steel,12,0,0,0,3.3);
 k.cyl(0,10.32,0,3.3,7.94,'#79918e',14);
 k.cyl(0,15.32,0,3.41,2.3,red,14,0,0,0,.75);
 for(const y of [6.34,9.42,12.31,14.29])k.cyl(0,y,0,3.41,.37,y===14.29?yellow:iron,14);
 k.cyl(0,16.61,0,.94,.54,iron);
 k.rod([0,12,2],[0,12,5],.65,steel);
 k.rod([0,12,5],[0,6.7,8.68],.65,steel);
 k.ball(0,12,5,.7,.7,.7,steel);
 for(const z of [3.78,6.89]){
  k.cyl(0,z<5?12:9.28,z,.84,.48,yellow,10,z<5?half:2.53);
 }
 if(lod<2){
  for(const x of [-.54,.54]){
   k.rod([2+x,0,3],[2+x,14.9,3],.09,iron);
   for(const y of [7,13])k.rod([2+x,y,3],[2+x,y,1.91],.09,iron);
  }
  for(let i=0;i<24;i++)k.box(2,1.45+i*.57,3,1.21,.11,.12,cream);
 }
}

function dryKiln(k,lod,v){
 k.box(0,3,0,9.52,6,16.5,rust);
 k.box(0,2.65,8.3,8.37,5.3,.34,black);
 k.box(0,v?4.25:5.08,8.52,8.09,v?2.27:.84,.23,steel,0,0,0,v?.13:0);
 k.group(0,0,0,0,half,0,()=>arch(k,lod,8.6,5,6,3.06,teal,5,(j,i)=>v&&j===2&&i<.42));
 for(const s of sides){
  k.box(s*4.47,3,8.39,.53,6,.45,cream);
  k.cyl(0,9.32,s*4,1.04,1.72,steel,10);
  k.cyl(0,10.3,s*4,1.44,.63,s>0&&v?rust:iron,10,0,0,0,.77);
  if(lod<2)for(let i=0;i<5;i++)k.box(4.76*s,3,-7+3.5*i,.27,6,.35,wood);
 }
 k.box(0,5.82,8.7,10,.42,.72,yellow);
}

function timberShed(k,lod,v){
 k.box(0,.42,0,21,.84,10.1,v?ash:wood);
 k.box(0,.87,0,21.2,.19,10.3,v?black:oak);
 for(let i=-2;i<=2;i++){
  const x=i*5;
  for(const s of sides){
   const broken=v&&i>=0&&s===1,h=broken?(i===1?1.6:3.3):4.92;
   k.box(x,h/2,s*4.54,.42,h,.48,v&&i>=0?ash:rail);
   k.box(x,1.09,s*4.54,.65,.74,.66,iron);
   if(!broken){
    k.beam([x,4.87,s*5.33],[x,7.12,0],.34,.31,oak);
    if(lod<2)k.beam([x,3.66,s*4.54],[x,5.97,s*2.11],.31,.32,pine);
   }else k.beam([x,h,s*4.54],[x-1,1.1,-1],.31,.35,ash);
  }
  if(i===2)continue;
  const damaged=v&&i>=-1;
  for(const s of sides){
   if(damaged&&s>0)continue;
   k.box(x+2.5,6,s*2.73,5,.35,6.07,damaged?ash:i===1?rust:'#526e72',0,s*.406);
   if(lod<2)k.box(x,6.17,s*2.73,.18,.2,6.08,steel,0,s*.406);
  }
 }
 if(v){
  k.box(4,2.27,.75,8.75,.38,5.13,iron,0,.39,.17,-.09);
  k.beam([-5,6.91,0],[10,1.21,2.1],.33,.4,black);
 }else k.box(0,7.24,0,20.38,.48,.47,cream);
}

function office(k,lod,shop){
 const w=shop?8.7:6.48,d=shop?5.65:4.2,h=shop?5.2:3.9;
 k.box(0,h/2,0,2*w,h,2*d,shop?wood:oak);
 k.box(0,.36,0,w*2+.14,.72,2*d+.15,iron);
 arch(k,lod,w+.38,d+.46,h,shop?3.05:2.37,shop?'#627879':red,5,(j,i)=>shop&&i>.5&&j===1);
 for(const s of sides){
  const x=s*w*.5;
  k.box(x,h*.43,d+.06,w*.78,h*.82,.21,shop?black:glass);
  if(shop){
   k.box(x,h*.79,d+.17,w*.82,s>0?.81:1.35,.19,steel,0,0,0,s>0?.03:-.11);
  }else{
   k.box(x,h*.43,d+.22,.19,h*.82,.14,cream);
   k.box(x,h*.55,d+.22,w*.78,.16,.14,cream);
  }
  k.box(s*(w-.13),h/2,d+.17,.39,h,.4,pine);
 }
 k.box(0,h-.23,d+.51,w*2+.47,.27,1.21,cream,0,.24);
 if(!shop){
  k.box(0,1.55,d+.1,1.61,3.1,.22,black);
  k.box(.83,1.49,d+.94,1.57,2.98,.19,teal,0,0,1.59);
  k.box(-3.71,6.42,-1.33,.75,2.18,.78,iron);
 }
}
export const lumberModels={sawHall,logDeck,logGantry,dustSilo,dryKiln,timberShed,
 millOffice:(k,lod)=>office(k,lod,false),toolShop:(k,lod)=>office(k,lod,true)};
export const lumberShadows=Object.fromEntries(plots.map(([key,,,,,w,d])=>[key,[w,d]]));
