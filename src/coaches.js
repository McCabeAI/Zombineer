import {coach,crush,metal as M,sides,tint} from './coachwork.js';
import {stretched} from './trucks.js';
import {bay} from './plant.js';
// Vans, the ambulance, the fire engine and the town bus. All of them are
// drawn from the same rounded panels as the pickup.
const {PI,sin,cos,max,min}=Math,H=PI/2;
export const coachSizes={ambulance:[2.42,5.96],fireEngine:[2.56,7.8],transitBus:[2.56,9.4],deliveryVan:[2.22,5.16]};
export const busSizes={rammedBus:[2.72,9.1]};
const paints={
 ambulance:['#f3ead0','#f1e1b3','#e3e4d6','#c9b28c'],
 deliveryVan:['#e0b45c','#7fa896','#d9793f','#a98560'],
 fireEngine:['#cf3a2b','#b5302a','#da4f2b','#9a432e'],
 transitBus:['#2f9488','#4a7ca3','#e59a30','#9f7042']
};
const accents=['#b74b24','#f3e3b4','#f6e7c0','#7c5638'];
// Medical green: a red cross on white is a protected emblem.
const medic='#2f8f6b';
// A flat cross on a roof or a wall.
function cross(k,x,y,z,r,c,wall=0){
 if(wall)for(const a of [[.28,1],[1,.28]])k.box(x,y,z,.03,r*2*a[0],r*2*a[1],c);
 else for(const a of [[.28,1],[1,.28]])k.box(x,y,z,r*2*a[0],.03,r*2*a[1],c);
}
function beacon(k,g,x,y,z,r=.13){
 k.cyl(x,y+.03,z,r*1.5,.07,M.iron,g.near?14:7);k.cyl(x,y+.14,z,r,.17,M.red,g.near?12:7);
 if(g.mid)k.ball(x,y+.22,z,r,r*.5,r,M.red,g.near?10:6);
}

