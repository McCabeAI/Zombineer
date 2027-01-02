import {coach,metal as M,sides,tint} from './coachwork.js';
// Crawlers and lifts. Blade, tracks and bucket keep the positions that the
// soil and the physics use.
const {PI,sin,cos,asin}=Math,H=PI/2;
const works=['#f0a829','#e97a2c','#d8b04c','#b97c36'];
// A lidded bay left open over the working parts.
export function bay(k,g,x,y,z,w,d,c,tilt=1.1){
 const {near,mid}=g;
 k.box(x,y,z,w,.05,d,M.well);
 if(mid){k.box(x-w*.12,y+.07,z,w*.44,.14,d*.66,M.iron,near?.03:0);k.cyl(x+w*.28,y+.1,z,w*.12,.16,M.hub,near?9:6)}
 if(near)for(let i=-1;i<=1;i++)k.cyl(x-w*.12,y+.15,z+i*d*.2,.06,.05,M.brass,7);
 k.group(x,y+.03,z-d/2,-tilt,0,0,()=>{
  k.box(0,0,d/2,w+.04,.06,d,c,near?.025:0);
  if(mid)k.box(0,-.04,d/2,w*.84,.02,d*.8,tint(c,-.3));
 });
 if(near)k.rod([x+w*.44,y,z+d*.3],[x+w*.44,y+d*.66,z-d*.2],.018,M.chrome,4);
}
// Rounded cab with framed windows on every side. [half width, back, front] at
// the sill and at the roof.
export function cab(k,g,x,y0,y1,low,high,c,{broken=false,roof=c,skirt=.3,side=1}={}){
 const {near,mid}=g,[u,a,b]=low,[U,A,B]=high,glass={glass:broken?'#2b464f':M.glass,r:.11,frame:M.dark,width:.045};
 k.group(x,0,0,0,0,0,()=>{
  g.upward([[y0-skirt,u+.02,a-.02,b+.02,.12],[y0-.03,u+.03,a-.03,b+.03,.14],[y0,u,a,b,.14],[y1,U,A,B,.14]],c,[1,0]);
  // The roof overhangs like a cap and carries its own lamps.
  g.upward([[y1-.03,U+.1,A-.1,B+.14,.18],[y1+.05,U+.13,A-.13,B+.17,.2],...(mid?[[y1+.13,U+.07,A-.07,B+.11,.2],[y1+.18,U-.08,A+.08,B-.06,.18]]:[]),[y1+.2,U*.5,A*.6+B*.4,A*.3+B*.7,.1]],roof);
  const at=(v,lo,hi)=>lo+(hi-lo)*v,lo=.1,hi=.92,y=v=>at(v,y0,y1);
  const front=at(lo,b,B),top=at(hi,b,B),back=at(lo,a,A),backTop=at(hi,a,A),wl=at(lo,u,U),wh=at(hi,u,U);
  g.pane([[-wl+.13,y(lo),front],[wl-.13,y(lo),front],[wh-.13,y(hi),top],[-wh+.13,y(hi),top]],{...glass,broken});
  g.pane([[wl-.16,y(lo+.1),back],[-wl+.16,y(lo+.1),back],[-wh+.16,y(hi),backTop],[wh-.16,y(hi),backTop]],glass);
  for(const s of sides){
   const q=[[wl,y(lo),front-.13],[wl,y(lo),back+.13],[wh,y(hi),backTop+.13],[wh,y(hi),top-.13]].map(([p,r,t])=>[s*p,r,t]);
   g.pane(s>0?q:[q[1],q[0],q[3],q[2]],{...glass,broken:broken&&s===side});
   g.handle(s,wl+.05,y(lo)-.1,back+.3,.16);
   if(mid)g.lamp(s*(U-.12),y1+.08,B+.17,.07);
   if(near){
    k.rod([s*(wl+.09),y(lo)-.1,front-.02],[s*(wh+.1),y(.8),top+.02],.02,M.iron,5);
    for(const z of [A+.06,B-.06])g.bolt(s*(U-.02),y1+.15,z,.03,tint(roof,-.3));
   }
  }
  if(near)k.rod([-.1,y(lo)+.03,front+.03],[.22,y(.5),at(.5,b,B)+.035],.012,M.well,4);
 });
}

