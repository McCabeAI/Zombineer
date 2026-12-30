// One family of prefabricated military buildings, seen before and after a breach.
// In both plans local +Z leads through the gate to the highway.
import {rng} from './valley.js';
const {PI,cos,sin}=Math, sides=[-1,1];
const olive='#637443', moss='#849352', buff='#c9ad76', sand='#f4e5b9', gold='#ecac30',
 iron='#38494b', steel='#697673', windowBlue='#274658', medical='#288570', dark='#352e2b',
 soot='#50443a', rust='#925238', ash='#867459', chalk='#e4d7aa';

export function fortPlan(kind){
 const lost=kind==='base', w=lost?202:76,d=lost?148:58, items=[];
 const add=(type,x,z,variant=0,yaw=0)=>items.push({type,x,z,variant,yaw,scale:1});
 const edge=lost?96:34, end=lost?68:24;
 // Panels stop at the tower foundations. Damage is per panel, not per visit.
 function run(x,z,len,n,angle,breaks=[]){
  const span=len/n;
  for(let i=0;i<n;i++){
   const t=span*(i+.5);
   add('fortWall',x+t*cos(angle),z-t*sin(angle),span+(breaks[i]??0)*100,angle);
  }
 }
 const q=edge-2;
 run(-q,-end,2*q,lost?12:4,0,lost?[1,2,1,3,2,1,1,2,3,1,2,1]:[]);
 for(const side of sides){
  run(edge*side,-end+2,(end-2)*2,lost?8:3,-PI/2,
   lost?(side>0?[1,3,2,2,1,1,3,2]:[2,1,1,3,1,2,3,1]):[]);
  const gap=lost?9:6;
  run(side>0?gap:-q,end,q-gap,lost?6:2,0,lost?[1,3,2,1,2,3]:[]);
  for(const z of [-end,end])add('fortWatch',side*edge,z,lost?(side*z>0?1:2):0);
 }
 add('fortGate',0,end,lost?1:0);
 if(!lost){
  add('fortHQ',0,-14);
  for(const x of [-21,21]){
   add('fortHall',x,-14);
   add('fortHall',x,0,x<0?1:0);
  }
  add('fortHall',-21,13);
 }else{
  for(const [x,v] of [[-71,1],[-29,2],[52,3]])add('fortHangar',x,-47,v);
  add('fortHQ',10,-46,1);
  for(const [i,x] of [-77,-56,-35,30,52,73].entries()){
   for(const [j,z] of [-10,5,20,35,50].entries()){
    if(x>0 && z>=20 || x===-56 && z===5)continue;
    add('fortHall',x,z,2+(i*3+j*5)%4);
   }
  }
  add('fortHangar',-8,7,3,PI/2);
  add('fortHQ',-11,41,2);
 }
 return {w,d,items};
}

// White star medallion, bolted into the fascia above an entrance.
function crest(k,x,y,z,r,lod){
 k.cyl(x,y,z,r,.14,iron,16,PI/2);
 if(lod!==2)k.ring(x,y,z+.075,r*.9,r*.054,gold,16,4);
 const center=[x,y,z+.086],point=i=>{
  const a=i*PI/5,b=r*(i%2?.36:.82);
  return [x-b*sin(a),y+b*cos(a),z+.086];
 };
 for(let i=0;i<10;i++)k.tri(center,point(i),point(i+1),sand);
}

function fortWall(k,lod,v){
 const state=Math.floor(v/100),w=v%100, width=w/5;
 const heights=[[1,1,1,1,1],[1,1,.82,1,1],[1,.69,.25,.41,.9],[.54,.09,0,0,.32]][state];
 for(let i=0;i<5;i++){
  const x=(i-2)*width,h=2.84*heights[i];
  if(!h)continue;
  k.box(x,h*.5,0,width-.035,h,.72,h<1.65?soot:state?ash:buff,lod===0?.08:0);
  k.box(x-width*.5+.135,h*.5,0,.29,h+.13,.93,state?steel:olive);
  if(h>2.8)k.box(x,h,0,width,.24,.96,state?iron:olive);
  else if(h>.5)k.box(x,h,.04,width-.31,.18,.6,dark,0,0,0,i%2?.11:-.126);
  if(lod!==2&&h>1.42){
   k.box(x,.34,0,width,.68,.8,state?soot:ash);
   if(!lod)for(const side of sides)k.box(x+side*.75,h*.65,0,.065,.95,.73,state?soot:ash);
  }
 }
}

