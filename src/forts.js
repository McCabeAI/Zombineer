// One family of prefabricated military buildings, seen before and after a breach.
// In both plans local +Z leads through the gate to the highway.
import {rng} from './valley.js';
const {PI,cos,sin}=Math, sides=[-1,1];
const olive='#637443', moss='#849352', buff='#c9ad76', sand='#f4e5b9', gold='#ecac30',
 iron='#38494b', steel='#697673', windowBlue='#274658', medical='#288570', dark='#352e2b',
 soot='#50443a', rust='#925238', ash='#867459', chalk='#e4d7aa';

// The emergency camps grew in stages. The main enclosure follows the old yards.
// Its first and last vertices meet the two sides of the tapered arrival corridor.
const outpost={
 w:122,d:182,
 yards:[[-15,4],[-32,4],[-52,-14],[-53,-55],[-37,-82],[15,-82],[38,-73],
  [53,-56],[53,-29],[41,-18],[41,-7],[22,4],[-3,4]],
 route:[[-9,4,6],[-9,29,8],[7,54,10],[18,87,22]],
 watch:[2,4,7,10],
 roads:[
  [[-9,4],[-9,-47]], [[-40,-24],[-19,-24],[-9,-27],[17,-27],[40,-28],[43,-40]],
  [[-40,-54],[-19,-54],[-9,-47],[16,-50],[36,-53],[43,-40]],
  [[-19,-54],[-19,-24]], [[15,-50],[17,-27],[17,-3],[-9,-3]],[[-40,-24],[-45,-33],[-45,-49],[-40,-54]]
 ],
 pads:[[-9,-34,8,true],[30,-40,8]]
};
const installation={
 w:320,d:400,
 yards:[[-41,51],[-58,51],[-79,30],[-116,30],[-140,0],[-140,-68],[-153,-83],[-153,-141],
  [-123,-193],[-59,-193],[-40,-180],[52,-180],[82,-162],[122,-162],[152,-126],[152,-56],
  [133,-30],[133,2],[98,35],[53,35],[30,51],[-23,51]],
 route:[[-32,51,9],[-32,85,12],[-7,117,16],[19,155,19],[32,194,35]],
 watch:[1,3,5,7,9,11,13,15,17,19],
 roads:[
  [[-32,51],[-32,0],[-45,-40],[-45,-117]],
  [[-122,-117],[58,-117],[100,-102],[119,-91],[119,-48],[99,-22],[60,-22],[28,-8],[-32,-8],[-78,-14],[-120,-14],[-129,-57],[-127,-97],[-122,-117]],
  [[-78,-117],[-78,-65]], [[22,-117],[22,-75],[31,-55],[31,-8]],
  [[-45,-52],[-12,-58],[31,-55],[119,-55]],
  [[-129,-65],[-45,-65]], [[-79,-14],[-71,24],[-2,25],[28,8],[88,8]]
 ],
 pads:[[-12,-58,12,true],[57,7,15],[93,7,15]]
};
function banks(route,s){
 return route.map(([x,z,r])=>[x+r*s,z]);
}
function inBoundary(boundary,x,z,r){
 let inside=false;
 for(let i=0,j=boundary.length-1;i<boundary.length;j=i++){
  const [a,b]=boundary[j],[c,d]=boundary[i],dx=c-a,dz=d-b;
  if((b>z)!==(d>z)&&x<a+dx*(z-b)/dz)inside=!inside;
  const t=Math.min(1,Math.max(0,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz)));
  if((x-a-dx*t)**2+(z-b-dz*t)**2<=r*r)return true;
 }
 return inside;
}
function buildFort(config,lost){
 const {yards,watch,route}=config,items=[],rngWall=rng(lost?3101:107);
 const add=(type,x,z,variant=0,yaw=0,scale=1)=>items.push({type,x,z,variant,yaw,scale});
 // Wall panels and the ground beneath them share the same survey points.
 function wall([x,z],[X,Z],inset=0,end=0,approach=false){
  const dx=X-x,dz=Z-z,l=Math.hypot(dx,dz),n=Math.ceil((l-inset-end)/16);
  const span=(l-inset-end)/n;
  for(let i=0;i<n;i++){
   const t=(inset+span*(i+.5))/l;
   const state=lost?1+Math.floor(rngWall()*(approach?2.4:3)):0;
   add('fortWall',x+t*dx,z+t*dz,span+state*100,-Math.atan2(dz,dx));
  }
 }
 const boundary=[...yards,...banks(route,1).slice(1),...banks(route,-1).slice(1).reverse()];
 for(let i=1;i<yards.length;i++)
  wall(yards[i-1],yards[i],watch.includes(i-1)?2:0,watch.includes(i)?2:0);
 for(const [j,i] of watch.entries())add('fortWatch',...yards[i],lost?[2,1,1,2,3][j%5]:0);
 const [gx,gz]=route[0];
 add('fortGate',gx,gz,lost?1:0);
 for(const s of sides){
  const points=banks(route,s);
  for(let i=1;i<points.length;i++){
   const support=lost?3:2;
   wall(points[i-1],points[i],i===1?2:support,support,true);
   const state=lost?(s<0?[0,3,1,3,3]:[0,3,3,2,3])[i]:0;
   add('fortWatch',...points[i],state,0,lost?1.55:1);
  }
 }
 if(lost){
  // Hangars and workshops around the original apron at the rear.
  for(const [i,[x,z,a]] of [[-116,-146,0],[-76,-146,0],[-29,-147,0],[10,-147,0],
      [53,-141,-.29],[93,-130,-.29],[131,-99,-Math.PI/2],[-98,-92,Math.PI/2]].entries())
   add('fortHangar',x,z,i%3+1,a);
  for(const x of [-113,-93,-73])add('fortHall',x,-176,x===-93?3:4);
  // The old garrison, then overflow barracks wedged into the west end.
  add('fortBlock',-24,-99,1,.08);
  add('fortBlock',-23,-81,0,.08);
  add('fortBlock',6,-91,1,PI/2);
  add('fortHQ',-9,-169,1);
  for(const z of [-101,-85])add('fortHall',-61,z,z===-85?3:4);
  for(let i=0;i<4;i++)for(let j=0;j<3;j++)
   add('fortHall',-115+i*18,-54+j*13,2+(i+j*3)%4,0,.91);
  for(const x of [-109,-83,-58])add('fortHQ',x,6,2);
  add('fortHQ',-12,-32,1,0,1.48);
  add('fortBlock',11,-32,0,PI/2);
  add('fortHQ',-11,8,1);
  add('fortHQ',10,8,2);
  // A civic relief district built on the vacant east lawn.
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
   const x=37+19*i;
   add('fortWard',x,-102+3.8*i+13*j,(i+j)%3+1,-.2);
  }
  add('fortBlock',56,-40,1,.105);
  add('fortBlock',92,-43,0,.105);
  for(let i=0;i<4;i++)add('fortWard',-14+i*14,38,i%3+1);
 }else{
  add('fortHQ',-9,-65,0,0,1.17);
  for(const z of [-45,-32])add('fortHall',-34,z);
  add('fortHall',-32,-64,0,.13);
  add('fortHall',8,-38,0,-PI/2);
  add('fortHall',34,-60,0,-.19);
  add('fortHall',12,-65,1);
  add('fortHall',-29,-12,1);
  for(const x of [6,28])for(const z of [-20,-10])
   add('fortWard',x,z,0,x===28?.14:0,.91);
 }
 // Keep the forest in the shoulders of the funnel, even on reloaded chunks.
 const clear=(x,z,r=0)=>inBoundary(boundary,x,z,r+3);
 return {...config,items,boundary,clear};
}
const bases={base:buildFort(installation,true),outpost:buildFort(outpost,false)};
export function fortPlan(kind){return bases[kind]}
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
  const h=v===1?4+(x+z)*.96:v===2?2.24+z*1.06:6.2;
  k.box(x*1.6,h/2,z*1.6,.57,h,.57,broken?soot:olive);
  k.box(x*1.6,.82,z*1.6,.85,1.55,.85,broken?rust:buff);
  if(!broken||v===3){
   k.beam([x*1.6,1.36,z*1.57],[-x*1.6,5.8,z*1.57],.24,.29,iron);
   k.beam([x*1.57,1.36,z*1.6],[x*1.57,5.8,-z*1.6],.24,.29,iron);
  }
 }
 if(v===2)return;
 k.group(0,v===1?4.07:6,0,v===1?.48:0,0,v===1?-.49:0,()=>{
  k.box(0,0,0,5.3,.58,5.3,iron,lod?0:.15);
  k.box(0,.77,0,4.3,1.2,4.3,broken?rust:buff);
  k.box(0,1.82,0,4.15,1.25,4.15,broken?dark:windowBlue);
  for(const x of sides)for(const z of sides){
   k.box(x*2.03,1.85,z*2.03,.24,1.52,.24,broken?ash:sand);
   if(!lod)k.box(x*.72,1.85,z*2.08,.12,1.5,.12,iron);
  }
  k.box(0,2.54,0,5.13,.28,5.13,v===1?dark:gold);
  k.box(0,2.99,0,5.2,.77,5.2,v===3?rust:broken?soot:olive,lod===2?0:.34);
  for(let i=-2;i<=2;i++)k.box(i,3.39,0,.12,.09,4.52,v===3?ash:broken?rust:moss);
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
// Canvas intake wards, with the cots and supplies long gone. An open end
// reveals the frame, even at the smallest scale.
function fortWard(k,lod,v){
 const ruined=v>0;
 const color=ruined?'#ae946e':'#f6e5b9';
 k.box(0,.14,0,11,.28,7.6,ruined?soot:ash);
 for(let i=-2;i<=2;i++){
  const x=i*2;
  for(const s of sides){
   const intact=!ruined||v!==3&&Math.abs(i+(v===1?1:-1))>1;
   const h=intact?2.5:.7;
   k.box(x,h/2,s*3.28,1.99,h,.15,intact?color:soot);
   if(intact)k.box(x,3.24,s*1.72,2.02,.21,3.84,color,0,s*.43);
   if(i===0&&!ruined&&s>0){
    k.box(0,3.44,1.72,3.3,.09,.93,medical,0,.43);
    k.box(0,3.46,1.72,.97,.1,2.91,medical,0,.43);
   }
   if(i===2||lod<2||ruined){
    const post=x+.95;
    k.box(post,h/2,s*3.36,.12,h,.12,iron);
    if(intact||i===1)k.beam([post,4.19,0],[post,h+.14,s*3.49],.13,.13,ruined?rust:buff);
   }
  }
 }
 for(const s of sides)if(!ruined||s===(v===1?1:-1)&&v!==3){
  k.tri([s*5,2.43,-3.37*s],[s*5,4.1,0],[s*5,2.43,3.37*s],color);
  for(const z of sides)k.box(s*5,1.27,z*2.21,.14,2.5,2.31,color);
 }
}

// A pair of old barrack wings with exposed floors and a torn fire door.
function fortBlock(k,lod,v){
 k.box(0,.16,0,21,.32,10.2,soot);
 for(let j=0;j<6;j++){
  const x=(j-2.5)*3.4,levels=(v?[3,2,1,0,0,2]:[0,1,0,1,3,3])[j];
  for(let f=0;f<3;f++){
   if(f>levels)continue;
   const y=.28+f*3.24,up=f<levels;
   if(up)k.box(x,y+3.15,0,3.4,.35,10,iron);
   for(const s of sides){
    const h=up?3.25:s<0?.72+j%3:.52;
    if(!up)k.box(x,y+h/2,4.64*s,3.38,h,.47,s>0?soot:ash);
    else{
     k.box(x,y+.67,s*4.64,3.4,1.36,.43,ash);
     k.box(x-1.3,y+2.1,s*4.64,.8,1.84,.43,soot);
    }
   }
   if(up||!lod)k.box(x-1.54,y+1.44,0,.38,2.89,8.81,soot);
   if(!up&&j%2)k.box(x,y+1.3,0,3.61,.23,9.9,j===1?rust:ash,0,0,0,.67);
  }
 }
}

const aprons={fortHall:[16.5,10.4],fortHQ:[19,13],fortBlock:[22,12],fortHangar:[33,28],fortWard:[11.8,8.2],fortWatch:[5.4,5.4]};
export const fortModels={fortBlock,fortWard,fortWatch,fortHall,fortGate,fortHQ,fortWall,fortHangar};

export function paintFort(g,kind){
 const lost=kind==='base', {w,d,items,boundary,roads,route,pads}=fortPlan(kind),rand=rng(lost?369:238);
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
 function path(points,loop=false){
  g.beginPath();
  for(const [x,z] of points)g.lineTo(x,z);
  if(loop)g.closePath();
 }
 function fill(points,color){
  path(points,true);g.fillStyle=color;g.fill();
 }
 const paving=lost?'#7c755f':'#ac9b6f',road=lost?'#6e6b60':'#807b67';
 fill(boundary,lost?'#94855f':'#bba36c');
 path(boundary,true);line(3.1,lost?'#9d906a':'#c2a978');
 for(const p of roads) {
  path(p);line(lost?10:5,ash);
 }
 for(const [j,p] of roads.entries()){
  const size=j?lost?8:4:lost?13:7;
  path(p);line(size,road);
  if(lost&&j<3){
   g.setLineDash([4,3]);line(.43,'#bca46c');g.setLineDash([]);
  }
 }
 // The first apron fed the hangars. Road extensions lead out to two air pads.
 if(lost){
  fill([[-134,-116],[-126,-135],[35,-135],[99,-115],[117,-103],[117,-81],[97,-97],
   [50,-113],[-123,-113]],road);
  fill([[34,-26],[96,-26],[119,-3],[103,24],[45,24],[29,11]],road);
 }
 for(const it of items){
  const {type,x,z,scale,yaw}=it;
  const rect=aprons[type];
  g.save();g.translate(x,z);g.rotate(-yaw);g.scale(scale,scale);
  if(rect){
   box(0,.8,...rect,paving);
   if(lost&&type!=='fortWatch'){
    g.globalAlpha=.56;
    scorch(0,1,rect[0]*.81);
   }
  }
  if(type==='fortWall')box(0,0,it.variant%100,2.3,'#30272750');
  g.restore();
 }
 for(const p of pads)pad(...p);

 // Guide lanes splay at the highway and merge behind each gate.
 const neck=route.at(-1),end=[neck[0],d/2+4,neck[2]];
 function channel(t){
  return [...banks(route,t),[end[0]+t*end[2],end[1]]];
 }
 fill([...channel(-.93),...channel(.93).reverse()],road);
 for(const s of sides){
  path(channel(s*.77));line(lost?.64:.36,lost?'#ccab58':gold);
  path(channel(s*.68));line(.23,'#e7d59b');
 }
 path(channel(0));g.setLineDash([3,3]);line(lost?.5:.29,chalk);g.setLineDash([]);
 for(let i=1;i<route.length;i++){
  const [x,z,r]=route[i-1],[X,Z,R]=route[i];
  g.save();g.translate((x+X)*.5,(z+Z)*.5);g.rotate(-Math.atan2(X-x,Z-z));
  for(const side of sides){
   const dx=side*(r+R)*.165,q=lost?1.55:.99;
   box(dx,.92*q,.78*q,3.72*q,chalk);
   fill([[dx,-3*q],[dx+1.7*q,-.5*q],[dx-1.7*q,-.5*q]],chalk);
  }
  g.restore();
 }
 // Worn bands run across the two lanes where arrivals would slow.
 for(let j=1;j<route.length;j++){
  const [x,z,r]=route[j];
  g.save();g.translate(x,z);
  for(const s of sides)for(let i=0;i<3;i++){
   box(s*r*.34,-1.1*i,r*.56,.39,lost?'#cfbc88':'#ecbe63');
  }
  g.restore();
 }
 const [gx,gz,gr]=route[0];
 for(let i=-2;i<=2;i++)box(gx+i*gr*.27,gz+5,gr*.16,2.12,sand);
 path(boundary,true);g.clip();
 // Faded concrete joints and irregular patches of scorch and erosion.
 const scuffs=lost?820:114;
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
  for(let i=0;i<340;i++){
   const j=i%boundary.length,[a,b]=boundary[j],[c,e]=boundary[(j+1)%boundary.length],t=rand();
   const x=a+(c-a)*t+rand()*17-8.5,z=b+(e-b)*t+rand()*17-8.5;
   if(Math.abs(x)<10&&z>48)continue;
   for(let j=0;j<4;j++)
    circle(x+3*rand()-1.5,z+3*rand()-1.5,.28+rand()*1.65,j%2?'#72823552':'#7c872f70');
  }
  for(const [x,z,r] of [[-69,-42,27],[17,-131,23],[77,-12,22],[-26,55,18],[12,150,20],[-118,-118,27],[108,-71,25],[29,29,18],[23,-62,29],[-137,0,21],[-10,8,17]]){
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