// raise lifts the cutting edge that many metres. The arms swing it from
// their pins on the track frames and the rams follow.
export const bladePin=[.51,-.81];
export function bulldozer(k,lod,v,damage,type,raise=0){
 const g=coach(k,lod),{near,mid}=g,c=works[v],hi=tint(c,.25),lo=tint(c,-.28),worn=v===3;
 for(const s of sides)g.track(s,1.01,-.65,3.99,.98,.62,c);
 k.box(0,.62,-.65,1.5,.5,3.1,M.dark);
 // Belly, rear fuel tank and the long rounded hood.
 g.along(g.roll(g.roll([[-2.2,.68,.7,1.5,.16],[1.3,.66,.7,1.5,.16]],.1),.1,near?3:1,true),c);
 for(const s of sides){
  // Flat guards over the tracks with a rolled outer edge.
  k.box(s*1.0,1.16,-.95,.7,.07,2.7,c,near?.03:0);
  if(mid)k.rod([s*1.34,1.16,-2.28],[s*1.34,1.16,.38],.045,hi,near?7:5);
  if(near){k.box(s*1.0,1.21,-.2,.5,.02,.9,M.iron);for(let i=0;i<6;i++)k.box(s*1.0,1.225,-.55+i*.14,.46,.02,.04,M.steel);for(let i=0;i<4;i++)g.bolt(s*1.0,1.2,-2.1+i*.3,.028)}
 }
 const lid=damage?1.98:2.14;
 g.along(g.roll([[-.3,.66,1.2,lid,.26,.05],[.7,.63,1.2,lid,.26,.05],[1.28,.58,1.16,lid-.03,.25,.05]],.12),c);
 g.grille(1.24,2.0,1.405,.42,{bars:6,c:near?hi:M.chrome});
 for(const s of sides){
  if(mid)k.box(s*.645,1.62,.45,.03,.5,1.25,lo,near?.012:0);
  g.louvers(s,.665,1.62,.42,.38,.95,6,c);
  g.lamp(s*.57,1.98,1.36,.1);
  if(near)for(const z of [-.12,1.05])for(const y of [1.42,1.84])g.bolt(s*.665,y,z,.028);
 }
 if(near){for(const z of [0,.55,1.1])k.box(0,lid+.035,z,.84,.03,.045,lo);}
 // Air cleaner and exhaust.
 if(!damage){
  g.stack(.34,lid-.05,.72,.86);
  if(mid){k.cyl(-.34,lid+.16,.5,.07,.4,M.iron,near?9:5);k.cyl(-.34,lid+.4,.5,.16,.17,hi,near?12:7,0,0,0,.11);if(near)k.ball(-.34,lid+.49,.5,.11,.05,.11,M.glass,8)}
 }else{bay(k,g,0,lid+.03,.62,.98,1.1,c);if(mid)k.rod([.55,1.2,1.1],[.72,.75,1.3],.05,M.dark,6)}
 cab(k,g,0,1.72,2.86,[.8,-1.98,-.36],[.72,-1.9,-.5],c,{broken:!!damage||worn,roof:tint(c,.1),skirt:.5,side:v%2?1:-1});
 // Fuel tank, ladder and winch at the back.
 k.cyl(0,1.68,-2.2,.3,1.3,c,near?16:mid?9:6,0,0,H);
 if(mid)for(const s of sides){k.cyl(s*.42,1.68,-2.2,.315,.07,M.dark,near?16:9,0,0,H);k.cyl(s*.66,1.68,-2.2,.2,.05,lo,near?12:7,0,0,H)}
 if(near){k.cyl(.1,1.99,-2.2,.07,.07,M.brass,8);for(const y of [1.2,1.45])k.rod([-.25,y,-2.5],[.25,y,-2.5],.025,M.steel,5);for(const s of sides)k.rod([s*.25,1.05,-2.45],[s*.25,1.7,-2.5],.025,M.steel,5)}
 k.box(0,.78,-2.5,.5,.24,.44,M.iron,near?.05:0);
 if(mid){k.cyl(0,.9,-2.72,.07,.24,M.brass,near?8:5);for(const s of sides)k.box(s*.56,1.36,-2.34,.16,.12,.05,M.red,near?.02:0)}
 if(worn)g.blister(-.2,lid+.03,.1,.16);

 const [py,pz]=bladePin,swing=asin(raise/(2.45-pz)),cs=cos(swing),sn=sin(swing);
 for(const s of sides){
  if(mid)k.cyl(s*1.42,py,pz,.19,.2,M.dark,near?12:7,0,0,H);
  const y=1.02-py,z=2.16-pz,top=[s*.78,1.82,.84],end=[s*.95,py+y*cs+z*sn,pz+z*cs-y*sn];
  if(mid){g.ram(top,end,.095,c,.64);k.beam([s*.6,1.74,.84],[s*.86,1.84,.84],.18,.24,lo)}
 }
 k.group(0,py,pz,-swing,0,0,()=>{
  const Y=y=>y-py,Z=z=>z-pz;
  for(const s of sides){
   k.beam([s*1.5,0,0],[s*1.5,.05,Z(2.12)],.19,.24,c);
   if(near){k.beam([s*1.5,.135,.15],[s*1.5,.18,Z(2.05)],.12,.03,hi);k.cyl(s*1.5,0,0,.13,.26,M.steel,10,0,0,H);k.cyl(s*1.5,0,0,.06,.3,M.dark,6,0,0,H)}
   if(mid)k.beam([s*1.45,.06,Z(1.15)],[s*1.2,Y(1.1),Z(2.12)],.1,.1,lo);
   // Thick end plates hold the curl of the blade.
   k.box(s*1.72,Y(.83),Z(2.37),.11,1.32,.56,c,near?.05:0);
   if(near)for(const y of [.45,.8,1.15])k.cyl(s*1.785,Y(y),Z(2.37),.04,.03,M.steel,6,0,0,H);
  }
  // The curved face is one sheet, front and back.
  const face=[[.2,2.44],[.4,2.33],[.62,2.265],[.85,2.25],[1.08,2.285],[1.28,2.37],[1.43,2.5]],profile=near?face:mid?face.filter((_,i)=>i%2===0):[face[0],face[3],face[6]];
  const sheet=(d,out)=>k.skin(profile.map(([y,z])=>[-1.69,0,1.69].map(x=>[x,Y(y),Z(z+d)])),d?c:M.steel,{out});
  sheet(0,[0,Y(.9),9]);sheet(-.1,[0,Y(.9),-9]);
  k.rod([-1.74,Y(1.45),Z(2.47)],[1.74,Y(1.45),Z(2.47)],.075,hi,near?10:5);
  k.box(0,Y(.19),Z(2.45),3.5,.24,.1,M.iron,0,.3);
  if(mid){
   for(const y of [.58,1.16])k.box(0,Y(y),Z(2.13),3.3,.16,.15,lo,near?.03:0);
   for(const x of [-1,-.34,.34,1])k.box(x,Y(.86),Z(2.12),.1,.9,.16,c);
  }
  if(near){
   for(let j=-6;j<=6;j++)k.cyl(j*.26,Y(.235),Z(2.495),.032,.05,M.chrome,6,H+.3);
   // Paint survives at the top, dirt polishes the rest.
   for(const s of sides)k.box(s*1.25,Y(1.24),Z(2.37),.62,.16,.03,c,0,.45);
  }
 });
}

