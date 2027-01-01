// Each shopping street or car park has its own orientation. The two entry
// drives meet the existing highway at z=110. Measurements are in metres.
import {rng} from './valley.js';
const twoPi=Math.PI*2;
const stores=[
 ['outletAnchor',-92,-29,0,1.02],
 ['outletWing',-68,-51,0,.65],['outlet',-46.9,-64.5,1,.36],
 ['outlet',-21,-68,0,0],['outlet',2,-68,3,0],
 ['outlet',28.4,-62.6,2,-.47],['outletWing',50.75,-51.2,1,-.47],
 ['outlet',-57,-13,3,1.07],['outletDome',-18,-25,0,0],
 ['outletWing',16,-17,0,.63],['outlet',38,-32,0,.63],
 ['outlet',-72,8,0,-.27],['outlet',-48,14,2,-.27],
 ['outlet',-23,19,1,0],['outletGate',3,14,0,.38],
 ['outlet',27,5,0,.38],['outletWing',49,-4,0,.38],
 ['outletAnchor',86,-17,1,.19],['outlet',110,5,3,0,.73]
];
// Local x,z, yaw, bay count and pairs of rows. Every lot retains its
// own curb, broken pavement and planted islands, even at low zoom.
export const parking=[[-82,56,-.20,22,3],[74,56,.20,24,3],[89,-69,-.38,18,2],[-92,-78,.44,12,1]];
const drives=[
 [[-39,106],[-39,78],[-42,44],[-74,30],[-108,18],[-119,-5],[-117,-45],[-105,-66],[-77,-84],[-39,-92],[5,-92],[40,-83],[64,-76],[111,-51],[122,-32],[125,-9],[121,28],[89,23],[65,24],[34,39],[35,71],[42,106]],
 [[-42,44],[-22,50],[5,47],[34,39]],
 [[-39,78],[-50,88],[-91,79],[-122,72],[-110,24],[-108,18]],
 [[35,71],[47,87],[101,77],[120,72],[121,28]]
];
// The painted footprints double as masks for wild vegetation.
const decks=[[-29,-26,.08,108,124,30],[-74,-22,-.34,70,86,20],
 [25,-29,-.29,77,96,24],[67,-17,.24,106,47,18],[106,1,0,37,37,15],
 [-37,15,-.18,111,36,15],[6,39,.27,38,17,7]];
const lots=parking.map(([x,z,a,n,m])=>[x,z,a,2.84*n+20,17*m+11,8]);
const masks=[...decks,...lots,[0,32,0,85,102,15],[69,6,0,12,12,5],[-86,-18,0,66,101,25],[0,-65,0,94,54,15],[98,-30,0,47,43,16]];
for(const line of drives)for(let i=1;i<line.length;i++){
 const [x,z]=line[i-1],[u,v]=line[i];
 masks.push([(x+u)/2,(z+v)/2,Math.atan2(z-v,u-x),Math.hypot(x-u,z-v)+12,12,6]);
}
const bounds=masks.map(([x,z,a,w,h,b])=>[x,z,Math.cos(a),Math.sin(a),w/2-b,h/2-b,b]);
function clear(x,z,r=0){
 return bounds.some(([u,v,c,s,w,h,b])=>{
  const dx=x-u,dz=z-v;
  const i=Math.max(0,Math.abs(dx*c-dz*s)-w),j=Math.max(0,Math.abs(dx*s+dz*c)-h);
  return i*i+j*j<=(b+r)**2;
 });
}
const gardens=[[-46,-36,11],[-19,-47,7],[4,-42,8],[-69.2,-31.5,6],[-78,-10,6],
 [-37,-5,7],[-10,-4,6],[63,-26,7],[69,6,6],[-24,38,6],[17,30,6],[-8,76,23],[5,47,7]];
export function mallPlan(){
 const items=stores.map(([type,x,z,variant,yaw,scale=1])=>({type,x,z,variant,yaw,scale}));
 const grow=rng(712);
 function tree(x,z){
  items.push({type:'outletTree',x,z,variant:Math.floor(3*grow()),yaw:0,scale:.74+.55*grow()});
 }
 for(const [x,z,w] of gardens)for(let u=-w/2+2;u<=w/2;u+=5.5)tree(x+u,z+grow()-.5);
 for(const [x,z,a,n,m] of parking)for(let j=0;j<m;j++)for(const s of [-1,1]){
  const u=s*(n*1.42+1.9),v=(j-(m-1)/2)*17;
  tree(x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a));
 }
 return {w:274,d:212,items,clear};
}