function fortWatch(k,lod,v){
 const broken=v>0;
 k.box(0,.35,0,4.42,.7,4.42,broken?soot:ash);
 for(const x of sides)for(const z of sides){
  const h=[6.2,4+(x+z)*.96,2.24+z*1.06][v];
  k.box(x*1.6,h/2,z*1.6,.57,h,.57,broken?soot:olive);
  k.box(x*1.6,.82,z*1.6,.85,1.55,.85,broken?rust:buff);
  if(!broken){
   k.beam([x*1.6,1.36,z*1.57],[-x*1.6,5.8,z*1.57],.24,.29,iron);
   k.beam([x*1.57,1.36,z*1.6],[x*1.57,5.8,-z*1.6],.24,.29,iron);
  }
 }
 if(v===2)return;
 k.group(0,broken?4.07:6,0,broken?.48:0,0,broken?-.49:0,()=>{
  k.box(0,0,0,5.3,.58,5.3,iron,lod?0:.15);
  k.box(0,.77,0,4.3,1.2,4.3,broken?rust:buff);
  k.box(0,1.82,0,4.15,1.25,4.15,broken?dark:windowBlue);
  for(const x of sides)for(const z of sides){
   k.box(x*2.03,1.85,z*2.03,.24,1.52,.24,broken?ash:sand);
   if(!lod)k.box(x*.72,1.85,z*2.08,.12,1.5,.12,iron);
  }
  k.box(0,2.54,0,5.13,.28,5.13,broken?dark:gold);
  k.box(0,2.99,0,5.2,.77,5.2,broken?soot:olive,lod===2?0:.34);
  for(let i=-2;i<=2;i++)k.box(i,3.39,0,.12,.09,4.52,broken?rust:moss);
 });
}

function fortGate(k,lod,v){
 const end=v?7.44:4.55;
 for(const s of sides){
  const h=v?(s>0?1.11:4.09):4.48;
  k.box(s*end,h/2,0,3,h,4.41,v?ash:buff,lod?0:.15);
  k.box(s*end,.4,0,3.12,.8,4.58,v?dark:olive);
  if(h>2.5){
   k.box(end*s,2.47,0,3.12,1.42,4.52,v?dark:windowBlue);
   k.box(end*s,3.27,0,3.53,.2,4.81,v?soot:gold);
   if(lod!==2)for(const dx of [-1.42,0,1.42])k.box(end*s+dx,2.48,0,.13,1.4,4.64,v?steel:sand);
  }
 }
 k.group(v?-4.16:0,v?3.04:4.64,0,0,0,v?-.45:0,()=>{
  k.box(0,0,0,v?8.42:13.14,1.06,4.85,v?soot:olive,lod?0:.26);
  for(const s of sides){
   k.box(0,-.28,s*2.43,v?7.92:12.66,.18,.16,v?ash:gold);
   if(lod!==2)for(let i=-5;i<=5;i++){
    if(Math.abs(i)<2)continue;
    k.box(i*.72,.18,2.45,.31,.63,.09,v?rust:gold,0,0,0,-.54);
   }
  }
  crest(k,0,.47,2.58,1.4,lod);
 });
}