// Round bread-van body behind a pickup's face.
export function van(k,lod,v,type,hit){
 const g=coach(k,lod),{near,mid}=g,rescue=type==='ambulance',c=paints[type][v],worn=v===3,side=v%2?1:-1;
 const [W,L]=coachSizes[type],e=L/2,u=rescue?1.13:1.035,top=rescue?2.6:2.36,r=.47,fore=e-.95,rear=-e+1.05,head=e-2.45,tail=-e+.1;
 const trim=rescue?M.red:accents[v],lo=tint(c,-.28),nc=near?.03:0,X=W/2-.005;
 const rail=s=>s*(u+.005);
 const wheels=()=>{
  for(const s of sides){
   g.wheel(s,rescue?.97:.88,fore,r,.34,{hub:trim,flat:(hit===1||hit===3)&&s===side,bent:hit===1&&s===side?.2:0});
   g.wheel(s,rescue?.97:.88,rear,r,.34,{hub:trim,flat:hit===2&&s===side});
  }
  if(mid)for(const z of [fore,rear])k.cyl(0,r,z,.07,1.5,M.dark,6,0,0,H);
 };
 const body=()=>{
  k.box(0,.5,0,1.1,.2,L-.5,M.dark);
  stretched(k,g,{wide:rescue?1.13:1.04,tall:rescue?1.12:1.06,wheel:fore,nose:e-.014,back:head-.05},
   {c,open:hit===3||worn&&!hit&&!rescue,broken:!!hit||worn,worn,side,hinge:side>0?-.95:-1.15});
  const box=[u,.6,top,.36,.09];
  g.along(g.roll([[tail+.3,...box],[head-.12,...box],[head+.1,u-.1,.66,top-.16,.34,.08]],.3,undefined,true),c);
  for(const s of sides){
   g.well(s,u-.03,r+.05,rear,.52);
   g.fender(s,X-.19,r+.05,rear,.52,.185,.13,-.03,PI*1.02,c);
   // Painted band with a raised edge.
   k.box(rail(s),1.42,(tail+head)/2+.1,.03,.3,head-tail-.5,trim,near?.01:0);
   if(mid)for(const y of [1.25,1.59])k.rod([rail(s),y,tail+.36],[rail(s),y,head-.12],.022,M.chrome,near?6:4);
   if(rescue){
    const z=(tail+head)/2+.05,q=[[1.78,z+.62],[1.78,z-.62],[2.22,z-.62],[2.22,z+.62]].map(([y,a])=>[s*u,y,a]);
    g.pane(s>0?q:[q[1],q[0],q[3],q[2]],{r:.12,sheen:!hit,broken:hit===2&&s===side});
    if(mid)cross(k,s*(u+.03),1.42,z,.19,M.cream,1);
   }else if(mid){
    k.box(rail(s),1.98,(tail+head)/2+.1,.03,.42,1.5,tint(c,.35),near?.012:0);
    if(near){for(let i=0;i<4;i++)k.box(s*(u+.022),1.98,(tail+head)/2-.35+i*.3,.02,.2-.05*(i%2),.17,trim,.008)}
   }
   if(near){for(const y of [.8,1.85])for(const z of [tail+.5,head-.2])g.bolt(s*u,y,z,.028);g.lamp(s*(u-.22),top-.02,head+.06,.06)}
   if(mid){k.cyl(s*(u-.14),.95,tail-.02,.08,.06,M.red,near?12:7,H);if(near)k.ring(s*(u-.14),.95,tail-.05,.082,.016,M.chrome,12,4)}
   const q=[[s*.07+.0,1.5],[s*.66,1.5],[s*.6,2.02],[s*.07,2.02]].map(([x,y])=>[x,y,tail+.0]);
   g.pane(s<0?q:[q[1],q[0],q[3],q[2]],{r:.1,broken:hit===2&&s===side,lift:hit===2?.05:.02});
   if(near){g.seam([s*.74,.8,tail],[s*.74,2.1,tail]);for(const y of [.95,1.9])k.cyl(s*.76,y,tail-.01,.025,.12,M.chrome,6);k.box(s*.12,1.25,tail-.02,.05,.14,.05,M.chrome,.015)}
  }
  if(near)g.seam([0,.72,tail-.005],[0,2.15,tail-.005],.014);
  g.bumper(.52,-e+.09,W/2-.14,.15,.1,.14,M.steel,{back:true});
  if(mid)k.box(0,.84,tail-.015,.36,.14,.02,M.brass);
  const y=top+.085;
  if(rescue){
   cross(k,0,y+.02,(tail+head)/2+.1,.56,medic);if(mid)cross(k,0,y+.01,(tail+head)/2+.1,.62,M.cream);
   beacon(k,g,0,y-.03,head-.35);
  }else{
   k.cyl(0,y+.06,tail+.95,.26,.14,M.steel,near?16:mid?9:6,0,0,0,.2);
   if(mid){k.cyl(0,y+.15,tail+.95,.3,.05,M.iron,near?16:9);for(const s of sides)k.rod([s*.62,y+.06,tail+.5],[s*.62,y+.06,head-.3],.024,M.steel,near?6:4)}
   if(near)for(const s of sides)for(const z of [tail+.5,(tail+head)/2,head-.3])k.rod([s*.62,y-.06,z],[s*.62,y+.06,z],.02,M.steel,4);
  }
  if(worn&&!hit)g.blister(-.4,top+.07,tail+1.3,.24);
 };
 if(hit===1)k.warp(crush({from:e-1.6,to:e-.005,depth:.62,side,wide:X,drop:.16,tent:.3,top:1.45}),body,mid?.5:0);
 else if(hit===2)k.warp(crush({from:-e+1.55,to:-e+.005,depth:.55,side,wide:X,drop:.16,tent:.12,top:2.3}),body,mid?.6:0);
 else body();
 wheels();
}

