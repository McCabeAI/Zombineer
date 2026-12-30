// Local origin = the bend where the main road reaches the water.
// The hill streets predate the warehouses. Each quay follows its piece of shore.
import {rng} from './valley.js';
import {byLink} from './region.js';

const cx=-47,cz=0,pi=Math.PI;
const hill=[[-239,0],[-195,-35],[-147,-55],[-100,-59],[-54,-81],[-10.09,-81]];
const back=[[-147,-55],[-153,-80],[-119,-102],[-82,-108],[-41,-134],[-23.14,-134]];
const quay=[[0,-30],[38,-29],[66,-54],[74,-90],[67,-124],[36,-138],[-24.12,-138]];
const south=[[-32,0],[-31,39],[-45,66],[-51,106],[-75,139],[-126,121],[-159,84],[-191,70],[-229,32],[-235,0]];
const lanes=[hill,back,quay,south,
 [[-147,-55],[-129,-20],[-115,0]], [[-82,-108],[-83,-67.13],[-84,-37],[-70,0]],
 [[-4.56,-58.5],[-44,-49],[-84,-37]], [[-15.02,-101],[31,-101],[71.72,-101]],
 [[31,-101],[33,-73],[38,-29]], [[0,0],[12,-11],[24,-29.37]],
 [[-171,0],[-171,49],[-159,84]], [[-104,0],[-101,49],[-113,83],[-126,121]],
 [[-171,49],[-136,49],[-101,49],[-64,45],[-31,39]], [[-113,83],[-77,98],[-51,106]],
 [[-31,39],[-2,37],[4,19],[0,0]]
];
const segments=lanes.flatMap(a=>a.slice(1).map(([x,z],i)=>[...a[i],x,z,2.5]));
const highways=[[-300,0,0,0,3.56],[0,0,0,-40,2.86],[0,-40,-32,-170,2.86]];
const alleys=segments.concat(highways);
// Quays meet the old shore at different angles. The south arm carries the light.
const arms=[[77,-55,3,.32],[16,32,4,0],[-7,75,3,.13],[-14,121,5,-.21]];
const aprons=[
 [[-15,-136],[42,-152],[83,-132],[97,-96],[90,-64],[82,-38],[48,-17],[12,-18],[0,-47]],
 [[-102,6],[10,6],[24,17],[25,41],[6,54],[-27,51],[-33,76],[-60,105],[-105,82]],
 [[-57,58],[-20,49],[-6,64],[-8,88],[-24,93],[-18,109],[-9,115],[-13,132],[-62,143],[-100,104]]
];
const works=[
 ['harborOffice',-15,17,0,.02],['fishShop',14,-38.8,0,.04],['pub',-17,-14,0,.02],
 ['iceWorks',41,-115,0,0],['quayShed',11,-85,1,0,.84],['quayShed',51,-70,3,-.10,.75],
 ['quayShed',-54,18,0,.10],['quayShed',-85,21,2,.015,.84],['quayShed',-69,71,1,-.34],
 ['fishShop',-92,60,0,.21,.92],['fishShop',-36,107,0,-.46,.91],['quayShed',-27,73,3,-.12,.69],
 ['autoSales',-198,32,0,.06],['towShop',-124,37,0,.02],
 ['fishShop',83,-88,0,-.14,.9],['quayShed',-74,115,2,-.42,.58],
 ['wharfRow',-17,-37,17,.20],['wharfRow',-26,-35,12,.20],['wharfRow',-35,-33,10,.20],
 ['wharfRow',-100,-34,17,.13],['wharfRow',-108,-33,20,.13],
 ['wharfRow',-19,-65,12,.15],['wharfRow',-27,-64,17,.15],['wharfRow',-35,-63,25,.15],
];
const dimensions={quayShed:[14,11.5],iceWorks:[13,9],harborOffice:[10.5,10.5],fishShop:[5,4.5],pub:[6.5,5.5],
 autoSales:[9,5.5],towShop:[7,4],wharfRow:[3.1,3.7],saltHouse:[3.8,4.9]};
