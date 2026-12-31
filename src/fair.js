// North of the gate the paving splits
// into two promenades, with service access behind the arena and coaster.
import {rng} from './valley.js';
import {byLink} from './region.js';
import {aged,breach,openDoor} from './decay.js';
import {tree,bush} from './grove.js';

const {PI,sin,cos}=Math,TAU=2*PI,both=[-1,1];
const brass='#f9ad30',cream='#fff0b5',copper='#ba582b',red='#cc3c2e',mint='#4bb9ac',
 teal='#117880',iron='#304256',navy='#223340',blue='#4577ae',berry='#ad3853',sand='#d9b070';
const W=510,D=376,road=D/2+4;
const drives=[
 [[-180,road],[-175,159],[-151,133],[-102,117],[-48,127],[0,126],[59,132],[117,116],[169,126],[193,145],[207,road]],
 [[-175,159],[-116,164],[-53,168],[49,169],[119,163],[193,145]],
 [[-151,133],[-195,101],[-227,52],[-238,-43],[-232,-98],[-194,-144],[-104,-154],[34,-152],[209,-165],[236,-124],[236,-31],[217,55],[169,126]]
];
const paths=[
 [[0,126],[0,101],[-5,64],[0,24],[0,-34],[-43,-42],[-92,-49],[-145,-62],[-216,-46],[-217,7],[-196,48],[-129,66],[-66,82],[-5,64]],
 [[-5,64],[57,77],[135,62],[183,36],[216,10],[211,-20],[191,-40],[141,-38],[92,-35],[50,-37],[0,-34]],
 [[-66,82],[-91,52],[-86,7],[-92,-49]],
 [[57,77],[74,41],[68,-3],[67,-37]],
 [[-86,7],[-57,23],[-5,34],[42,24],[68,-3],[95,-23],[141,-38]],
 [[-145,-62],[-142,-83]], [[-129,66],[-137,20]],
 [[135,62],[132,38]],[[183,36],[190,16]],
 [[-216,-46],[-209,-70]],[[92,-35],[86,-50]],[[68,-3],[78,-3]]
];
const links=[...drives,...paths].flatMap((path,i)=>path.slice(1).map(([x,z],j)=>[...path[j],x,z,i<3?4:6]));
const plazas=[[-5,64,31],[0,103,23],[0,-34,20],[-92,-49,17],[92,-35,18],[135,62,14],[-129,66,15]];
export const parking=[[-124,144,.2,5],[-74,145,-.15,5],[-22,147,.03,6],[28,148,-.04,5],[80,146,.15,5],[130,141,-.09,5]];
export const fairShadows={
 orbitWheel:[22,6],fairGrove:[4.2,2.9],icePalace:[51,31],clockKeep:[37,21],pavilion:[30,30],
 skyTower:[13,13],fairGate:[37,10],arcadeRow:[15,8.6],gearPool:[11,11],whirler:[21,21]
};
const items=[];
function add(type,x,z,yaw=0,variant=0,scale=1,cull=38){
 // The coaster spans open water. Only the trestles contact the ground.
 const [a,b]=type==='switchback'?[32,16]:fairShadows[type];
 items.push({type,x,z,yaw,scale,variant,w:a*scale,d:b*scale,cull,c:cos(yaw),s:sin(yaw)});
}
// Bake large open structures at smaller scale then instance them full size
// so the canvas fallback doesn't allocate giant, mostly transparent sprites.
add('orbitWheel',-42,-77,-.12,0,2,115);
add('switchback',119,-93,0,0,3,110);
add('icePalace',-151,-6,.16,0,1,65);
add('clockKeep',-6,-1,-.04,0,1,63);
add('pavilion',-147,-104);
add('whirler',128,11);
add('skyTower',192,-5,.04,0,1,58);
add('skyTower',-210,-80,-.05,1,.77,48);
add('gearPool',-5,64);
add('fairGate',0,103);
for(const p of [
 [-170,71,-.39,2],[-137,88,-.28,0],[-99,92,-.1,3],[-63,102,-.08,1],
 [64,104,.18,0],[99,94,.3,2],[135,87,.19,1],[171,70,.57,3],
 [-61,-13,-.98,0],[-48,50,-.5,2],[41,49,.57,1],[48,-12,.12,3],
 [-107,-90,-1.5,1],[4,-106,-1.48,3],[90,10,1.34,0],[162,5,1.5,1]
])add('arcadeRow',...p);
function clear(x,z,r=0){
 if(z>107-r&&z<172+r&&Math.abs(x)<162+r)return true;
 if(byLink(x,z,links,r+2)||plazas.some(([a,b,d])=>Math.hypot(x-a,z-b)<d+r+1))return true;
 return items.some(p=>Math.abs((x-p.x)*p.c-(z-p.z)*p.s)<p.w+r+2&&
  Math.abs((x-p.x)*p.s+(z-p.z)*p.c)<p.d+r+2);
}
// Irregular groups near the midway, gate and outer bends, leaving the
// driveways and the sight line from the gate to the clock unobstructed.
const planting=rng(15193);
for(const [x,z] of [
 [-224,86],[-207,111],[-185,133],[-202,63],[-183,90],[-164,99],
 [-171,38],[-152,41],[-115,44],[-106,28],[-71,37],[-31,-55],
 [94,40],[113,47],[163,30],[165,-22],[139,-20],[202,44],[195,60],
 [174,91],[157,103],[205,103],[228,76],[236,56],[-192,-104],
 [-77,-118],[-48,-120],[9,-135],[-178,-164],[-146,-168],
 [44,-174],[75,-171],[188,-180],[229,-161]
]){
 const yaw=(planting()-.5)*1.1,scale=1.46+planting()*.4;
 add('fairGrove',x,z,yaw,planting()<.74?1:0,scale,14);
}
export function fairPlan(){return {w:W,d:D,items,clear,links}}