// The roofs of the barracks are folded steel with separate transverse ribs.
// Missing bays expose the concrete slab and the blackened frame underneath.
function fortHall(k,lod,v){
 const wreck=v>=2, med=v===1, length=14.4;
 k.box(0,.16,0,length+.5,.32,7.3,wreck?soot:ash);
 const profile=[[-3.55,2.65],[-3.04,3.73],[-1.72,4.48],[0,4.7],[1.72,4.48],[3.04,3.73],[3.55,2.65]];
 const spans=[[1,1,1,1,1,1],[1,1,1,1,1,1],[1,1,.74,0,0,.31],[0,.35,0,.07,.19,.09],[0,.1,.22,.73,1,1],[.37,.05,.08,0,0,.29]][v];
 for(let i=0;i<6;i++){
  const x=(i-2.5)*2.4, intact=spans[i]===1;
  for(const s of sides){
   if(i===2&&s===1)continue;
   const height=intact?2.9:(s<0?1.14:.44)+spans[i]*1.9;
   k.box(x,height/2,s*3.27,2.398,height,.39,wreck?i%2?ash:soot:buff);
   if(intact){
    k.box(x,1.72,s*3.48,1.76,1.31,.09,wreck?iron:sand);
    k.box(x,1.75,s*3.57,1.47,1.04,.09,wreck?dark:windowBlue);
    if(lod!==2)k.box(x,1.73,s*3.635,.115,1.07,.08,olive);
   }
  }
  if(!intact&&spans[i]<.22)continue;
  // The unsupported ribs cant inward into a breach.
  const tilt=intact?0:(i<3?-.32:.44), collapse=intact?0:(spans[i]-1)*2.88;
  k.group(x,collapse,0,0,0,tilt,()=>{
   for(let j=1;j<profile.length;j++){
    if(!intact&&j>2&&j<5&&spans[i]<.73)continue;
    const [z,a]=profile[j-1],[Z,b]=profile[j];
    if(intact||spans[i]>.7){
     k.box(0,(a+b)/2,(z+Z)/2,2.41,.25,Math.hypot(b-a,Z-z)+.04,
       wreck?soot:med?'#d3c79d':i%2?olive:'#77884f',0,-Math.atan2(b-a,Z-z));
    }
    if(lod!==2||!intact)k.beam([-1.13,a+.11,z],[-1.13,b+.11,Z],.15,.14,wreck?rust:iron);
   }
  });
 }
 for(const s of sides){
  const up=spans[s>0?5:0]===1;
  k.box(s*7.19,up?1.61:.54,0,.33,up?3.22:1.08,6.71,wreck?ash:buff);
  if(up)k.box(s*7.18,3.68,0,.32,1.18,4.52,wreck?ash:olive);
 }
 // A dark, recessed threshold and a leaf swung outward.
 if(spans[2]>.6){
  k.box(-1.2,1.52,2.84,2.42,2.82,.16,dark);
  k.box(-1.2,2.77,3.53,2.72,.27,1.12,wreck?rust:gold);
  k.box(-2.36,1.42,4.42,1.88,2.42,.15,wreck?ash:olive,0,0,-1.49);
  k.box(-1.2,.17,3.95,2.65,.34,1.15,ash);
 }
 if(med){
  k.box(1.55,4.89,0,4.6,.12,1.26,medical);
  k.box(1.55,4.895,0,1.26,.13,3.75,medical);
 }
 if(wreck){
  const gap=v===2?3.11:v===4?-3.59:0;
  k.beam([gap-2.95,.47,-2.8],[gap+2.48,.56,2.8],.39,.35,rust);
  k.beam([gap-2.62,.85,-2.9],[gap+1.6,.48,2.84],.23,.23,iron);
  k.box(gap-.76,.37,1.66,3.8,.12,1.71,dark,0,0,.11);
 }else if(lod!==2){
  for(const side of sides)for(let i=0;i<5;i++){
   k.box(-5.8+2.39*i,4.55,side*1.79,.18,.16,.4,buff);
  }
 }
}

function fortHQ(k,lod,v){
 const fallen=v>0;
 k.box(0,.28,0,17.5,.56,10.5,fallen?soot:ash);
 for(const s of sides){
  const h=fallen?(s>0?1.37:3.49):4.13;
  k.box(s*5.84,h/2,0,4.98,h,9.88,fallen?ash:buff);
  k.box(s*5.84,h,0,5.12,.32,10.25,fallen?soot:olive);
  if(!fallen||s<0){
   k.box(s*5.84,2.13,4.965,4.15,1.53,.18,fallen?dark:windowBlue);
   if(lod!==2)for(const dx of [-1.2,0,1.2])k.box(s*5.84+dx,2.13,5.08,.15,1.68,.12,fallen?rust:sand);
   if(!fallen)for(let i=-2;i<=2;i++)k.box(s*5.84,4.21,i*1.95,5.12,.18,.14,iron);
  }
 }
 k.box(0,2.19,0,6.76,4.38,10.25,fallen?soot:olive);
 k.box(0,1.68,5.14,3.58,3.31,.2,dark);
 for(const s of sides)k.box(1.99*s,1.63,5.95,1.57,3.18,.14,fallen?ash:moss,0,0,s*1.24);
 k.box(0,3.55,5.81,5.45,.46,2.01,fallen?iron:gold);
 k.group(0,4.25,0,fallen?.11:0,0,fallen?-.43:0,()=>{
  k.box(0,0,0,7.71,.48,10.64,fallen?dark:buff);
  k.box(0,1,0,6.55,1.81,9.55,fallen?dark:windowBlue);
  for(const x of [-3.2,-1.65,0,1.65,3.2])k.box(x,1,0,.21,1.81,9.72,fallen?ash:sand);
  if(v!==2){
   k.box(0,1.98,0,7.84,.25,10.41,fallen?rust:gold);
   k.box(0,2.53,0,7.98,1.04,10.57,fallen?soot:olive,lod===0?.44:0);
   for(let i=-2;i<=2;i++)k.box(i*1.42,3.07,0,.13,.13,9.88,fallen?ash:moss);
  }
  crest(k,0,1.83,5.32,1.52,lod);
 });
}