// Parked machine. Boom, arm and bucket sit on the centre plane x = .46.
export function excavator(k,lod,v,damage){
 const g=coach(k,lod),{near,mid}=g,c=works[v],hi=tint(c,.25),lo=tint(c,-.28),worn=v===3;
 for(const s of sides)g.track(s,1.08,-1.48,3.9,.94,.66,M.iron);
 k.box(0,.55,-1.48,1.7,.4,1.9,M.dark);
 k.cyl(0,.9,-1.48,.95,.3,M.iron,near?20:mid?12:7);
 if(near)for(let i=0;i<14;i++)g.bolt(.97*cos(i*PI/7),.98,-1.48+.97*sin(i*PI/7),.035);
 // Turntable house with a fat rounded counterweight.
 g.upward([[1.08,1.27,-3.3,.2,.3],[1.16,1.34,-3.38,.26,.32],[1.42,1.34,-3.38,.26,.32],[1.5,1.28,-3.34,.2,.3]],c);
 const lid=damage?2.1:2.3;
 g.upward([[1.48,1.28,-3.34,-1.5,.34],[lid-.14,1.27,-3.34,-1.5,.36],[lid-.03,1.2,-3.27,-1.56,.34],[lid,1.05,-3.12,-1.7,.28]],c);
 if(mid){k.box(0,1.46,-3.35,2.0,.12,.1,lo,near?.03:0);k.box(0,1.95,-3.33,1.5,.34,.06,hi,near?.025:0)}
 if(near)for(let i=-3;i<=3;i++)k.box(i*.2,1.95,-3.37,.1,.3,.02,M.dark,0,0,0,.5);
 for(const s of sides){
  g.louvers(s,1.27,1.75,-2.2,.3,.8,5,lo);
  if(mid)k.box(s*.9,1.33,-3.37,.18,.1,.05,M.red,near?.02:0);
  if(near){g.handle(s,1.28,1.75,-2.8,.2);for(const z of [-2.95,-1.72])g.bolt(s*1.265,1.9,z,.03)}
 }
 if(damage)bay(k,g,-.3,lid+.01,-2.5,1.3,1.0,c);
 else{g.stack(.75,lid-.06,-2.75,.55);if(near)for(let i=0;i<5;i++)k.box(-.3,lid+.01,-2.9+i*.17,.9,.03,.07,M.dark);if(worn)g.blister(.1,lid+.01,-2.2,.2)}
 cab(k,g,-.78,1.72,3.0,[.5,-1.42,.18],[.45,-1.34,-.02],M.iron,{broken:!!damage||worn,roof:tint(c,.1),skirt:.3,side:-1});
 if(mid)k.box(.98,1.68,-.72,.56,.42,1.5,c,near?.12:0);
 if(near){k.rod([1.26,1.9,-1.3],[1.26,2.25,-1.3],.022,M.steel,5);k.rod([1.26,2.25,-1.3],[1.26,2.25,-.1],.022,M.steel,5);k.rod([1.26,2.25,-.1],[1.26,1.9,-.1],.022,M.steel,5)}
 // Boom with a bent back, arm and bucket, each pinned to the next.
 const x=.34,a=[1.72,-.62],b=[3.55,.42],p=[4.1,1.1],t=[4.36,2.1],q=[1.13,3.0];
 const limb=(list,wide,col)=>g.closed(list.map(([y,z,h,ny,nz])=>g.ring(h,-wide,wide,.06,(u,r)=>[x+r,y+u*ny,z+u*nz])),col);
 limb([[1.55,-.72,.2,-.5,.87],[1.95,-.48,.27,-.5,.87],[3.3,.24,.36,-.55,.83],[3.95,.86,.34,.72,.1],[4.3,1.6,.28,.97,-.22],[4.4,2.3,.17,.97,-.2]],.19,c);
 limb([[4.62,1.9,.14,.35,.94],[4.3,2.14,.27,.3,.95],[3.2,2.42,.22,.27,.96],[1.06,3.02,.14,.27,.96]],.15,c);
 for(const [y,z,r,w] of [[a[0]+.05,a[1]-.02,.2,.56],[4.34,2.08,.2,.5],[q[0],q[1]-.0,.13,.44]])if(mid)g.pin(x,y,z,r,w,hi);
 if(mid){
  for(const s of sides)g.ram([x+s*.27,1.5,.06],[x+s*.27,3.34,.5],.075,M.iron);
  g.ram([x,4.33,.66],[x,4.72,1.82],.085,c);
  g.ram([x,4.02,2.56],[x,1.75,3.14],.07,M.iron);
 }
 if(near){
  for(const s of sides){g.path([[x+s*.1,2.1,-.72],[x+s*.1,3.5,0],[x+s*.1,4.3,.75],[x+s*.1,4.62,1.5]],.024,M.dark,5)}
  k.cyl(x-.24,3.1,.3,.07,.08,M.chrome,8,H);k.cyl(x-.24,3.1,.345,.055,.02,M.lamp,8,H);
 }
 bucket(k,g,x,.62,3.05,lo);
}
// A curled bucket open toward the cab. y, z is the middle of its mouth.
function bucket(k,g,x,y,z){
 const {near,mid}=g,w=.56;
 const curve=[[.5,-.28],[.5,.1],[.34,.36],[.04,.48],[-.28,.4],[-.48,.14],[-.5,-.3]],list=near?curve:mid?curve.filter((_,i)=>i%2===0):[curve[0],curve[3],curve[6]];
 k.group(x,y,z,0,0,0,()=>{
  k.skin(list.map(([a,b])=>[-w,w].map(u=>[u,a,b])),M.iron,{out:[0,0,5]});
  k.skin(list.map(([a,b])=>[-w,w].map(u=>[u,a*.88,b*.86-.03])),M.dark,{out:[0,0,-5]});
  for(const s of sides)k.skin([list.map(([a,b])=>[s*w,a,b]),list.map(()=>[s*w,0,-.2])],M.iron,{out:[s*5,0,0]});
  if(!mid)return;
  for(const s of sides){k.box(s*w,.02,-.27,.07,.9,.1,M.steel,near?.02:0);k.box(s*.2,.55,.06,.08,.24,.4,M.iron,near?.02:0)}
  for(let j=-2;j<=2;j++)k.box(j*.25,-.52,-.4,.13,.1,.3,M.chrome,0,.1);
 });
}