// Impound fencing has a drive-through opening on each side, and returns along the street.
const fence=[[-165,7],[-145,7],[-137,7],[-109,7],[-109,42],[-132,42],[-141,42],[-165,42],[-165,7]];
const lots=[];
function build(type,x,z,variant,yaw=0,scale=1){
 const [w,d]=dimensions[type];
 lots.push({type,x,z,variant,yaw,scale,w:w*scale,d:d*scale,c:Math.cos(yaw),s:Math.sin(yaw)});
}
for(const args of works)build(...args);
// Short terraces follow the street tangents. Leave gaps at the ends for
// back yards, a boarded foundation or a narrow passage between two houses.
const rand=rng(91934);
function row(x,z,angle,colors,spacing=9.1,scale=1){
 const yaw=-angle*pi/180,c=Math.cos(yaw),s=Math.sin(yaw);
 for(const v of colors){
  const step=rand()*1.3-.65;
  if(v!=='-')build('saltHouse',x+step*s,z+step*c,+v,yaw,scale*(.94+.06*rand()));
  x+=c*spacing;z-=s*spacing;
 }
}
row(-227,-25,-38,'32-0',10);
row(-190,-26,-22,'24101');
row(-220,-10,0,'-12-30421',10);
row(-185,-51,-22,'30-1');
row(-130,-42,-5,'4010');
row(-138,-75,-6,'23-10');
row(-164,-88,-33,'3-21',11);
row(-120,-116,-9,'24-13',9.3);
row(-67,-87,-28,'01-2');
row(-41,-98,-2,'-3',10);
row(-74,-56,-25,'341');
row(-68,-31,-15,'024-');
row(-96,-12,0,'13');
row(-56,-12,0,'3104');
row(-67,-130,-30,'02',10);
row(15,-54,-8,'24');
row(2,-115,0,'30');
row(-156,60,0,'31204');
row(-151,78,36,'0341');
row(-99,104,22,'12');
row(-109,105,20,'4');
row(-105,139,18,'3-1',10);
row(-191,52,26,'3');
row(-227,51,45,'0-2',11);
// A walk goes to the closest curb for this house, including the back lane
// when the front faces an interior court. Never leave a floating path.
const walks=[];
for(const p of lots){
 if(!['saltHouse','pub','wharfRow'].includes(p.type))continue;
 let dist=Infinity,walk;
 for(const [x,z,u,v] of alleys){
  const a=u-x,b=v-z;
  const t=Math.max(0,Math.min(1,((p.x-x)*a+(p.z-z)*b)/(a*a+b*b)));
  const X=x+t*a,Z=z+t*b;
  const d=(X-p.x)**2+(Z-p.z)**2;
  if(d<dist){walk=[p.x,p.z,X,Z,.7];dist=d}
 }
 walks.push(walk);
}
function contains(x,z,poly){
 let inside=false;
 for(let j=poly.length-1,i=0;i<poly.length;j=i++){
  const [a,b]=poly[i],[u,v]=poly[j];
  if((b>z)!==(v>z)&&x<(u-a)*(z-b)/(v-b)+a)inside=!inside;
 }
 return inside;
}
function clear(u,v,r=0){
 const x=u+cx,z=v+cz;
 if((x>=-222-r&&x<=-105+r&&z>=-r&&z<=47+r)||byLink(x,z,alleys,r+2))return true;
 if(x>-109-r&&aprons.some(a=>contains(x,z,a)))return true;
 if(byLink(x,z,walks,r))return true;
 return lots.some(p=>{
   const a=x-p.x,b=z-p.z;
   return Math.abs(a*p.c-b*p.s)<p.w+1+r&&Math.abs(a*p.s+b*p.c)<p.d+1.5+r;
 });
}
export function portPlan(){
 const items=[];
 function add(type,x,z,variant=0,yaw=0,scale=1){items.push({type,x:x-cx,z:z-cz,yaw,variant,scale})}
 for(const p of lots)add(p.type,p.x,p.z,p.variant,p.yaw,p.scale);
 for(const [x,z,n,a] of arms){
  const deck=(l,offset=0)=>[x+l*Math.cos(a)-offset*Math.sin(a),z+l*Math.sin(a)+offset*Math.cos(a)];
  for(let i=0;i<n;i++)add('pier',...deck(9+18*i),i===n-1?2:i%2,-a);
  if(z===121)add('light',...deck(n*18-7.2));
  if(z===75)for(let i=0;i<3;i++)add('pier',...deck(17+15*i,10.1),2,-a-pi/2,.5);
 }
 for(let i=1;i<fence.length;i++){
  if(i===2||i===6)continue; // Leave a gate to each cross street.
  const [a,b]=fence[i-1],[x,z]=fence[i],n=Math.round(Math.hypot(x-a,z-b)/4);
  for(let j=0;j<n;j++){
   const t=(j+.5)/n;
   add('yardRail',a+(x-a)*t,b+(z-b)*t,0,-Math.atan2(z-b,x-a),Math.hypot(x-a,z-b)/(4*n));
  }
 }
 return {cx,cz,w:410,d:332,items,clear};
}