// Open hangars built rib by rib. The broken ends of each arch follow the
// blast outline, so even the distant silhouettes show the missing roof.
function fortHangar(k,lod,v){
 k.box(0,.21,0,31,.42,24.6,soot);
 const pattern=[
  [[0,8],[0,9],[1,11],[4,9],[7,10],[5,9],[3,7]],
  [[5,7],[7,10],[4,8],[2,10],[5,12],[7,12],[3,9]],
  [[0,9],[3,7],[5,10],[4,9],[0,8],[0,10],[4,9]]
 ][v-1];
 const arch=i=>[14.8*cos(i*PI/12),3.4+9.1*sin(i*PI/12)];
 const depth=24/7;
 for(const [i,[left,right]] of pattern.entries()){
  const z=(i-3)*depth;
  for(const side of sides){
   const h=side<0&&right===12?1.5:side>0&&left===7?1.67:3.5;
   k.box(side*14.8,h/2,z,.6,h,depth,h<3?dark:ash);
   k.box(side*14.81,h*.5,z+1.56,.92,h+.39,.48,iron);
  }
  for(let j=0;j<12;j++){
   const panel=j<left||j>=right;
   const rib=left===0||j<left+1||j>=right-1;
   if(!rib)continue;
   const [x,a]=arch(j),[X,b]=arch(j+1);
   if(panel)k.box((x+X)*.5,(a+b)*.5,z,Math.hypot(X-x,b-a)+.07,.29,depth+.02,
    j===left-1||j===right?dark:i%2?'#71644f':steel,0,0,0,Math.atan2(b-a,X-x));
   k.beam([x,a,z+1.56],[X,b,z+1.56],.53,.53,panel?iron:rust);
   if(!lod&&panel)k.beam([x,a,z],[X,b,z],.18,.21,iron);
  }
 }
 for(let i=-4;i<=4;i++){
  const h=2+((i+6+v)*11%5)*.83;
  k.box(i*3.23,h/2,-11.84,3.17,h,.36,i%2?ash:soot);
 }
 for(const s of sides){
  const h=s===1&&v===1?3.7:7.25;
  k.box(13*s,h/2,11.98,2.56,h,.72,rust);
  for(let i=0;i<3;i++)k.box(13*s,.98+i*.83,12.39,2.58,.29,.17,buff,0,0,0,-.18);
 }
 // One torn shutter remains attached to its rails.
 k.box(-8.4,2.58,12.2,6.83,4.94,.25,iron,0,0,0,-.14);
 if(lod!==2)for(let i=0;i<6;i++)k.box(-8.4,1+i*.74,12.36,6.73,.13,.12,steel,0,0,0,-.14);
}
export const fortModels={fortWatch,fortHall,fortGate,fortHQ,fortWall,fortHangar};