export function fireEngine(k,lod,v,type,hit){
 const g=coach(k,lod),{near,mid}=g,c=paints.fireEngine[v],hi=tint(c,.2),lo=tint(c,-.28),worn=v===3,side=v%2?1:-1,nc=near?.03:0;
 const e=3.9,fore=2.5,rear=-2.35,r=.54,X=1.275,a=-3.72,b=.86;
 const wheels=()=>{
  for(const s of sides){
   g.wheel(s,1.03,fore,r,.4,{hub:c,rim:M.chrome,flat:(hit===1||hit===3)&&s===side,bent:hit===1&&s===side?.18:0});
   g.wheel(s,1.02,rear,r,.42,{hub:c,rim:M.chrome,flat:hit===2&&s===side});
  }
  if(mid)for(const z of [fore,rear])k.cyl(0,r,z,.09,1.8,M.dark,7,0,0,H);
 };
 const body=()=>{
  k.box(0,.62,-.3,1.3,.26,6.6,M.dark);
  stretched(k,g,{wide:1.22,tall:1.24,wheel:fore,nose:e-.018,back:b-.1},{c,open:hit===3,broken:!!hit||worn,worn,side,roof:M.cream,hinge:-1});
  // Chromed pump panel, then lockers with roller doors and a hose bed.
  g.along(g.roll([[a,1.17,.72,2.2,.2],[b-.45,1.17,.72,2.2,.2]],.12,undefined,true),c);
  g.along([[b-.44,1.14,.72,2.12,.14],[b+.02,1.14,.72,2.12,.14]],M.steel);
  for(const s of sides){
   g.well(s,1.13,r,rear,.6);g.fender(s,X-.17,r,rear,.6,.165,.13,-.02,PI*1.01,c);
   if(mid)k.rod([s*1.19,1.06,a+.1],[s*1.19,1.06,b-.5],.03,M.brass,near?6:4);
   for(const [z,w,y,h] of [[-3.32,.66,1.62,.9],[-2.35,1.0,1.76,.62],[-1.1,1.1,1.5,1.04],[-.1,.66,1.5,1.04]]){
    k.box(s*1.165,y,z,.04,h,w,M.steel,near?.015:0);
    if(near)for(let i=0;i<7;i++)k.box(s*1.19,y+(i/6-.5)*(h-.12),z,.015,.02,w-.08,M.iron);
    if(mid)k.box(s*1.195,y-h/2+.05,z,.025,.05,.2,M.brass);
   }
   // Gauges and outlets.
   const z=b-.22;
   if(mid)for(const [y,d,q,col] of [[1.8,-.1,.07,M.cream],[1.8,.1,.07,M.cream],[1.5,0,.1,M.brass],[1.15,-.06,.12,M.red]]){k.cyl(s*1.15,y,z+d,q,.06,col,near?12:7,0,0,H);if(near)k.ring(s*1.185,y,z+d,q,.016,M.chrome,12,4,0,H)}
   k.rod([s*1.06,2.34,a+.15],[s*1.06,2.34,b-.05],.035,M.chrome,near?8:4);
   if(near)for(let i=0;i<4;i++)k.rod([s*1.06,2.14,a+.3+i*1.35],[s*1.06,2.34,a+.3+i*1.35],.025,M.chrome,5);
   k.box(s*1.0,.58,a-.02,.3,.07,.1,M.steel);
   if(mid){k.cyl(s*.98,1.0,a-.02,.09,.06,M.red,near?12:7,H);k.cyl(s*.98,1.3,a-.02,.07,.06,M.amber,near?10:6,H)}
   // Hose reels at the back.
   k.cyl(s*.42,1.5,a-.04,.34,.1,c,near?16:mid?9:6,H);
   if(mid){k.ring(s*.42,1.5,a-.1,.25,.055,'#d9a35a',near?18:9,near?6:4);if(near)k.ring(s*.42,1.5,a-.1,.15,.045,'#c98a45',16,6);k.cyl(s*.42,1.5,a-.1,.08,.1,M.chrome,near?10:6,H)}
  }
  k.box(0,2.2,-1.6,1.7,.06,3.7,M.iron);
  // Folded hose under the ladder.
  if(near)for(let i=-4;i<=4;i++)k.box(i*.17,2.27,-2.3,.14,.12,2.1,i%2?'#e9d3a0':'#d5b67b',.03);else k.box(0,2.26,-2.3,1.5,.12,2.1,'#dfc38b');
  const y=2.62,z0=-3.6,z1=2.0;
  for(const s of sides){k.box(s*.36,y,(z0+z1)/2,.07,.13,z1-z0,M.steel,near?.02:0);if(mid){k.box(s*.56,2.42,-.55,.1,.5,.14,M.iron);k.box(s*.56,2.42,-3.2,.1,.5,.14,M.iron)}}
  const rungs=near?16:mid?12:5;for(let i=0;i<rungs;i++)k.rod([-.36,y,z0+.2+i*(z1-z0-.4)/(rungs-1)],[.36,y,z0+.2+i*(z1-z0-.4)/(rungs-1)],.03,'#eef0e2',near?6:4);
  g.bumper(.55,a-.08,1.16,.2,.12,.08,M.chrome,{back:true});
  beacon(k,g,.58,2.72,1.28,.12);beacon(k,g,-.58,2.72,1.28,.12);
  // A crash tears the bell off.
  if(mid){if(hit!==1){k.ball(.86,1.98,2.95,.12,.11,.12,M.brass,near?12:7);if(near){k.cyl(.86,1.88,2.95,.14,.03,M.brass,12);k.rod([.86,1.6,2.95],[.86,1.9,2.95],.03,M.chrome,5)}}
   for(const s of sides)k.cyl(s*.24,2.74,1.66,.09,.24,M.chrome,near?10:6,H,0,0,.06)}
  if(worn)g.blister(.5,2.21,-.1,.2);
 };
 if(hit===1)k.warp(crush({from:1.9,to:e-.005,depth:.72,side,wide:X,drop:.2,tent:.35,top:1.75}),body,mid?.5:0);
 else if(hit===2)k.warp(crush({from:-1.9,to:-e+.005,depth:.65,side,wide:X,drop:.2,tent:.1,top:2.2}),body,mid?.7:0);
 else body();
 wheels();
}