export function paintMall(g){
 const edge='#d2c2a1',tar='#737069',turf='#889448',brick='#be885f',stripe='#f6ddaab8';
 const rand=rng(7862);
 function frame(x,z,a,draw){
  g.save();g.translate(x,z);g.rotate(-a);draw();g.restore();
 }
 function slab(x,z,w,h,r,c){
  g.beginPath();g.roundRect(x-w/2,z-h/2,w,h,r);g.fillStyle=c;g.fill();
 }
 function disk(x,z,r,c){
  g.beginPath();g.arc(x,z,r,0,twoPi);g.fillStyle=c;g.fill();
 }
 function stroke(points,size,c){
  g.beginPath();for(const [x,z] of points)g.lineTo(x,z);
  g.lineWidth=size;g.strokeStyle=c;g.stroke();
 }
 function island(x,z,w,d){
  slab(x,z,w,d,3,edge);slab(x,z,w-.75,d-.75,3,turf);
  for(let i=0;i<w*d*.65;i++)disk(x+(rand()-.5)*(w-2),z+(rand()-.5)*(d-2),rand()*.75,i%2?'#42532d62':'#d6cb6055');
 }
 g.save();g.lineJoin=g.lineCap='round';
 for(const [size,c] of [[10,edge],[9,tar]])for(const line of drives)stroke(line,size,c);
 for(const [x,z,a,w,h,b] of lots)frame(x,z,a,()=>{
  slab(0,0,w,h,b,edge);slab(0,0,w-1,h-1,b,tar);
 });
 for(const line of drives)stroke(line,8,tar);
 for(const [x,z,a,n,m] of parking)frame(x,z,a,()=>{
  for(let j=0;j<m;j++){
   const v=(j-(m-1)/2)*17;
   for(let i=0;i<=n;i++)slab((i-n/2)*2.84,v,.19,10.5,.05,i%6?stripe:'#e1d7b468');
   slab(0,v,2.84*n,.2,.05,stripe);
   for(const s of [-1,1])island(s*(n*1.42+1.9),v,3.2,11.6);
   if(j===1)island(-5.68,v,5.8,11.6);
  }
 });
 for(const [inset,c] of [[0,edge],[1.4,'#c2aa86']]){
  for(const [x,z,a,w,h,b] of decks)frame(x,z,a,()=>slab(0,0,w-inset,h-inset,b,c));
 }
 const walks=[
  [[9,31],[2,11],[-6,-6],[-18,-25],[-19,-67]],
  [[-88,-28],[-59,-37],[-31,-49],[-9,-50],[14,-45],[43,-38],[67,-28],[96,-16]],
  [[-46,-26],[-15,-25],[9,-17],[25,-11],[61,-16]],
  [[-84,-2],[-50,1],[-19,3],[0,-3],[38,-20]]
 ];
 for(const [width,c] of [[9,edge],[7,brick],[.33,'#dbb282']])for(const line of walks)stroke(line,width,c);
 for(const [x,z] of [[-18,-25],[8,34]]){
  for(const [r,c] of [[18,edge],[16.6,brick],[14,'#dcc398'],[13.3,'#936341'],[12.6,'#c99567']])disk(x,z,r*(z<0?1:.76),c);
 }
 for(const [size,c] of [[10,edge],[9,tar]])stroke(drives[1],size,c);
 // Carry the lot paving across both ends of the drop-off connector.
 stroke([[-42,44],[-41,54]],8,tar);
 stroke([[34,39],[34,49]],8,tar);
 for(const [x,z,w] of gardens)island(x,z,w,5.4);
 // A planted drop-off loop leads to the old glass arcade.
 for(const [r,c] of [[16,edge],[15,tar],[7.4,edge],[6.5,turf]])disk(5,47,r,c);

 for(const [x,z,a] of [[-39,97,0],[41,97,.2],[5,31,0]]){
  frame(x,z,a,()=>{for(let n=-3;n<=3;n++)slab(n*1.12,0,.62,4,.07,stripe)});
 }
 for(const [type,x,z,variant,yaw,scale=1] of stores)frame(x,z,yaw,()=>{
  if((type==='outlet'&&variant===3)||(type==='outletWing'&&variant===1)){
   for(let i=0;i<32;i++)disk((rand()-.5)*17*scale,(rand()-.5)*17*scale,(1.4+rand()*4)*scale,'#392c2391');
  }
 });
 // Keep stains inside their hardscape instead of stamping a rectangular field.
 for(let i=0;i<758;i++){
  const x=(rand()-.5)*256,z=(rand()-.5)*197;
  if(!clear(x,z,-3))continue;
  const verts=[[x,z]];
  for(let j=0;j<5;j++)verts.push([verts[j][0]+rand()*3-1.5,verts[j][1]+rand()*2-.66]);
  stroke(verts,i%4?.16:.5,i%4?'#3b2d2988':'#67733495');
  disk(x,z,.2+rand()**2*2.3,i%2?'#40362722':'#ddc49430');
 }
 g.restore();
}