export function forklift(k,lod,v,damage){
 const g=coach(k,lod),{near,mid}=g,c=works[v],hi=tint(c,.25),lo=tint(c,-.28),nc=near?.03:0,side=v%2?1:-1;
 for(const s of sides){
  g.wheel(s,.62,-1.3,.33,.25,{hub:lo,flat:damage&&s===side});
  g.wheel(s,.64,.16,.4,.3,{hub:lo});
  g.fender(s,.64,.4,.16,.45,.17,.09,.1,PI*1.05,c);
 }
 g.along([[-1.5,.5,.3,.84,.12],[.35,.48,.3,.84,.12]],c);
 // Rounded counterweight.
 g.upward([[.36,.56,-1.84,-.95,.3],[.5,.62,-1.9,-.95,.34],[1.0,.62,-1.9,-.95,.34],[damage?1.1:1.2,.55,-1.83,-1.0,.3],...(damage?[]:[[1.25,.44,-1.7,-1.08,.2]])],c);
 if(mid){k.box(0,.66,-1.9,.86,.3,.03,lo,nc);for(const s of sides)k.cyl(s*.46,.98,-1.87,.07,.06,M.red,near?10:6,H)}
 if(near){for(let i=-2;i<=2;i++)k.box(i*.15,.66,-1.915,.06,.24,.02,M.dark);k.cyl(0,.42,-1.89,.06,.1,M.steel,8,H)}
 if(damage)bay(k,g,0,1.12,-1.42,.8,.62,c);
 // Seat, wheel and levers inside the cage.
 k.box(0,.96,-.62,.54,.16,.5,M.soot,near?.06:0);k.box(0,1.24,-.86,.5,.5,.14,M.soot,near?.06:0,-.15);
 if(mid){k.rod([0,.8,.16],[0,1.3,-.1],.035,M.dark,5);k.ring(0,1.3,-.1,.16,.025,M.dark,near?14:8,4,H-.4);k.box(0,.95,.26,.9,.4,.1,c,nc)}
 if(near)for(let i=0;i<3;i++){k.rod([.24+i*.08,1.1,.2],[.24+i*.08,1.3,.14],.012,M.steel,4);k.ball(.24+i*.08,1.31,.14,.03,.03,.03,M.red,5)}
 for(const s of sides){
  g.path([[s*.56,.84,-1.2],[s*.56,2.08,-1.12],[s*.56,2.2,-1.0],[s*.56,2.2,.05],[s*.56,2.08,.18],[s*.56,.84,.34]],.045,M.iron,near?8:5);
  g.lamp(s*.5,2.1,.26,.075);
 }
 g.along([[-1.05,.58,2.2,2.27,.03],[.1,.58,2.2,2.27,.03]],hi);
 if(mid)for(let i=0;i<4;i++)k.box(0,2.285,-.95+i*.3,1.0,.03,.09,lo);
 if(near){k.cyl(-.3,2.36,-.9,.07,.12,M.amber,9);k.cyl(0,1.34,-1.42,.17,.8,M.cream,12,0,0,H)}
 // Mast: two channels, chains, ram, carriage and forks.
 for(const s of sides){
  k.box(s*.42,1.34,.58,.1,2.5,.16,M.dark);
  if(mid)k.box(s*.3,1.3,.6,.07,2.3,.1,M.iron);
  if(near)k.rod([s*.13,.5,.66],[s*.13,2.48,.66],.018,M.steel,4);
  k.box(s*.34,.15,1.28,.14,.07,1.3,M.steel,0,.02);k.box(s*.34,.6,.72,.14,.95,.07,M.steel);
 }
 for(const y of [.3,1.5,2.56])k.box(0,y,.56,.94,.12,.12,M.dark);
 if(mid){k.cyl(0,1.2,.56,.07,1.7,M.iron,near?10:6);k.cyl(0,2.2,.56,.04,.6,M.chrome,near?8:5);for(const y of [.5,1.0])k.box(0,y,.67,1.3,.1,.06,M.iron,near?.02:0)}
 if(near)for(let i=-3;i<=3;i++)k.rod([i*.18,1.02,.67],[i*.18,1.55,.67],.016,M.iron,4);
 if(near)k.rod([-.56,1.55,.67],[.56,1.55,.67],.02,M.iron,5);
}