// A rounded town coach. Its windows wrap right round both ends.
export function bus(k,lod,v,type,hit,{paint,roofPaint=M.cream,wreck=false}={}){
 const g=coach(k,lod),{near,mid}=g,c=paint||paints.transitBus[v],lo=tint(c,-.28),hi=tint(c,.22),worn=v===3,side=wreck?1:v%2?1:-1,nc=near?.03:0;
 const fore=2.92,rear=-2.85,r=.52,X=1.275,R=.55,f=4.56,cream=worn?'#dcc7a0':M.cream,broken=!!hit||worn;
 const wheels=()=>{
  for(const s of sides){
   g.wheel(s,1.02,wreck?fore-.25:fore,r,.38,{hub:c,rim:M.chrome,flat:(hit===1||hit===3)&&s===side,bent:hit===1&&s===side?.24:0});
   g.wheel(s,1.02,rear,r,.38,{hub:c,rim:M.chrome,flat:hit===2&&s===side});
  }
  if(mid)for(const z of [fore,rear])k.cyl(0,r,z,.09,1.8,M.dark,7,0,0,H);
 };
 const body=()=>{
  k.box(0,.52,0,1.5,.24,8.4,M.dark);
  g.upward([[.4,1.13,-f+.1,f-.1,R],[.56,1.2,-f+.02,f-.02,R],[1.44,1.215,-f,f,R],[1.5,1.2,-f+.02,f-.02,R]],c,[1,0]);
  g.upward([[1.49,1.195,-f+.03,f-.03,R],[2.5,1.16,-f+.12,f-.2,R]],cream,[0,0]);
  g.upward([[2.48,1.19,-f+.09,f-.17,R],[2.56,1.2,-f+.08,f-.15,R],...(mid?[[2.72,1.14,-f+.17,f-.24,R],[2.84,.98,-f+.36,f-.45,R],[2.9,.74,-f+.64,f-.75,R]]:[[2.78,1.05,-f+.3,f-.36,R]]),[2.92,.3,-f+1.2,f-1.3,.2]],roofPaint);
  const ring=(y,d,rad,col)=>{if(!mid)return;const q=[],n=near?5:2,u=1.215+d,z=f+d;for(let j=0;j<4;j++)for(let i=0;i<=n;i++){const a=(j+i/n)*H;q.push([(j===0||j===3?1:-1)*(u-R)+R*cos(a),y,(j<2?1:-1)*(z-R)+R*sin(a)])}q.push(q[0]);g.path(q,rad,col,near?6:4)};
  ring(1.5,.0,.03,M.chrome);ring(.94,.0,.022,cream);
  // Framed windows: w is the distance from the middle line at height y.
  const lowY=1.62,highY=2.4,wide=y=>1.195-(y-1.49)*.035,nose=(y,t)=>t>0?f-.03-(y-1.49)*.168:-(f-.03-(y-1.49)*.09);
  const glass={r:.11,width:.035,frame:M.dark,glass:broken?'#2b464f':M.glass,sheen:!broken,lift:hit&&hit<3?.055:.014};
  const doors=[1.28,-.76],count=7,step=1.02;
  for(const s of sides)for(let i=0;i<count;i++){
   const z=3.35-i*step-.03;
   if(s>0&&doors.some(d=>Math.abs(d-z)<.5))continue;
   const q=[[lowY,z+.43],[lowY,z-.43],[highY,z-.43],[highY,z+.43]].map(([y,a])=>[s*wide(y),y,a]);
   g.pane(s>0?q:[q[1],q[0],q[3],q[2]],{...glass,broken:broken&&(i*3+v+(s>0?1:0))%4===0||wreck&&i<3});
  }
  for(const t of sides){
   // Middle panes and two narrow ones round each corner.
   for(const s of sides){
    const q=[[s*.03,lowY],[s*.63,lowY],[s*.6,highY],[s*.03,highY]].map(([x,y])=>[x,y,nose(y,t)]);
    g.pane(s*t>0?q:[q[1],q[0],q[3],q[2]],{...glass,broken:broken&&(hit===1&&t>0||hit===2&&t<0||s===side&&t>0)});
    for(const i of [0,1]){
     const at=(a,y)=>{const z=nose(y,t),w=wide(y);return [s*(w-R+R*cos(a)),y,z-t*(R-R*sin(a))]};
     const p=H-i*H/2-.05,o=H-(i+1)*H/2+.05,cq=[at(p,lowY+.02),at(o,lowY+.02),at(o,highY-.02),at(p,highY-.02)];
     g.pane(s*t>0?cq:[cq[1],cq[0],cq[3],cq[2]],{...glass,r:.05,lift:near?.03:.02,sheen:false});
    }
   }
  }
  for(const d of doors){
   // Folding doors with tall panes and a step.
   k.box(1.212,1.42,d,.064,1.86,1.04,c,near?.015:0);
   for(const t of sides)g.pane([[1.243,.78,d+t*.25+.22],[1.243,.78,d+t*.25-.22],[1.24,2.28,d+t*.25-.22],[1.24,2.28,d+t*.25+.22]],{...glass,r:.08,lift:.01,broken:false});
   if(mid){k.box(1.19,.46,d,.14,.07,1.1,M.steel);k.rod([1.258,1.1,d],[1.258,1.9,d],.014,M.chrome,4)}
  }
  for(const s of sides){
   for(const z of [fore,rear]){g.well(s,1.16,r,z,.6);g.fender(s,X-.12,r,z,.58,.115,.1,-.02,PI*1.01,c)}
   if(mid)for(const z of [-1.9,-.3,.9])if(s<0||z<-1.5){k.box(s*1.215,1.2,z,.03,.34,.7,hi,near?.012:0);if(near)k.box(s*1.235,1.28,z,.02,.03,.14,M.chrome)}
   g.lamp(s*.78,1.08,f-.03,.15);
   if(mid){k.cyl(s*.78,.78,f-.04,.07,.06,M.amber,near?10:6,H);for(const [y,q] of [[1.12,M.red],[.88,M.amber]])k.cyl(s*.86,y,-f+.06,.085,.1,q,near?12:7,H)}
   g.mirror(s,[s*1.15,2.15,f-.45],[s*1.2,1.98,f-.18]);
  }
  // Ribbed nose badge, destination sign and engine louvres.
  k.box(0,1.12,f-.02,.9,.4,.08,lo,near?.03:0);
  if(mid)for(let i=-2;i<=2;i++)k.rod([-.42+Math.abs(i)*.05,1.12+i*.075,f+.025],[.42-Math.abs(i)*.05,1.12+i*.075,f+.025],.016,M.chrome,near?5:4);
  k.box(0,2.6,f-.2,1.1,.25,.14,M.well,near?.04:0);if(mid){k.box(0,2.6,f-.122,.94,.15,.02,'#ffe9a8');if(near)for(let i=-3;i<=3;i++)k.box(i*.12,2.6,f-.108,.07,.09-.02*(i%2),.01,M.dark)}
  k.box(0,1.08,-f+.0,1.24,.5,.06,lo,near?.02:0);if(mid)for(let i=0;i<4;i++)k.box(0,.92+i*.1,-f-.03,1.1,.035,.03,M.dark);
  g.bumper(.5,4.62,1.16,.2,.1,.26,M.steel);g.bumper(.5,-4.62,1.16,.2,.1,.26,M.steel,{back:true});
  // Rounded vents along the roof.
  for(const z of [-2.5,-.7]){
   g.along(g.roll(g.roll([[z-.5,.5,2.84,3.08,.11],[z+.5,.5,2.84,3.08,.11]],.12),.12,undefined,true),c);
   if(mid)k.cyl(0,3.09,z,.34,.05,M.iron,near?16:9);
   if(near){k.cyl(0,3.12,z,.1,.04,M.steel,10);for(let i=0;i<6;i++){const a=i*PI/3;k.beam([.1*cos(a),3.125,z+.1*sin(a)],[.33*cos(a),3.125,z+.33*sin(a)],.05,.012,M.steel)}}
  }
  if(hit===3)bay(k,g,0,2.93,1.3,.9,.9,roofPaint);else{k.box(0,2.94,1.3,.84,.08,.84,hi,near?.03:0);if(near)k.box(0,2.99,1.3,.2,.03,.05,M.dark)}
  if(near)for(const s of sides)k.rod([s*.72,2.9,-3.6],[s*.72,2.9,3.2],.02,tint(roofPaint,-.2),5);
  if(worn&&!hit)g.blister(.2,2.95,2.6,.3);
 };
 if(wreck){
  // Nose folded back to the front axle and the roof peeled up over it.
  const fold=crush({from:1.3,to:4.69,depth:1.25,side:1,wide:1.35,drop:.35,tent:.3,top:2.9});
  k.warp((x,y,z)=>{const q=fold(x,y,z),u=max(0,min(1,(z-1.1)/2.2)),h=max(0,y-1.5);return [max(-1.35,min(1.35,q[0]+.12*u*sin(y*2.1))),max(.02,q[1]-h*u*(.16+.2*x)+h*.2*sin(z*3.3)*u),max(-4.545,min(4.545,q[2]+.14+.1*u*h))]},body,near?.42:mid?.6:1.1);
  if(near)for(const [x,z,q] of [[-1.05,3.9,.2],[.7,4.2,.14],[.2,4.3,.1]])k.box(x,.03,z,q,.05,q*1.3,z>4?M.glass:c,0,0,x*2);
 }else if(hit===1)k.warp(crush({from:2.5,to:4.695,depth:.75,side,wide:X,drop:.25,tent:.2,top:2.8}),body,mid?.6:0);
 else if(hit===2)k.warp(crush({from:-2.5,to:-4.695,depth:.75,side,wide:X,drop:.25,tent:.2,top:2.8}),body,mid?.6:0);
 else body();
 if(wreck)k.group(0,0,.14,0,0,0,wheels);else wheels();
}
export const coachModels={deliveryVan:van,ambulance:van,fireEngine,transitBus:bus};
export const busModels={rammedBus:(k,lod=0)=>bus(k,lod,0,'rammedBus',1,{paint:'#f49c20',wreck:true})};