export function paintFair(g){
 const random=rng(13016);
 function line(path,width,ink){
  g.beginPath();for(const v of path)g.lineTo(...v);
  g.strokeStyle=ink;g.lineWidth=width;g.stroke();
 }
 function disk(x,z,r,col){
  g.beginPath();g.arc(x,z,r,0,TAU);g.fillStyle=col;g.fill();
 }
 function slab(x,z,w,d,r,col){
  g.beginPath();g.roundRect(x-w/2,z-d/2,w,d,r);g.fillStyle=col;g.fill();
 }
 g.save();g.lineCap='round';g.lineJoin='round';
 for(const [i,drive] of drives.entries()){
  line(drive,10,'#a89a7f');line(drive,7.9,i===2?'#877e6e':'#706d67');
  g.setLineDash([3,4]);line(drive,.18,'#ead995');g.setLineDash([]);
 }
 for(const [x,z,turn,n] of parking){
  g.save();g.translate(x,z);g.rotate(-turn);
  line([[0,-20],[0,20]],8,'#706d67');
  slab(0,0,10+6*n,37,6,'#ab9c81');slab(0,0,9+6*n,36,6,'#706d67');
  for(const q of both){
   slab(0,q*8.6,6*n+1,11,2,'#817c76');
   for(let j=-n;j<=n;j++)line([[j*3,3*q],[j*3+1,q*7.4]],.15,'#e8d59b');
   for(let j=-n;j<=n;j++)line([[j*3,14*q],[j*3+1,q*9.4]],.15,'#e8d59b');
  }
  g.restore();
 }
 for(const p of items){
  g.save();g.translate(p.x,p.z);g.rotate(-p.yaw);
  if(p.type==='fairGrove'){
   disk(0,0,p.w,'#68823566');
   g.restore();continue;
  }
  const d=p.d+4,w=p.w+4;
  slab(0,0,2*w,2*d,Math.min(w,d)*.66,'#ae8660');
  slab(0,0,2*w-2,2*d-2,Math.min(w,d)*.59,p.type==='switchback'?'#9d9256':'#cdac7f');
  if(p.type==='switchback'){
   for(const [a,b,r] of [[-36,0,19],[-8,2,14],[17,-4,16],[41,-6,13]]){
    disk(a,b,r+5,'#c5ae76');
    disk(a,b,r+2,'#edcf8b');
   }
   for(const [a,b,r] of [[-36,0,19],[-8,2,14],[17,-4,16],[41,-6,13]]){
    disk(a,b,r,'#55ada2');
    disk(a,b,r-2,'#44888e');
    for(let j=0;j<8;j++){
     const x=a+(random()-.5)*r,z=b+(random()-.5)*r;
     line([[x-1,z],[x+2,z]],.4,'#94d2bd');
    }
   }
   for(let i=0;i<bends.length;i+=.5){
    const [x,y,z]=track(i);
    line([[3*x,3*z],[3*x+y*.96,3*z-y*.56]],1.9,'#45301443');
   }
   slab(-36,36,40,16,3,'#63452d70');
  }
  g.restore();
 }
 for(const [i,path] of paths.entries()){
  const size=i<2?13:9;
  line(path,size+2,'#a17b54');line(path,size,'#eed59a');line(path,size-2.7,'#cb8254');
  g.setLineDash([.23,3.5]);line(path,size-3.4,'#f8ce8677');g.setLineDash([]);
 }
 for(const p of items){
  if(p.type!=='arcadeRow')continue;
  let best=Infinity,near;
  for(const [x,z,a,b,r] of links){
   if(r<6)continue;
   const dx=a-x,dz=b-z,t=Math.max(0,Math.min(1,((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz)));
   const end=[x+t*dx,z+t*dz],len=Math.hypot(end[0]-p.x,end[1]-p.z);
   if(len<best){best=len;near=end}
  }
  line([[p.x,p.z],near],6,'#edc98d');
 }
 for(const [x,z,r] of plazas){
  disk(x,z,r+1,'#957453');disk(x,z,r,cream);disk(x,z,r-1.4,'#cc8156');
  for(let j=0;j<16;j++){
   const a=j*PI/8;
   g.beginPath();g.moveTo(x,z);g.arc(x,z,r-3,a,a+.19);g.closePath();g.fillStyle='#e7b26f';g.fill();
  }
  disk(x,z,r*.56,'#e4c382');disk(x,z,r*.48,'#b25437');
 }
 for(const [a,b,c,d,w] of links)for(let i=0;i<8;i++){
  const t=random(),x=a+(c-a)*t+(random()-.5)*w,z=b+(d-b)*t+(random()-.5)*w;
  disk(x,z,.35+random()*1.65,'#3f241314');
  if(i%4===0)line([[x,z],[x-.7,z+.3],[x-1,z],[x-1.7,z+.82]],.18,'#54433888');
 }
 g.restore();
}

function cog(k,x,y,z,r,paint,l){
 const n=l===2?10:16;
 k.cyl(x,y,z,r*.89,r*.3,paint,n,PI/2);
 for(let i=0;i<10;i++){
  const a=i*TAU/10;
  k.box(x+r*.91*sin(a),y+r*.91*cos(a),z,.28*r,.29*r,.26*r,paint,0,0,0,-a);
 }
 k.cyl(x,y,z+.17*r,.49*r,.15*r,navy,n,PI/2);
 k.cyl(x,y,z+.27*r,.33*r,.12*r,brass,6,PI/2);
}
function pennant(k,x,y,z,r){
 k.cyl(x,y+r*.65,z,.066*r,r*1.6,iron,6);
 k.tri([x,y+r*.69,z],[x+1.33*r,y+1.1*r,z],[x,y+1.42*r,z],red);
}
function orbitWheel(k,l){
 const h=24,r=20,n=l?32:56;
 k.box(0,.6,0,27,1.2,11,iron);
 for(const q of both){
  for(const side of both){
   const x=side*11,z=q*4.5;
   k.beam([x,.7,z],[0,h,q*2.1],1.3,1.45,teal);
   k.box(x,1,z,2.8,2,2.5,brass);
  }
  k.ring(0,h,1.4*q,r,.46,cream,n,5);
  k.ring(0,h,1.4*q,r-2,.36,red,n,5);
 }
 for(let i=0;i<20;i++){
  const a=i*TAU/20,X=sin(a),Y=cos(a);
  k.beam([0,h,0],[X*r,h+Y*r,1.4],.29,.31,brass);
  if(l!==2)k.beam([0,h,0],[X*r,h+Y*r,-1.4],.25,.25,red);
  k.beam([X*r,h+Y*r,1.4],[X*r,h+Y*r,-1.4],.45,.45,iron);
  const c=[red,brass,mint,berry,blue][i%5];
  if(i===12||i===3)continue;
  k.group(X*r,h+Y*r,0,0,0,0,()=>{
   k.box(0,-1.4,0,2.28,1.6,2.8,navy,l?0:.29);
   k.box(0,-.43,0,2.76,.44,3,c,l?0:.2);
   k.box(0,-2.01,0,2.63,.87,2.94,c,l?0:.32);
   if(l!==2)for(const q of both)k.box(.93*q,-1.13,1.4,.16,1.1,.13,cream);
  });
 }
 k.cyl(0,h,0,3,6,red,16,PI/2);
 cog(k,0,h,3,4.4,brass,l);
}

// A closed, undulating layout. Derive both rails, their sleepers and the
// supports from one spline so the track stays seated through every bend.
const bends=[[-18,2,12],[-26,5,9],[-28,7,-2],[-24,9,-11],[-14,16,-12],
 [-4,3,-9],[8,12,-12],[19,4,-11],[26,8,-8],[29,6,0],[26,3,10],
 [18,6,12],[9,10,7],[0,3,8],[-5,2,12],[-12,2,12]];
function track(t){
 const n=bends.length,i=Math.floor(t),u=t-i;
 const [a,b,c,d]=[-1,0,1,2].map(j=>bends[(n+i+j)%n]);
 return b.map((v,j)=>v+(c[j]-v)*u*u*(3-2*u)+.5*u*(1-u)*((1-u)*(c[j]-a[j])-u*(d[j]-v)));
}
function switchback(k,l){
 const steps=bends.length*(l===2?6:10);
 let last;
 for(let i=0;i<=steps;i++){
  const t=i*bends.length/steps,[x,y,z]=track(t);
  const a=track(t-.01),b=track(t+.01);
  const turn=Math.atan2(b[2]-a[2],b[0]-a[0]);
  const edge=side=>[x-sin(turn)*side,y,z+cos(turn)*side];
  const pair=[edge(-.56),edge(.56)];
  if(last)for(let j=0;j<2;j++)k.beam(last[j],pair[j],.37,.4,t>6&&t<6.7?copper:red);
  if(l!==2||i%2===0)k.beam(edge(-.85),edge(.85),.14,.13,brass);
  if(i% (l===2?3:5)===0&&i<steps){
   const u=edge(-1.25),v=edge(1.25);
   u[1]=v[1]=0;
   k.beam(u,pair[0],.27,.27,iron);k.beam(v,pair[1],.27,.27,teal);
   const [px,,pz]=track(t-.5);
   k.beam([px,.26,pz],[x,y-.31,z],.14,.14,copper);
   if(l!==2){
    k.cyl(u[0],.26,u[2],.47,.52,sand,6);
    k.cyl(v[0],.26,v[2],.47,.52,sand,6);
    k.beam(u,pair[1],.12,.12,copper);
   }
  }
  last=pair;
 }
 k.box(-12,1,12,12,2,5,teal);
 for(let i=-17;i<=-7;i+=2)k.box(i,2.97,14,.24,2.4,.24,cream);
 k.box(-12,4.26,12,13,.43,5.3,brass);
 k.box(-12,4.58,12,13,.3,4.1,copper);
}

function icePalace(raw,l){
 const k=aged(raw,1);
 k.box(4,6,0,74,12,43,teal);
 k.box(4,1,0,75,2,44,iron);
 for(let i=0;i<12;i++){
  const a=i*PI/12,b=(i+1)*PI/12;
  const P=(x,t)=>[x,12+10*sin(t),22*cos(t)];
  const col=i%3===0?'#8ab9ca':'#c8edee';
  for(let j=0;j<8;j++){
   const x=-34+j*9.5;
   if((j===2||j===3)&&i>=2&&i<=4){
    k.quad(P(x,a),P(x+9.5,a),P(x+9.5,b),P(x,b),navy);
    if(i===2)k.beam(P(x,a),P(x+9.5,5*PI/12),.92,.9,copper);
   }else k.quad(P(x,a),P(x+9.5,a),P(x+9.5,b),P(x,b),col);
   if(j%2===0||l!==2)k.beam(P(x,a),P(x,b),.56,.61,blue);
  }
  k.tri([-33,12,0],P(-33,a),P(-33,b),teal);
  k.tri([41,12,0],P(41,b),P(41,a),teal);
 }
 k.box(4,11,22,75,1.5,2,cream);
 k.box(4,6,21.6,73,7,1,navy);
 for(let j=-32;j<=40;j+=4)k.box(j,5.3,22.3,.56,10,1,mint);
 k.box(4,4.2,25,35,1.32,8,red,l===2?0:.5);
 k.cyl(4,13,23,9.8,2.8,blue,24,PI/2);
 k.ring(4,13,24.5,9.2,.47,cream,24,5);
 for(const q of both){
  k.beam([4-5*q,19,25],[4+4*q,8,25],1.06,1,cream);
  k.beam([4+4*q,8,25],[4+7*q,9,25],1.51,1.26,brass);
 }
 k.cyl(4,8,25,1.7,1.35,navy,10);
 if(l!==2)openDoor(k,l,4,1.92,22.33,3,3.8,red);
 // Oversize compressor banks and the return pipes along the arena wall.
 for(const z of [-13,0,13]){
  k.cyl(-42,4,z,5.63,8,iron,12);
  k.ring(-42,8,z,5.4,.6,brass,12,5,PI/2);
  for(let i=0;i<7;i++){
   const a=i*TAU/7;
   k.box(-42+2.47*sin(a),8.27,z+2.47*cos(a),1.28,.39,4,mint,0,0,a+.22);
  }
  k.cyl(-42,8.44,z,1.03,.7,red,8);
  k.rod([-42,5,z],[-32,5,z],1.6,copper,8);
 }
}

function turret(k,l,x,z,y,r,hue){
 k.cyl(x,y/2,z,r,y,cream,10);
 for(const b of [3,y-6,y-.8])k.cyl(x,b,z,r+.46,1.4,red,10);
 k.cyl(x,y+r*.93,z,r*1.17,r*1.86,hue,10,0,0,0,.5);
 k.cyl(x,y+.32,z,r*1.2,.84,brass,10);
 k.ball(x,y+r*1.86,z,1.16,1.16,1.16,brass,6);
 pennant(k,x,y+r*1.86,z,3.23);
 for(let i=0;i<10;i++){
  const a=i*TAU/10;
  k.box(x+(r-.18)*sin(a),y-3.3,z+(r-.18)*cos(a),1.36,2.85,.72,navy,0,0,a);
 }
 if(!l)k.ring(x,y-1.6,z,r+.06,.23,brass,10,5,PI/2);
}
function clockKeep(raw,l){
 const k=aged(raw,1);
 k.box(0,7,-2,57,14,22,copper);
 k.box(0,14,-2,58,1.65,23,brass);
 for(const q of both){
  turret(k,l,27*q,4,20+q*2,6.5,teal);
  turret(k,l,16*q,-8,27,6,berry);
  k.box(q*13,6.8,10,5,10,4,teal);
  k.cyl(q*13,11.9,10,2.6,5,teal,10,PI/2);
  if(l!==2)for(let i=0;i<3;i++)k.box(q*(10.9+2*i),6.5,12.05,.34,9,.53,brass);
 }
 turret(k,l,0,-2,34,10,teal);
 k.box(0,6.3,10,17,12.6,6,cream);
 k.box(0,3.6,13.1,12,7.2,.8,navy);
 k.cyl(0,7.2,13.17,6,.8,navy,16,PI/2);
 cog(k,0,23,10,11,brass,l);
 k.cyl(0,23,12.4,8,1,iron,24,PI/2);
 k.cyl(0,23,13,7.2,.77,cream,24,PI/2);
 for(let i=0;i<12;i++){
  const a=i*PI/6;
  k.box(6.1*sin(a),23+6.1*cos(a),13.63,.57,1.35,.27,iron,0,0,0,-a);
 }
 k.beam([0,23,14],[-4,25,14],.92,.72,red);
 k.beam([0,23,14],[1.15,28,14],.88,.7,iron);
 k.cyl(0,23,14.5,1,.9,brass,6,PI/2);
 for(const x of [-20,20])cog(k,x,14,11.5,4.7,brass,l);
}
function pavilion(raw,l){
 const k=aged(raw,1);
 k.cyl(0,1,0,28,2,iron,20);
 for(let i=0;i<20;i++){
  const a=i*PI/10,b=(i+1)*PI/10;
  const p=(t,r,y)=>[r*sin(t),y,r*cos(t)];
  const c=i%2===0?cream:red;
  k.beam(p(a,24,1),p(a,24,13),.9,.9,brass);
  k.quad(p(a,28,12),p(b,28,12),p(b,28,15),p(a,28,15),c);
  if(i===3||i===4)continue;
  k.quad(p(a,28,15),p(b,28,15),p(b,9,22),p(a,9,22),c);
  k.tri(p(a,9,22),p(b,9,22),[0,34,0],c);
  if(!l)k.beam(p(a,28,15),p(a,9,22),.34,.34,sand);
 }
 k.cyl(0,16,0,1.55,32,copper,8);
 k.cyl(0,5,0,18,6,teal,16);
 pennant(k,0,33,0,5);
}
function skyTower(k,l,v){
 k.cyl(0,1,0,12,2,iron,12);
 k.cyl(0,31,0,3.3,62,brass,8);
 for(let i=0;i<8;i++){
  const a=i*PI/4;
  k.box(3.21*sin(a),32,3.21*cos(a),1.4,62,1,red,0,0,a);
  if(l!==2)k.beam([10*sin(a),1,10*cos(a)],[3*sin(a),16,3*cos(a)],1.27,1.27,teal);
 }
 for(let i=0;i<4;i++)k.cyl(0,15+12*i,0,4.1,1.22,cream,8);
 const h=v?34:7;
 k.cyl(0,h,0,9,4,teal,16);
 k.cyl(0,h+2,0,10,1.38,brass,16);
 k.cyl(0,h-.3,0,9.2,1.62,navy,16);
 k.cyl(0,62,0,8.8,5,teal,12,0,0,0,4);
 k.ball(0,65,0,4.3,4.3,4.3,red,10);
 k.ring(0,65,0,7.3,.91,brass,20,5,1.1,.61);
}
function whirler(raw,l){
 const k=aged(raw,2);
 k.cyl(0,1,0,21,2,navy,24);
 k.cyl(0,2,0,19,.7,teal,24);
 k.cyl(0,7,0,4.2,12,red,12,0,0,0,3.1);
 k.ball(0,14,0,5,5,5,brass,10);
 for(let i=0;i<8;i++){
  const a=i*PI/4;
  k.group(0,0,0,0,a,0,()=>{
   k.beam([0,4,3],[0,4,15],2,1.52,cream);
   k.cyl(0,5.9,15,3,4.8,[berry,brass,blue,mint][i%4],12,0,0,0,4.13);
   k.cyl(0,8.4,15,4.2,.65,cream,12);
   k.cyl(0,8.78,15,3.72,.13,navy,12);
   if(l!==2)k.ring(4.3,6.6,15,1.47,.45,cream,12,5);
  });
 }
}
function fairGate(k,l){
 for(const q of both){
  k.box(q*22,3.5,0,21,7,10,copper);
  k.box(q*22,4.73,5,19,2.54,.36,navy);
  k.box(q*22,7.56,0,23,1.3,12,teal);
  for(let j=0;j<9;j++)k.box(q*(12+j*2.4),6.26,6,2.41,.48,3.6,j%2?cream:red,0,.3);
  for(let i=0;i<4;i++)k.box(q*(15+i*4.7),3.4,5.18,.49,6.8,.64,brass);
  turret(k,l,q*12,0,12.5,4.34,teal);
 }
 k.box(0,11,0,23,5.25,3.52,red);
 k.box(0,13.82,0,25,1,4,brass);
 cog(k,0,14,2,6,brass,l);
 for(const q of both)for(let i=0;i<3;i++){
  k.cyl(q*(5+i*1.42),11,2,.47,.54,cream,8,PI/2);
 }
}
function arcadeRow(raw,l,v){
 const k=aged(raw,v===3?2:1),hue=[red,mint,berry,blue][v];
 k.box(0,3,0,26,6,11,sand);
 k.box(0,3,5.6,25,3.9,.26,navy);
 for(let i=0;i<6;i++)k.box(-12.5+i*5,3,5.81,.63,6,.33,copper);
 for(let i=0;i<13;i++){
  k.box(i*2-12,5.13,6.5,2,.55,2.65,i%2?cream:hue,0,.38);
 }
 k.box(0,6.26,0,27,.87,12.2,cream);
 k.box(0,7,0,26.5,1.22,11.7,hue);
 for(let i=0;i<3;i++){
  if(v===3&&i===2)continue;
  k.cyl(i*9-9,7.66,.26,4.5,10.8,hue,6,PI/2,0,0,4.35);
  k.box(i*9-9,8,5.86,6,.64,.77,brass);
 }
 if(v===3){
  k.box(9,7.67,0,8,.4,10,navy);
  for(const q of both)k.beam([5+q,8,-4],[11,9,4],.55,.47,copper);
 }else if(v===1)breach(k,l,-9,9.84,4.94,5.2,3.9,.52,true);
 if(l!==2)openDoor(k,l,0,1.84,5.86,2.89,3.66,teal);
}
function gearPool(k,l){
 k.cyl(0,.73,0,11,1.46,cream,20);
 k.cyl(0,1.5,0,10,.16,teal,20);
 k.cyl(0,2.2,0,3.4,2,iron,12);
 cog(k,0,7,0,5.54,brass,l);
}
function fairGrove(k,l,v){
 tree(k,1,v);
 for(const [x,z] of [[-2.9,.4],[2.7,-.8],[1.7,1.5]]){
  k.group(x,0,z,0,0,0,()=>bush(k,Math.max(1,l),1-v));
 }
}
export const fairModels={orbitWheel,switchback,icePalace,clockKeep,pavilion,skyTower,fairGate,arcadeRow,gearPool,whirler,fairGrove};