export function paintPort(g){
 const random=rng(81508);
 function rect(x,z,w,d,color){g.fillStyle=color;g.fillRect(x,z,w,d)}
 function path(points){
  g.beginPath();g.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)g.lineTo(...points[i]);
 }
 function stroke(w,c){g.lineWidth=w;g.strokeStyle=c;g.stroke()}
 function line(x,z,X,Z,w,c){path([[x,z],[X,Z]]);stroke(w,c)}
 function stain(x,z,r,c){
  const gradient=g.createRadialGradient(x,z,.4,x,z,r);
  gradient.addColorStop(0,c);gradient.addColorStop(.55,c.slice(0,7)+'65');gradient.addColorStop(1,c.slice(0,7)+'00');
  rect(x-r,z-r,2*r,2*r,gradient);
 }
 g.save();g.translate(-cx,-cz);g.lineJoin='round';g.lineCap='round';
 for(const lane of lanes){
  path(lane);stroke(25,'#74633446');stroke(17,'#a9976358');
 }
 for(const [x,z,r] of [[-120,-54,115],[-65,37,93],[-150,55,67],[-29,-21,79]]){
  stain(x,z,r,'#8a7234a9');
 }
 // Riprap and timber revetments stop where the beach takes over again.
 for(const [i,edge] of aprons.entries()){
  const sea=i===0?edge.slice(2,7):i===1?edge.slice(1,6):edge.slice(1,9);
  path(sea);stroke(6.8,'#233e3c88');stroke(4.8,'#524a3e');
  for(let j=1;j<sea.length;j++){
   const [x,z]=sea[j-1],[u,v]=sea[j],n=Math.ceil(Math.hypot(x-u,z-v)/2.2);
   for(let t=0;t<n;t++){
    const X=x+(u-x)*t/n,Z=z+(v-z)*t/n;
    line(X+2.1,Z,X+2.7+random(),Z+.3,.34,'#d2f3dc97');
    rect(X+1.2,Z,1.1,1.1,t%2?'#746353':'#42372c');
   }
  }
 }
 // Broken paving on private yards, with the tide coming right up to the old retaining walls.
 for(const apron of aprons){
  g.save();path(apron);g.closePath();stroke(3.8,'#574838');stroke(2.1,'#998065');
  g.clip();rect(-110,-160,245,320,'#8c897d');
  for(let x=-111;x<100;x+=6.5)for(let z=-155;z<155;z+=9)
   rect(x,z,6.4,8.9,random()>.67?'#fff0bc1a':'#5439291e');
  for(let i=0;i<310;i++){
   let x=random()*200-110,z=random()*300-150;
   if(i%4===0)stain(x,z,random()*12+3,'#4b3f33aa');
   for(let j=0;j<3;j++){
    const u=x+random()*4-1,v=z+random()*4-1;
    line(x,z,u,v,.15,'#443a2e80');x=u;z=v;
   }
  }
  g.restore();
 }
 // The old used car lot burned from the showroom towards the forecourt.
 path([[-223,5],[-178,5],[-178,43],[-208,45],[-224,30]]);g.closePath();
 stroke(1.1,'#a29377');g.fillStyle='#716e60';g.fill();
 rect(-216,2,7,6,'#6e6d5e');rect(-189,2,6,6,'#6e6d5e');
 rect(-165,7,56,35,'#847a63');rect(-164,8,54,33,'#716e60');
 rect(-145,2,8,6,'#716e60');rect(-141,40,9,9,'#716e60');
 for(const [x,z,n] of [[-220,8,10],[-163,10,5],[-134,10,6],[-162,33,6]]){
  for(let j=0;j<=n;j++)line(x+j*4,z,x+j*4+1.4,z+6.5,.22,'#ebd8a099');
  line(x,z,x+4*n,z,.19,'#eedcb6ad');
 }
 for(let j=0;j<61;j++){
  const x=-216+101*random(),z=8+random()*30;
  if(x>-180&&x<-165)continue;
  stain(x,z,1.3+random()*3.1,'#53473299');
  line(x,z,x+random()*2,z-1,.16,'#34332ce0');
 }
 for(let j=0;j<13;j++)stain(-214+29*random(),8+random()*32,1+random()*7,'#261f1ab8');
 for(let j=0;j<10;j++)rect(-160+j*4.7,24.4,.8,.25,'#e5cf98');
 for(const [x,z] of [[-198,30],[-188,19],[-206,14],[-83,21]])stain(x,z,11,'#271e1bf9');
 for(const p of lots){
  g.save();g.translate(p.x,p.z);g.rotate(-p.yaw);
  const {w,d}=p;
  if(p.type==='saltHouse'||p.type==='wharfRow'){
   rect(-w-1.1,-d-1.8,w*2+2.2,d*2+3.9,'#8b835685');
   if(p.type==='wharfRow')rect(-w-1,-d-1,w*2+2,d*2+3,'#968368');
   if(p.x<0&&p.z<0&&p.variant!==4){
    for(let i=0;i<9;i++)rect(-w-1.13,-d+i*1.03,.8,.84,i%3?'#688039':'#839145');
   }
   if(p.variant===4)stain(0,1,8.2,'#352425f0');
  }else{
   rect(-w-1,-d-1,w*2+2,d*2+3,'#56483a50');
   if(p.type==='quayShed')for(let i=-3;i<=3;i++)rect(i*3.8-1,d,.2,5.2,'#fcdb8b');
  }
  g.restore();
 }
 // Tired roadside lawns give way to concrete around the longshore blocks.
 for(const [x,z,u,v] of walks)line(x,z,u,v,1.32,'#d0b993');
 path([[-238,0],[0,0],[0,-40],[-24.86,-141]]);stroke(10,'#b8a58c');
 // Public streets all bend back into another street, including the dock loop.
 for(let pass=0;pass<3;pass++)for(const lane of lanes){
  path(lane);
  stroke([7.7,5.78,5.34][pass],['#bbaa89','#64594a',lane===quay||lane===south?'#787873':'#848175'][pass]);
 }
 for(const lane of [hill,quay,south]){
  path(lane);g.setLineDash([2.4,4.6]);stroke(.16,'#f1cb87');g.setLineDash([]);
 }

 for(const [i,[x,z,n,a]] of arms.entries()){
  g.save();g.translate(x,z);g.rotate(a);
  rect(0,-7.9,n*18+2,16,'#1c494e81');
  rect(-10,-6.8,11,13.6,'#897660');
  rect(-1,-6.6,1.6,13.2,'#4e4a44');
  for(let j=0;j<110;j++){
   let dx=random()*n*18,dz=(random()>.5?1:-1)*(6.6+random()*4);
   line(dx,dz,dx+random()*2.5,dz,.07+.2*random(),'#bcf9e38f');
  }
  g.fillStyle='#e6d5af';g.textAlign='center';g.textBaseline='middle';g.font='900 4px sans-serif';
  g.fillText('0'+(i+1),-6,0);
  g.restore();
 }
 g.restore();
}

// The highway surface is painted after the lots. Join the waterfront
// streets across its shoulder, keeping faded stripes on top of the asphalt.
export function paintPortCrossings(g,box,s,dock,shore){
 if(s<.6||box.x0>dock+6||box.x1<dock-244||box.z0>shore+6||box.z1<shore-145)return;
 g.save();g.translate(dock,shore);

 g.lineCap='butt';g.strokeStyle='#797e76';g.lineWidth=5.32;
 for(const lane of lanes){
  for(const [a,b] of [[lane[0],lane[1]],[lane.at(-1),lane.at(-2)]]){
   if(!byLink(...a,highways,.1))continue;
   const d=Math.hypot(b[0]-a[0],b[1]-a[1]);
   g.beginPath();g.moveTo(...a);g.lineTo(a[0]+(b[0]-a[0])*5.5/d,a[1]+(b[1]-a[1])*5.5/d);g.stroke();
  }
 }
 g.fillStyle='#ebdbba';
 for(const x of [-177,-98,-38,-7])for(let j=-2;j<=2;j++)g.fillRect(x-.85,j*1.11-.27,1.7,.53);
 g.restore();
}
