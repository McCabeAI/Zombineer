import {coach,crush,metal as M,sides,tint} from './coachwork.js';
import {front} from './pickup.js';
// Big trucks. They share the pickup's face, stretched to the size of the
// frame. Loads, beds and wheels stay where the crews expect them.
const {PI,sin,cos}=Math,H=PI/2;
const works=['#f0a829','#e97a2c','#d8b04c','#b97c36'],haul=['#2f868b','#c05a3c','#5f86a3','#96664a'];
export const truckSizes={fuelTruck:[2.7,8.2],dumpTruck:[2.7,7.6],boxTruck:[2.7,7.8],logTruck:[2.7,9.4]};

// Fit the pickup's face to another frame. wheel is where the front axle is,
// nose and back the ends of the space it has to fill.
export function stretched(k,g,{wide,tall,wheel,nose,back,base=0},style){
 const fore=(nose-wheel)/(2.497-1.56),aft=(wheel-back)/(1.56+.09);
 k.warp((x,y,z)=>[x*wide,base+y*tall,wheel+(z-1.56)*(z>1.56?fore:aft)],()=>front(k,g,style));
}
export function truck(k,lod,v,damage,type){
 const g=coach(k,lod),{near,mid}=g,nc=near?.03:0,worn=v===3;
 const c=type==='dumpTruck'?works[v]:haul[v],hi=tint(c,.25),lo=tint(c,-.28),length=truckSizes[type][1],nose=length/2;
 const fore=nose-1.15,rear=1.12-nose,mz=-1.17,span=length-2.78,tail=mz-span/2,head=mz+span/2,side=v%2?1:-1,hit=damage===1;
 const wheels=()=>{
  for(const s of sides){
   g.wheel(s,1.09,fore,.56,.42,{hub:lo,flat:!!damage&&s===side,bent:hit&&s===side?.16:0});
   for(const z of [rear,rear+1.25])g.wheel(s,1.06,z,.56,.48,{hub:lo});
  }
  if(mid)for(const z of [fore,rear,rear+1.25])k.cyl(0,.56,z,.1,1.9,M.dark,near?8:5,0,0,H);
  if(near)for(const z of [rear,rear+1.25])k.ball(0,.56,z,.26,.24,.26,M.iron,8);
 };
 const body=()=>{
  for(const s of sides)k.box(s*.48,.82,-.1,.16,.24,length-.5,M.dark);
  stretched(k,g,{wide:1.27,tall:1.3,wheel:fore,nose:nose-.01,back:head+.1},
   {c,open:damage===2,broken:!!damage||worn,worn,side,roof:type==='dumpTruck'?c:tint(c,.06)});
  // Tanks, toolbox and exhaust between the axles.
  const gap=(rear+1.25+fore)/2-.1;
  for(const s of sides){
   if(s<0)k.box(s*.98,.72,gap,.44,.44,.9,M.iron,near?.05:0);
   else{k.cyl(s*.98,.72,gap,.25,1.1,M.steel,near?14:mid?9:5,H);if(mid)for(const t of sides)k.cyl(s*.98,.72,gap+t*.34,.262,.06,M.dark,near?14:9,H)}
   if(near&&s<0){k.box(s*1.205,.74,gap,.02,.3,.74,M.steel,.008);k.box(s*1.22,.82,gap,.03,.06,.14,M.chrome)}
   if(near&&s>0)k.cyl(s*.98,.99,gap+.1,.06,.06,M.brass,8);
   if(mid){k.box(s*.95,.42,rear-.62,.44,.5,.04,M.tyre);k.cyl(s*.95,.86,tail+.02,.08,.06,M.red,near?10:6,H)}
   if(near)k.cyl(s*.72,.86,tail+.02,.06,.06,M.amber,8,H);
  }
  k.box(0,.68,tail+.03,2.3,.14,.12,M.iron,nc);
  if(mid)k.cyl(0,.68,tail+.0,.07,.1,M.brass,7,H);
  g.stack(-.98,.9,head+.01,2.35,.075);
  cargo();
 };
 function cargo(){
  if(type==='fuelTruck')tank();else if(type==='dumpTruck')tipper();else if(type==='boxTruck')van();else logs();
 }
 function tank(){
  const paint=worn?'#c9b28f':'#ece6cf',band=v===1?'#e1792d':M.red,y=2.1,r=1.06,seg=near?24:mid?14:8;
  const hoop=(z,q)=>Array.from({length:seg},(_,j)=>{const a=j/seg*2*PI;return [q*1.1*cos(a),y+q*.95*sin(a),z]});
  const rows=[],a=tail+.08,b=head-.1,dish=near?4:mid?2:1;
  for(let i=0;i<=dish;i++){const t=i/dish*H;rows.push(hoop(a+.34*(1-sin(t)),i?r*Math.max(.02,sin(t)):.01))}
  const back=rows.map((q,i)=>q.map(([x,w])=>[x,w,a+.34*(1-sin(i/dish*H))]));
  // Dished ends, then the barrel with its painted band.
  const ends=back.map(q=>q.map(([x,w,z])=>[x,w,2*a+.34-z])),front2=ends.map(q=>q.map(([x,w,z])=>[x,w,a+b-z])).reverse();
  const straight=[...ends,hoop(mz-.55,r),hoop(mz-.55,r),hoop(mz+.55,r),hoop(mz+.55,r),...front2];
  k.skin(straight,straight.slice(1).map((_,i)=>i===dish+2?band:paint),{close:true});
  for(const t of [-.36,-.14,.14,.36]){
   const z=mz+span*t;
   if(mid)k.skin([[-.045,1.0],[-.045,1.025],[.045,1.025],[.045,1.0]].map(([d,q])=>hoop(z+d,r*q)),M.iron,{close:true});
   if(near)for(const s of sides)g.bolt(s*1.13,y+.35,z,.035,M.brass);
  }
  for(const s of sides){
   k.beam([s*.62,1.12,a+.5],[s*.62,1.12,b-.5],.2,.3,M.dark);
   if(!mid)continue;
   k.rod([s*.42,3.2,a+.5],[s*.42,3.2,b-.5],.03,M.iron,near?6:4);
   k.cyl(0,3.15,mz+s*1.35,.34,.14,M.iron,near?14:8);k.cyl(0,3.24,mz+s*1.35,.28,.09,M.steel,near?14:8);
   if(near){k.ring(0,3.34,mz+s*1.35,.14,.025,M.red,12,5,H);for(let i=0;i<4;i++)k.rod([s*.42,3.07,a+.6+i*(b-a-1.2)/3],[s*.42,3.2,a+.6+i*(b-a-1.2)/3],.02,M.iron,4);
    for(let i=0;i<6;i++)g.bolt(.3*cos(i*PI/3),3.22,mz+s*1.35+.3*sin(i*PI/3),.025)}
   // Hazard diamond on a raised plate.
   k.box(s*1.17,2.1,mz,.03,.6,.6,M.cream,near?.01:0,H/2);k.box(s*1.19,2.1,mz,.03,.44,.44,band,near?.01:0,H/2);
  }
  if(near){k.box(0,3.13,mz,.7,.03,b-a-.9,M.iron);for(const x of [-.3,.3])k.rod([x,1.0,tail+.06],[x,3.1,tail+.22],.025,M.steel,5);for(let i=0;i<7;i++)k.rod([-.3,1.2+i*.28,tail+.07+i*.02],[.3,1.2+i*.28,tail+.07+i*.02],.02,M.steel,4);
   k.cyl(1.02,1.0,mz-.9,.12,.5,M.red,10,0,0,H);}
 }
 function tipper(){
  // Scooped bed with flared sides, ribs and a lip over the cab.
  k.box(0,1.24,mz,2.3,.2,span,M.dark);
  k.box(0,1.36,mz,2.1,.07,span-.1,M.iron);
  const wall=s=>[[1.3,1.04,1.16],[1.55,1.08,1.17],[2.5,1.08,1.17]];
  for(const s of sides){
   g.closed([tail+.03,head-.03].map(z=>[[s*1.05,1.3,z],[s*1.17,1.3,z],[s*1.19,1.5,z],[s*1.19,2.55,z],[s*1.07,2.55,z],[s*1.07,1.5,z]]),c);
   k.rod([s*1.15,2.56,tail],[s*1.15,2.56,head],.095,hi,near?10:5);
   if(mid){for(let j=-2;j<=2;j++)k.box(s*1.22,1.9,mz+j*span*.215,.11,1.24,.2,c,near?.04:0);k.rod([s*1.2,1.32,tail+.05],[s*1.2,1.32,head-.05],.07,lo,near?8:5)}
   if(near)for(let j=-2;j<=2;j++)for(const y of [1.5,2.3])g.bolt(s*1.285,y,mz+j*span*.215,.035);
  }
  k.box(0,1.92,head-.06,2.2,1.3,.12,c,nc);k.box(0,1.9,tail+.07,2.2,1.24,.12,c,nc);
  k.rod([-1.15,2.56,tail+.06],[1.15,2.56,tail+.06],.085,hi,near?10:5);
  g.along([[head-.1,1.14,2.5,2.62,.05],[head+.05,1.12,2.72,2.84,.05],[head+.62,1.08,2.99,3.07,.04]],hi);
  if(mid){for(let j=-2;j<=2;j++)k.box(j*.42,1.9,tail+.0,.12,1.16,.1,hi,near?.03:0);
   for(const s of sides)k.cyl(s*1.0,2.56,tail+.06,.12,.22,M.iron,near?10:6,0,0,H)}
  if(near)for(const s of sides)g.path([[s*1.0,2.4,tail-.02],[s*1.06,1.9,tail-.05],[s*.98,1.4,tail-.02]],.02,M.steel,4);
  if(worn){k.cyl(.3,1.4,mz,.5,.03,M.rust,8);k.cyl(-.4,1.405,mz-1,.4,.03,'#745040',7)}
 }
 function van(){
  const paint=worn?'#c6b294':'#ede4cb',a=tail+.05,b=head-.06,box=[1.17,1.08,3.3,.26,.14];
  g.along(g.roll(g.roll([[a+.1,...box],[b-.1,...box]],.1),.1,near?3:1,true),paint);
  // Coloured waist, roof hoops and metal corners.
  for(const s of sides){
   k.box(s*1.18,1.95,mz,.03,.5,span-.3,c,near?.01:0);
   if(!mid)continue;
   k.box(s*1.19,2.24,mz,.03,.05,span-.3,M.brass);k.box(s*1.19,1.66,mz,.03,.05,span-.3,M.brass);
   for(const z of [a+.1,b-.1]){k.box(s*1.13,1.16,z,.16,.2,.2,M.brass,near?.05:0);if(near)k.ball(s*1.0,3.25,z,.15,.13,.15,M.brass,8)}
   k.box(s*.53,2.1,a-.0,1.0,1.9,.06,tint(paint,-.1),near?.02:0);
   k.rod([s*.16,1.2,a-.05],[s*.16,3.0,a-.05],.025,M.steel,near?6:4);
   if(near){for(const y of [1.35,2.1,2.85])k.cyl(s*1.03,y,a-.03,.04,.16,M.iron,6);k.box(s*.22,1.8,a-.06,.16,.05,.05,M.chrome,.015);for(let j=-2;j<=2;j++)for(const y of [1.2,2.75])g.bolt(s*1.18,y,mz+j*span*.2,.03,M.steel)}
  }
  if(mid){
   const hoop=(z,w,o)=>{const q=[[-1.18-o,2.95],[-1.1-o,3.18+o],[-.85,3.34+o],[0,3.45+o],[.85,3.34+o],[1.1+o,3.18+o],[1.18+o,2.95]];return [[z-w],[z+w]].map(([t])=>q.map(([x,y])=>[x,y,t]))};
   for(let j=-2;j<=2;j++){const z=mz+j*(span-.9)/4;k.skin(hoop(z,.05,.02),near?M.steel:tint(paint,-.25),{out:[0,9,z]})}
  }
  if(worn)g.blister(-.4,3.43,mz-.8,.3);
 }
 function logs(){
  k.box(0,1.02,mz,1.5,.16,span,M.dark);
  for(const t of [-1,0,1]){
   const z=mz+t*span*.38;
   k.box(0,1.16,z,2.45,.2,.26,c,nc);
   for(const s of sides){
    k.beam([s*1.19,1.1,z],[s*1.2,2.85,z],.14,.16,M.iron);
    if(mid)k.box(s*1.2,2.86,z,.2,.1,.22,M.brass,near?.03:0);
    if(near){g.bolt(s*1.2,1.16,z+.14,.04);k.beam([s*1.19,1.35,z+.3],[s*1.19,1.9,z+.06],.06,.06,M.iron)}
   }
  }
  const bark=['#8b5734','#6f4630','#7d4f35'],rows=mid?3:2;
  for(let row=0;row<rows;row++)for(let j=0;j<4-row;j++){
   const x=(j-(3-row)*.5)*.56,y=1.54+row*.475,n=j*3+row*2,r=.262+.018*(n%3),len=span-.1-(n%4)*.12,z=mz+(n%3-1)*.05;
   k.cyl(x,y,z,r,len,bark[n%3],near?12:mid?8:5,H);
   if(!mid)continue;
   for(const s of sides){k.cyl(x,y,z+s*len/2,r*.86,.03,'#e7b87c',near?12:8,H);if(near){k.cyl(x,y,z+s*(len/2+.012),r*.55,.02,'#c98f50',9,H);k.cyl(x,y,z+s*(len/2+.02),r*.3,.02,'#e7b87c',7,H)}}
   if(near)for(let i=0;i<3;i++)k.rod([x+r*cos(1+n+i),y+r*sin(.9+i*.5),z-1.6+i*1.5],[x+(r+.1)*cos(1+n+i),y+(r+.1)*sin(.9+i*.5),z-1.5+i*1.5],.05,bark[(n+1)%3],5);
  }
  if(mid)for(const t of [-.19,.19]){
   const z=mz+t*span,p=[[-1.2,1.2],[-1.13,1.8],[-.85,2.3],[-.5,2.82],[0,2.86],[.5,2.82],[.85,2.3],[1.13,1.8],[1.2,1.2]];
   g.path(p.map(([x,y])=>[x,y,z]),.03,near?M.chrome:M.steel,near?5:4);
  }
 }
 if(hit)k.warp(crush({from:nose-2.3,to:nose,depth:.75,side,wide:1.345,drop:.25,tent:.4,top:1.85}),body,mid?.5:0);
 else body();
 wheels();
}