export function paintFort(g,kind){
 const lost=kind==='base', {w,d,items}=fortPlan(kind),rand=rng(lost?369:238),wide=w/2,deep=d/2;
 const box=(x,z,a,b,c)=>{g.fillStyle=c;g.fillRect(x-a/2,z-b/2,a,b)};
 const line=(width,c)=>{g.lineWidth=width;g.strokeStyle=c;g.stroke()};
 const circle=(x,z,r,c)=>{g.beginPath();g.arc(x,z,r,0,2*PI);g.fillStyle=c;g.fill()};
 function scorch(x,z,r){
  const shade=g.createRadialGradient(x,z,0,x,z,r);
  shade.addColorStop(0,'#211d1ae3');shade.addColorStop(.57,'#422e28b3');shade.addColorStop(1,'#714c3700');
  g.fillStyle=shade;g.fillRect(x-r,z-r,r*2,r*2);
 }
 function pad(x,z,r,medal){
  circle(x,z,r,'#494c43');circle(x,z,r-.34,lost?'#68675a':'#787f65');
  circle(x,z,r*.84,chalk);circle(x,z,r*.77,lost?'#666758':'#67735b');
  if(medal){
   g.beginPath();
   for(let i=0;i<10;i++){
    const t=i*PI/5,q=r*(i%2?.3:.71);
    g.lineTo(x-q*sin(t),z-q*cos(t));
   }
   g.closePath();g.fillStyle=chalk;g.fill();
  }else{
   for(const s of sides)box(x+s*r*.24,z,.158*r,.93*r,chalk);
   box(x,z,.51*r,.16*r,chalk);
  }
 }
 g.save();g.lineJoin='round';g.lineCap='round';
 g.beginPath();g.roundRect(-wide,-deep,w,d,6);g.fillStyle=lost?'#91815b':'#bea071';g.fill();
 const wd=lost?16:9;
 box(0,deep-2,wd,12,'#706d60');
 g.beginPath();g.roundRect(-wide,-deep,w,d,6);g.clip();
 box(0,0,w-6,d-6,lost?'#857957':'#b6a279');
 for(const it of items){
  const {type,x,z}=it;
  if(type==='fortHall')box(x,z,16.5,11,lost?'#6e6b59':'#a59871');
  if(type==='fortHangar')box(x,z,it.yaw?28:33,it.yaw?33:28,'#6b6a62');
  if(type==='fortWall'){
   const span=it.variant%100;
   box(x,z,it.yaw?2.3:span,it.yaw?span:2.3,lost?'#30272750':'#442f204a');
  }
 }
 if(lost){
  box(0,-23,175,12,'#6d6d61');
  box(14,12,12,71,'#6d6d61');
  box(0,65,wd,11,'#706d60');
  g.beginPath();g.moveTo(14,46);g.lineTo(0,61);line(13,'#706d60');
  box(50,37,71,43,'#757267');
  for(const x of [-66.5,-45.5,-22])box(x,18,5.2,80,'#676658');
  for(const x of [-71,-29,52])box(x,-30,31,8,'#767366');
  for(const x of [34,68])pad(x,37,14.2,false);
  for(let x=-86;x<87;x+=7)box(x,-23,3.76,.36,'#c3a05a');
  for(let z=-15;z<36;z+=7)box(14,z,.36,3.76,'#c3a05a');
  for(const s of sides)box(s*5.6,66,.31,10,'#d6b063');
 }else{
  box(0,-1,12,23,'#93896a');
  box(0,17,9,22,'#756f60');
  box(0,-6.5,56,3.3,'#958969');
  for(const s of sides){
   box(s*11,0,3.45,34,'#958969');
   box(s*4,20,.21,16,gold);
   for(let i=0;i<4;i++)box(s*1.7,14+i*1.85,1.6,.33,chalk);
  }
  pad(0,4,7.6,true);
  box(21,13,15.4,9.5,'#8d856a');
  for(let i=0;i<=6;i++)box(13.56+i*2.5,13,.14,8,'#d4bf86');
 }
 // Faded concrete joints and irregular patches of scorch and erosion.
 const scuffs=lost?350:65;
 for(let i=0;i<scuffs;i++){
  const x=(rand()-.5)*(w-9),z=(rand()-.5)*(d-9);
  box(x,z,1+rand()*5,.3+rand()*3,i%2?'#302d2014':'#f7e6be12');
  if(i%3)continue;
  g.beginPath();g.moveTo(x,z);
  for(let j=1;j<5;j++)g.lineTo(x+j*.53,z+(rand()-.5)*2.15);
  line(lost?.2:.105,'#35281d57');
 }
 if(lost){
  // Moss creeps through the shattered perimeter and into the paving.
  for(let i=0;i<125;i++){
   const side=i%2?1:-1, parallel=i%4<2;
   const x=parallel?(rand()-.5)*(w-10):side*(wide-4-rand()*12);
   const z=parallel?side*(deep-4-rand()*13):(rand()-.5)*(d-10);
   if(Math.abs(x)<10&&z>48)continue;
   for(let j=0;j<4;j++)
    circle(x+3*rand()-1.5,z+3*rand()-1.5,.28+rand()*1.65,j%2?'#72823552':'#7c872f70');
  }
  for(const [x,z,r] of [[-55,2,19],[16,-32,16],[70,52,22],[-37,58,17],[12,60,15],[-85,-41,16],[82,-19,16],[28,14,13]]){
   scorch(x,z,r);
   for(let i=0;i<6;i++)scorch(x+(rand()-.5)*r,z+(rand()-.5)*r,2+rand()*r*.36);
   for(let i=0;i<14;i++){
    const t=rand()*PI*2;
    g.beginPath();g.moveTo(x,z);
    for(let j=1;j<=5;j++){
     const u=t+rand()*.21;
     g.lineTo(x+cos(u)*r*j*.18,z+sin(u)*r*j*.18);
    }
    line(.13+rand()*.28,'#221d1a69');
   }
  }
 }
 const ppm=Math.hypot(g.getTransform().a,g.getTransform().b);
 if(ppm>1.5)for(let i=0;i<(lost?1700:680);i++){
  const x=(rand()-.5)*(w-6),z=(rand()-.5)*(d-6);
  box(x,z,.17+rand()*.7,.08+rand()*.27,i%2?'#2824212b':'#ebd5a73c');
 }
 g.restore();
}
