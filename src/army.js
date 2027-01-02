import {coach,crush,metal as M,sides,tint} from './coachwork.js';
import {stretched} from './trucks.js';
import {bay} from './plant.js';
// Army vehicles, and what is left of the ones that burned. The canvas truck
// follows the covered truck in the town.
const {PI,sin,cos,max,min,abs}=Math,H=PI/2;
export const serviceSizes={battleTank:[3.6,8],humvee:[2.4,4.9],jeep:[2,4.1],armyTruck:[2.7,7.4],armoredCarrier:[2.9,6.6]};
export const wreckSizes={tankWreck:[3.6,8],humveeWreck:[2.4,4.9],thrownTurret:[3,6.4]};
const drab=[['#88934e','#b5b77d'],['#cba066','#ecd09a'],['#64808a','#93a8ad'],['#7d7250','#a3905f']];
const scorched=['#6b6547','#7d6445','#5d6468','#6c4634'];
const stone='#3a3533';

function kit(k,lod,v,damage=0,{paint,burnt=false}={}){
 const g=coach(k,lod),c=paint||(burnt?scorched[v]:drab[v][0]),light=paint?M.cream:burnt?tint(c,.1):drab[v][1];
 const {near,mid}=g,lo=tint(c,-.28),hi=tint(c,.2),nc=near?.03:0,worn=v===3||burnt;
 // A white star inside a broken ring, flat on a roof or a hood.
 const star=(x,y,z,r)=>{
  if(!mid||worn)return;
  for(let i=0;i<5;i++){
   const a=i*.4*PI,at=(q,b)=>[x+r*q*sin(b),y,z+r*q*cos(b)];
   k.tri(at(.42,a-.2*PI),at(1,a),at(.42,a+.2*PI),M.cream);k.tri([x,y,z],at(.42,a-.2*PI),at(.42,a+.2*PI),M.cream);
  }
 };
 const hatch=(x,y,z,r,open=false)=>{
  k.cyl(x,y+.03,z,r,.09,lo,near?16:mid?10:6);
  if(!mid)return;
  if(open){
   k.cyl(x,y+.08,z,r*.84,.02,M.well,near?16:10);
   k.cyl(x,y+r*.9,z-r*1.02,r*.92,.07,c,near?16:10,H-.25);if(near)k.cyl(x,y+r*.9,z-r*1.02+.05,r*.7,.05,lo,14,H-.25);
  }else{
   k.cyl(x,y+.1,z,r*.9,.07,c,near?16:10,0,0,0,r*.78);if(near)k.beam([x-r*.3,y+.17,z],[x+r*.3,y+.17,z],.05,.05,lo);
  }
  if(near)for(let i=0;i<8;i++){const a=(i+.5)*PI/4;g.bolt(x+r*.94*cos(a),y+.08,z+r*.94*sin(a),.022,lo)}
 };
 const jerry=(x,y,z,s=1)=>{if(mid){k.box(x,y,z,.15,.42,.32,lo,near?.035:0);if(near){k.rod([x,y+.23,z-.09],[x,y+.23,z+.09],.018,lo,5);k.cyl(x,y+.22,z+.12,.03,.05,M.brass,7);k.beam([x+s*.08,y-.14,z-.1],[x+s*.08,y+.14,z+.1],.012,.02,c)}}};
 // Hole with lifted edges, left by something heavy.
 const hole=(x,y,z,r)=>{
  const n=near?12:mid?8:6,e=[1,.78,1.12,.84,1.05,.7,1.16,.9,.8,1.1,.74,1.02],ring=(q,h)=>Array.from({length:n},(_,i)=>{const a=i/n*2*PI,w=q*e[i%12];return [x+r*w*sin(a),y+h*(i%3?1:1.7),z+r*w*cos(a)]});
  k.skin([ring(1.25,.0),ring(1.0,r*.12),ring(.8,.015)],mid?[c,stone]:c,{close:true,out:[x,y+9,z]});
  k.skin([ring(.86,.02),ring(0,.02)],M.well,{close:true,out:[x,y+9,z]});
  if(near)for(let i=0;i<n;i+=3){const a=i/n*2*PI;k.tri([x+r*.8*sin(a-.25),y+.03,z+r*.8*cos(a-.25)],[x+r*.8*sin(a+.25),y+.03,z+r*.8*cos(a+.25)],[x+r*1.02*sin(a),y+r*.4,z+r*1.02*cos(a)],i%2?M.rust:M.steel);k.tri([x+r*.8*sin(a+.25),y+.03,z+r*.8*cos(a+.25)],[x+r*.8*sin(a-.25),y+.03,z+r*.8*cos(a-.25)],[x+r*1.02*sin(a),y+r*.4,z+r*1.02*cos(a)],M.iron)}
 };
 return {...g,g,c,lo,hi,light,nc,worn,burnt,star,hatch,jerry,hole,side:v%2?1:-1};
}

function jeep(k,lod,v,damage){
 const civil=v===2,f=kit(k,lod,v,damage,civil?{paint:'#d8693c'}:{}),{g,near,mid,c,lo,hi,light,nc,worn,side}=f,r=.41,fore=1.24,rear=-1.06;
 for(const s of sides)for(const z of [fore,rear])g.wheel(s,.8,z,r,.3,{hub:lo,lugs:true,flat:!!damage&&z>0&&s===side});
 if(mid)for(const z of [fore,rear])k.cyl(0,r,z,.065,1.4,M.dark,6,0,0,H);
 const body=()=>{
  k.box(0,.52,0,.8,.16,3.5,M.dark);
  // Open tub with a rolled lip, flat floor and low sides.
  k.box(0,.64,-.42,1.5,.1,2.3,lo);
  for(const s of sides){
   g.closed([[-1.62],[.78]].map(([z])=>[[s*.72,.58,z],[s*.8,.6,z],[s*.82,1.16,z],[s*.74,1.18,z],[s*.72,1.1,z]]),c);
   k.rod([s*.78,1.18,-1.62],[s*.78,1.18,-.5],.035,hi,near?8:5);k.rod([s*.78,1.18,.3],[s*.78,1.18,.78],.035,hi,near?8:5);
   g.fender(s,.8,r,rear,.46,.17,.07,.2,PI*.95,c);
   // Flat-topped front wings with rounded lips.
   k.group(s*.78,0,0,0,0,0,()=>g.along([[.66,.15,.5,.62,.05],[.84,.18,.8,.93,.06],[1.55,.18,.84,.96,.06],[1.74,.16,.72,.84,.05]],c));
   g.well(s,.62,r,fore,.46);
   k.box(s*.43,1.02,-.36,.5,.14,.48,M.hub,near?.05:0);k.box(s*.43,1.3,-.6,.5,.48,.13,M.hub,near?.05:0,-.18);
   if(mid)k.cyl(s*.62,.94,-1.68,.06,.05,M.red,near?10:6,H);
   if(near){g.bolt(s*.83,.9,.6,.03);k.box(s*.835,.9,-.2,.02,.05,.3,M.steel);g.seam([s*.825,.66,.2],[s*.825,1.1,.2])}
   g.mirror(s,[s*.76,1.35,.76],[s*.92,1.5,.74],M.dark);
  }
  k.box(0,.9,-1.62,1.56,.56,.08,c,nc);
  const lid=damage===2?.96:1.1;
  g.along(g.roll([[.74,.66,.6,1.16,.14,.03],[1.2,.6,.6,lid+.03,.14,.03],[1.72,.54,.6,lid-.03,.12,.03]],.07),c);
  // Seven upright slots between two round lamps.
  k.box(0,.86,1.8,1.12,.46,.05,lo,near?.02:0);
  if(mid)for(let i=-3;i<=3;i++)k.box(i*.09,.87,1.828,.05,.34,.02,M.well,near?.009:0);
  for(const s of sides)g.lamp(s*.44,.92,1.83,.1,{out:damage===1&&s===side});
  k.box(0,.55,1.95,1.6,.14,.1,M.iron,nc);if(near)for(const s of sides){k.box(s*.4,.55,2.01,.08,.2,.04,M.iron,.012);k.ring(s*.6,.6,2.0,.05,.014,M.brass,10,4)}
  // Folding windshield.
  const y0=1.18,y1=1.72,z=y=>.74-(y-y0)*.3;
  for(const s of sides){const q=[[s*.02,y0],[s*.7,y0],[s*.68,y1],[s*.02,y1]].map(([x,y])=>[x,y,z(y)]);g.pane(s>0?q:[q[1],q[0],q[3],q[2]],{r:.06,frame:lo,broken:damage===1||worn});const b=q.map(([x,y,a])=>[x,y,a-.02]);g.pane(s>0?[b[1],b[0],b[3],b[2]]:b,{r:.06,frame:lo,sheen:false})}
  if(mid){k.ring(-.42,1.24,.42,.17,.022,M.dark,near?16:9,4,-.5);k.rod([-.42,1.22,.44],[-.42,.95,.62],.02,M.dark,5)}
  // Canvas top on hoops, or the bare hoops.
  const open=damage===1||v%2===1;
  for(const a of [-1.45,-.35,.5])if(mid)g.path([[-.72,1.1,a],[-.72,1.82,a*.92],[-.6,1.94,a*.92],[.6,1.94,a*.92],[.72,1.82,a*.92],[.72,1.1,a]],.02,M.iron,near?6:4);
  if(!open){g.along(g.roll(g.roll([[-1.42,.76,1.72,1.98,.14,.05],[-.4,.77,1.72,1.96,.14,.05],[.52,.76,1.72,1.98,.14,.05]],.05),.05,undefined,true),light);if(near)for(const a of [-1.38,-.38,.48])k.box(0,2.03,a,1.3,.015,.05,tint(light,-.25))}
  // Spare wheel and fuel can at the back.
  const t=near?16:mid?10:7;k.cyl(.3,1.06,-1.79,.38,.2,M.tyre,t,H);if(mid){k.cyl(.3,1.06,-1.9,.24,.04,lo,t,H);k.cyl(.3,1.06,-1.92,.08,.06,M.steel,8,H)}
  k.group(-.44,.98,-1.8,0,H,0,()=>f.jerry(0,0,0,-1));
  if(damage===2)bay(k,g,0,1.02,1.28,1.0,.84,c);else if(!damage&&!worn&&!civil)f.star(0,1.19,1.24,.3);
  else if(worn&&!damage)g.blister(.1,1.17,1.3,.18);
 };
 if(damage===1)k.warp(crush({from:.85,to:2.045,depth:.42,side,wide:.995,drop:.12,tent:.26,top:1.1}),body,mid?.4:0);else body();
}

function humvee(k,lod,v,damage,burnt=false){
 const f=kit(k,lod,v,damage,{burnt}),{g,near,mid,c,lo,hi,nc,worn,side}=f,r=.49,fore=1.5,rear=-1.48;
 for(const s of sides)for(const z of [fore,rear])g.wheel(s,.94,z,r,.38,{hub:burnt?M.rust:lo,lugs:!burnt,flat:burnt||!!damage&&z>0&&s===side});
 if(mid)for(const z of [fore,rear])k.cyl(0,r,z,.08,1.7,M.dark,6,0,0,H);
 const body=()=>{
  k.box(0,.66,-.05,1.5,.3,4.2,M.dark);
  // Wide low hull with its shoulders rolled over.
  g.along(g.roll(g.roll([[-2.18,1.06,.72,1.26,.16],[.6,1.08,.72,1.3,.16],[1.2,1.06,.74,1.3,.17],[2.06,.98,.78,1.14,.17]],.1),.08,undefined,true),c);
  for(const s of sides){
   for(const z of [fore,rear]){g.well(s,1.0,r+.04,z,.58);g.fender(s,.98,r+.04,z,.56,.205,.08,.05,PI*.97,c)}
   g.lamp(s*.74,1.02,2.17,.115,{shell:burnt?M.soot:M.chrome,out:burnt||damage===1&&s===side});
   if(mid){k.cyl(s*.95,.98,2.12,.05,.06,burnt?M.soot:M.amber,near?9:6,H);k.cyl(s*.84,1.05,-2.24,.06,.05,burnt?M.soot:M.red,near?9:6,H);k.box(s*1.0,.58,0,.18,.08,1.6,M.iron,nc)}
  }
  g.grille(.84,1.12,2.17,.5,{bars:8,upright:true,c:lo});
  g.bumper(.62,2.32,1.08,.2,.14,.12,M.iron);k.box(0,.66,-2.3,1.9,.16,.14,M.iron,nc);
  if(near)for(const s of sides)k.ring(s*.5,.66,2.42,.06,.016,M.brass,10,4);
  // Cabin under a slant back.
  g.upward([[1.2,1.0,-1.02,.92,.12],[1.34,.98,-1.0,.86,.13],[1.92,.86,-.92,.5,.14],[2.0,.86,-.92,.5,.16],...(mid?[[2.07,.79,-.84,.42,.16]]:[]),[2.1,.5,-.5,.1,.1]],c,[0,1]);
  g.along([[-2.16,.84,1.2,1.34,.06],[-1.7,.88,1.2,1.62,.1],[-.96,.9,1.2,1.97,.12]],burnt?stone:tint(c,.06));
  const glass={glass:burnt?'#1c1a1c':M.glass,frame:M.dark,r:.06,sheen:!burnt&&!damage},zf=y=>.86-(y-1.34)*.62,w=y=>.98-(y-1.34)*.207;
  for(const s of sides){
   const q=[[s*.04,1.4],[s*.84,1.4],[s*.76,1.87],[s*.04,1.87]].map(([x,y])=>[x,y,zf(y)]);
   g.pane(s>0?q:[q[1],q[0],q[3],q[2]],{...glass,broken:burnt||worn||damage===1});
   for(const [a,b,m] of [[.62,.0,.24],[-.14,-.8,0]]){const p=[[1.42,a],[1.42,b],[1.86,b],[1.86,a-m]].map(([y,z])=>[s*(w(y)+.003),y,z]);g.pane(s>0?p:[p[1],p[0],p[3],p[2]],{...glass,broken:burnt||damage===1&&s===side})}
   if(near){for(const z of [.72,-.07,-.9])g.seam([s*1.085,.84,z],[s*1.0,1.34,z]);}
   g.handle(s,1.09,1.14,.02);g.handle(s,1.09,1.14,-.78);
   g.mirror(s,[s*.98,1.42,.66],[s*1.12,1.56,.64],M.dark);
  }
  if(burnt){f.hole(.28*side,1.31,1.4,.36);if(mid)g.blister(-.4*side,2.1,-.3,.24);}
  else{
   f.hatch(.0,2.07,-.25,.36,worn||!!damage);
   if(damage===2)bay(k,g,0,1.3,1.5,1.3,.8,c);else if(!damage){f.star(0,1.325,1.45,.34);if(near)for(let i=-2;i<=2;i++)k.box(0,1.315,.78+i*.05+.1,1.0,.02,.022,M.dark)}
   if(near)k.rod([.82,1.9,-.9],[.86,2.75,-1.05],.012,M.dark,4);
  }
 };
 if(burnt)k.warp((x,y,z)=>{const [a,b,d]=crush({from:.9,to:2.42,depth:.4,side,wide:1.19,drop:.2,tent:.2,top:1.25})(x,y,z),h=max(0,b-1.35);return [a,max(0,b-h*(.3+.25*a*side)*max(0,1-abs(d+.1)/1.2)),d]},body,mid?.45:0);
 else if(damage===1)k.warp(crush({from:.95,to:2.42,depth:.5,side,wide:1.195,drop:.16,tent:.22,top:1.25}),body,mid?.5:0);else body();
}

function armyTruck(k,lod,v,damage){
 const f=kit(k,lod,v,damage),{g,near,mid,c,lo,hi,light,nc,worn,side}=f,e=3.7,fore=2.38,tail=-3.56,head=.72,mz=(tail+head)/2;
 for(const s of sides){g.wheel(s,1.08,fore,.54,.4,{hub:lo,lugs:true,flat:!!damage&&s===side,bent:damage===1&&s===side?.16:0});for(const z of [-2.68,-1.46])g.wheel(s,1.08,z,.54,.44,{hub:lo,lugs:true})}
 if(mid)for(const z of [fore,-2.68,-1.46])k.cyl(0,.54,z,.1,1.9,M.dark,7,0,0,H);
 const body=()=>{
  for(const s of sides)k.box(s*.46,.78,-.1,.16,.22,6.9,M.dark);
  stretched(k,g,{wide:1.24,tall:1.24,wheel:fore,nose:e-.01,back:head+.06},{c,open:damage===2,broken:damage===1||worn,worn,side,roof:c});
  // Slatted bed, then sand-coloured canvas stretched over hoops.
  k.box(0,1.08,mz,2.3,.16,head-tail,lo);
  for(const s of sides){
   for(let i=0;i<3;i++)k.box(s*1.2,1.26+i*.24,mz,.1,.19,head-tail-.04,c,near?.025:0);
   if(mid)for(let i=0;i<5;i++)k.box(s*1.27,1.46,tail+.16+i*(head-tail-.32)/4,.07,.84,.14,lo,near?.02:0);
   if(mid){k.cyl(s*.92,.92,tail-.02,.08,.06,M.red,near?10:6,H);k.box(s*1.05,.5,-3.42,.44,.46,.04,M.tyre);k.box(s*.98,.72,.3,.4,.42,.8,M.iron,near?.05:0)}
  }
  f.jerry(1.24,.82,-.35);f.jerry(-1.24,.82,-.35,-1);
  for(let i=0;i<3;i++)k.box(0,1.26+i*.24,tail,2.3,.19,.08,c,near?.025:0);
  // The cloth sags a little between its hoops.
  const list=[],bays=4,steps=near?4:mid?2:1;
  for(let i=0;i<=bays*steps;i++){const t=i/(bays*steps),sag=.055*sin(PI*(i%steps)/steps);list.push([tail+.04+t*(head-tail-.08),1.17-sag,1.9,3.16-sag,.52,.05])}
  g.along(list,light,[1,1]);
  if(mid)for(let i=0;i<=bays;i++){const z=list[i*steps][0];g.path([[-1.18,1.9,z],[-1.185,2.66,z],[-1.02,3.02,z],[-.66,3.17,z],[0,3.215,z],[.66,3.17,z],[1.02,3.02,z],[1.185,2.66,z],[1.18,1.9,z]],near?.03:.035,tint(light,-.22),near?5:4)}
  if(near)for(const s of sides)for(let i=0;i<10;i++){const z=tail+.25+i*.43;k.rod([s*1.185,1.98,z],[s*1.25,1.76,z+.08],.011,M.hub,3)}
  // Rolled-up flap over a dark opening at the tail.
  k.box(0,2.28,tail+.03,1.7,.84,.03,M.well,near?.01:0);k.cyl(0,2.76,tail-.0,.09,1.84,tint(light,-.12),near?10:6,0,0,H);
  if(near)for(const s of sides)k.box(s*.5,2.72,tail-.02,.05,.2,.2,M.hub,.02);
  if(worn){k.box(-.5,3.19,-1.2,.7,.05,.8,tint(light,-.3),near?.02:0,0,.3)}
  if(damage===1)f.hole(-.3*side,3.14,-1.7,.5);else f.star(0,2.77,1.45,.3);
 };
 if(damage===1)k.warp(crush({from:1.75,to:e-.01,depth:.7,side,wide:1.345,drop:.2,tent:.34,top:1.75}),body,mid?.5:0);else body();
}

function armoredCarrier(k,lod,v,damage){
 const f=kit(k,lod,v,damage),{g,near,mid,c,lo,hi,nc,worn,side}=f,axles=[2.25,1.0,-1.08,-2.33];
 for(const s of sides)for(const z of axles)g.wheel(s,1.15,z,.56,.44,{hub:lo,lugs:true,flat:!!damage&&z===2.25&&s===side});
 if(mid)for(const z of axles)k.cyl(0,.56,z,.1,2,M.dark,6,0,0,H);
 // Boat-shaped hull: a raked bow, sloping flanks and a rounded stern.
 g.along([[-3.0,.84,.72,1.5,.2],[-2.6,1.0,.62,1.6,.2],[1.9,1.0,.62,1.6,.2],[3.0,.7,1.12,1.52,.18]],lo);
 g.along(g.roll(g.roll([[-3.1,1.22,1.3,2.0,.26],[-2.5,1.32,1.28,2.18,.3],[1.3,1.32,1.28,2.18,.3],[2.1,1.26,1.28,1.96,.26],[3.02,1.1,1.3,1.58,.13]],.12),.12,undefined,true),c);
 for(const s of sides){
  for(const z of axles)g.fender(s,1.15,.6,z,.6,.26,.1,.25,PI-.25,c);
  k.rod([s*1.31,1.62,-2.5],[s*1.31,1.62,1.3],.035,hi,near?7:4);
  g.lamp(s*.86,1.5,3.12,.11,{out:damage===1&&s===side});if(mid){k.cyl(s*1.0,1.7,-3.22,.07,.05,M.red,near?10:6,H);}
  // Drivers look out through two visor slits.
  const q=[[s*.16,1.93],[s*.78,1.93],[s*.76,2.08],[s*.16,2.08]].map(([x,y])=>[x,y,2.25-(y-1.93)*3.4]);
  g.pane(s>0?q:[q[1],q[0],q[3],q[2]],{r:.05,frame:lo,lift:.05,broken:damage===1});
  if(mid)for(const z of [-2.0,-1.05,-.1,.85]){k.box(s*1.325,1.86,z,.05,.22,.5,lo,near?.02:0);if(near){k.box(s*1.35,1.86,z,.02,.06,.3,M.well);g.bolt(s*1.35,1.72,z-.35,.03);g.bolt(s*1.35,1.72,z+.35,.03)}}
  f.jerry(s*1.34,1.5,-2.75,s);
  if(near)k.rod([s*1.0,2.1,-2.6],[s*1.05,3.1,-2.8],.013,M.dark,4);
 }
 // Small turret with a stubby gun.
 const z=.35;k.cyl(0,2.21,z,.66,.08,M.dark,near?20:mid?12:8);
 g.upward([[2.22,.6,z-.66,z+.56,.5],[2.5,.52,z-.6,z+.44,.46],...(mid?[[2.6,.42,z-.5,z+.34,.38]]:[]),[2.63,.2,z-.28,z+.12,.18]],hi);
 k.rod([0,2.4,z+.4],[0,2.4,z+1.45],.055,M.iron,near?10:6);if(mid){k.rod([0,2.4,z+.42],[0,2.4,z+.72],.11,lo,near?12:7);k.rod([0,2.4,z+1.35],[0,2.4,z+1.5],.075,M.dark,near?10:6)}
 f.hatch(0,2.6,z-.14,.24,false);
 f.hatch(-.62,2.17,-.95,.36,worn||!!damage);f.hatch(.62,2.17,-.95,.36);
 if(damage===1)f.hole(side*.2,2.19,-2.0,.55);else if(damage===2)bay(k,g,0,2.19,-2.05,1.5,1.1,c);
 else{k.box(0,2.19,-2.05,1.3,.06,.8,lo,near?.02:0);if(near)for(let i=-3;i<=3;i++)k.box(0,2.23,-2.05+i*.1,1.16,.03,.04,M.dark)}
 if(!damage)f.star(0,2.21,-1.32,.3);
 if(mid){k.box(0,1.62,-3.2,1.0,.7,.06,lo,near?.02:0);if(near){g.seam([0,1.3,-3.235],[0,1.95,-3.235]);g.path([[-.9,2.24,-2.9],[-.9,2.42,-2.9],[.9,2.42,-2.9],[.9,2.24,-2.9]],.025,M.iron,5)}}
}

// A cast turret with a long barrel. Drawn about the middle of its ring.
function turret(k,f,{broken=0,hatchOpen=false}={}){
 const {g,near,mid,c,lo,hi,burnt,nc}=f;
 const rows=[[-.42,1.02,-1.2,1.08,.62],[-.2,1.16,-1.36,1.22,.7],[.12,1.14,-1.34,1.14,.7],[.38,.98,-1.16,.92,.62],...(mid?[[.5,.8,-.94,.7,.52]]:[]),[.55,.4,-.5,.3,.3]];
 g.upward(rows,c);
 // Rounded mantlet and a sleeve where the gun leaves it.
 g.along(g.roll([[.84,.52,-.28,.3,.2],[1.28,.46,-.24,.28,.2]],.14),lo);
 if(broken){
  const s=broken,a=[0,.03,1.3],b=[.02*s,-.04,2.5],d=[.66*s,-.5,3.9];
  k.rod(a,b,.17,c,near?12:7);k.rod(b,d,.13,burnt?M.soot:M.iron,near?12:7);k.rod([.52*s,-.4,3.6],d,.19,M.iron,near?12:7);
  if(mid)k.ball(...b,.15,.15,.15,M.rust,near?10:6);
 }else{
  k.rod([0,.03,1.3],[0,.03,4.56],.115,c,near?14:mid?9:6);k.rod([0,.03,1.3],[0,.03,2.2],.19,lo,near?14:mid?9:6);
  if(mid){k.rod([0,.03,2.85],[0,.03,3.35],.17,c,near?14:8);k.rod([0,.03,4.2],[0,.03,4.57],.18,lo,near?14:8);k.cyl(0,.03,4.575,.1,.02,M.well,near?12:7,H);if(near)for(const s of sides)k.box(s*.17,.03,4.38,.04,.12,.14,M.well)}
 }
 f.hatch(-.4,.5,-.3,.36,hatchOpen);
 if(mid){
  f.hatch(.44,.49,-.36,.26);
  for(const s of sides){
   // Stowage along the flanks and smoke pots by the gun.
   k.box(s*1.13,.14,-.42,.2,.34,1.1,lo,near?.06:0);if(near){for(const z of [-.75,-.1])k.box(s*1.14,.14,z,.22,.36,.06,M.hub,.01);for(let i=0;i<3;i++)k.rod([s*.9,.12,.86-i*.13],[s*1.1,.24,.98-i*.13],.045,M.dark,8)}
  }
  k.box(0,.08,-1.42,1.5,.4,.3,burnt?M.soot:tint(c,.12),near?.09:0);
  if(near){for(const x of [-.5,0,.5])k.box(x,.08,-1.43,.06,.42,.32,M.hub,.02);if(!burnt){k.rod([.8,.4,-1],[.84,1.5,-1.12],.013,M.dark,4);k.rod([-.4,.78,-.1],[-.4,.78,.72],.035,M.dark,8);k.box(-.4,.76,-.02,.12,.14,.34,M.iron,.03)}}
 }
}
function battleTank(k,lod,v,damage,burnt=false){
 const f=kit(k,lod,v,damage,{burnt}),{g,near,mid,c,lo,hi,nc,worn,side}=f,torn=!!damage||burnt;
 for(const s of sides){
  const off=torn&&s===side;
  if(off){
   // The track has come off its front half and lies folded on the ground.
   g.track(s,1.36,-1.75,4.15,1.06,.72,burnt?stone:c);
   k.box(s*1.36,.05,1.25,.74,.1,2.1,M.tyre,0,.0);
   if(near)for(let i=0;i<8;i++)k.box(s*1.36,.11,.35+i*.26,.76,.06,.16,M.iron);
   if(mid)g.lathe(s,1.36,.42,1.5,[[-.2,.1],[-.2,.42],[.2,.42],[.24,.1]],M.iron,near?14:8);
   k.beam([s*1.36,.14,.32],[s*1.36,.9,.2],.72,.1,M.tyre);
  }else g.track(s,1.36,-.8,6.05,1.06,.72,burnt?stone:c);
  // Curved guards over the tracks, with side skirts in plates.
  const end=off?.1:2.1;
  k.group(s*1.38,0,0,0,0,0,()=>g.along([[-3.86,.38,.98,1.08,.05],[-3.6,.4,1.1,1.26,.07],[end-.3,.4,1.1,1.26,.07],[end,.38,.96,1.08,.05]],c));
  if(mid)for(let i=0;i<(off?3:5);i++){k.box(s*1.75,.98,-3.1+i*1.1,.06,.42,1.04,i%2?c:hi,near?.02:0);if(near)for(const t of sides)g.bolt(s*1.765,1.08,-3.1+i*1.1+t*.38,.03,lo)}
  if(mid&&!burnt)k.box(s*1.42,1.34,-2.4,.42,.18,1.1,lo,near?.05:0);
  g.lamp(s*1.0,1.3,2.12,.12,{shell:burnt?M.soot:M.chrome,out:burnt||damage===1&&s===side});
  if(near&&!burnt)k.rod([s*1.2,1.33,-1.4],[s*1.2,1.33,.6],.03,M.hub,5);
  if(mid)k.cyl(s*1.2,1.2,-3.9,.07,.05,burnt?M.soot:M.red,near?9:6,H);
 }
 // Cast hull with a sloping glacis.
 g.along([[-3.84,.92,.5,1.3,.2],[-3.5,.98,.42,1.5,.2],[1.3,.98,.42,1.5,.2],[1.9,.98,.5,1.28,.2],[2.5,.94,.72,.98,.12]],lo);
 g.along(g.roll([[-3.6,1.04,1.1,1.52,.16],[1.0,1.06,1.1,1.56,.16],[1.7,1.04,1.06,1.34,.12],[2.34,1.0,.88,1.04,.08]],.06,undefined,true),c);
 if(mid){
  for(let i=0;i<5;i++)k.box((i-2)*.34,1.18,2.06,.28,.12,.3,near?tint(c,.1):c,near?.03:0,.7);
  for(const s of sides)k.ring(s*.6,.86,2.5,.09,.025,M.iron,near?12:7,4);
 }
 const deck=1.545;
 if(damage===2)bay(k,g,0,deck,-2.75,1.7,1.0,c);
 else if(mid)for(const s of sides){k.box(s*.48,deck+.01,-2.78,.82,.06,1.1,burnt?M.soot:lo,near?.02:0);if(near)for(let i=-4;i<=4;i++)k.box(s*.48,deck+.05,-2.78+i*.11,.72,.03,.045,M.dark)}
 if(near)for(const s of sides)k.cyl(s*.62,1.25,-3.86,.12,.16,M.iron,12,H);
 k.cyl(0,deck+.02,-.72,1.16,.12,M.dark,near?24:mid?14:8);
 if(burnt){
  f.hole(.55*side,deck+.01,.55,.34);if(v!==1)f.hole(.5*side,deck+.05,-2.8,.5);
  if(v%2)k.group(-.08*side,2.1,-.72,.1,-side*.3,-side*.17,()=>turret(k,f,{broken:side,hatchOpen:true}));
  else{
   // An empty turret ring, still full of soot.
   k.cyl(0,deck+.1,-.72,.96,.03,M.well,near?24:mid?14:8);
   if(mid){k.ring(0,deck+.1,-.72,1.03,.07,M.rust,near?24:12,near?6:4,H);for(let i=0;i<5;i++){const a=i*1.3+.4;k.box(1.0*sin(a),deck+.2,-.72+1.0*cos(a),.3,.24,.1,i%2?M.iron:stone,near?.03:0,.3,a,-.2)}k.box(.1,deck+.16,-.9,.7,.14,.3,M.iron,near?.04:0,0,.6)}
  }
 }else k.group(0,2.04,-.72,0,worn?-.24:.06,0,()=>{turret(k,f,{broken:damage===1?side:0,hatchOpen:worn||!!damage});if(!damage)f.star(.1,.565,.18,.3);if(damage===1)f.hole(.28,.52,.2,.4)});
}
function thrownTurret(k,lod,v){
 const f=kit(k,lod,v,1,{burnt:true});
 // Lying on its ring, tipped onto one cheek. The bent gun props it up.
 k.warp((x,y,z)=>[max(-1.49,min(1.49,x)),max(0,y),max(-3.19,min(3.19,z))],()=>{
  k.cyl(0,.12,-1.5,1.04,.26,stone,f.near?22:f.mid?12:8);
  if(f.mid)for(let i=0;i<8;i++){const a=i*PI/4;k.box(1.06*sin(a),.14,-1.5+1.06*cos(a),.18,.22,.16,M.iron,f.near?.03:0,0,a)}
  k.group(0,.62,-1.5,.04,0,v%2?.17:-.17,()=>turret(k,f,{broken:v===1?-1:1,hatchOpen:true}));
 });
}
export const serviceModels={};
for(const [type,build] of Object.entries({battleTank,humvee,jeep,armyTruck,armoredCarrier}))serviceModels[type]=(k,lod=0,v=0)=>build(k,lod,v%4,v>>2);
export const wreckModels={tankWreck:(k,lod=0,v=0)=>battleTank(k,lod,v,0,true),humveeWreck:(k,lod=0,v=0)=>humvee(k,lod,v,0,true),thrownTurret:(k,lod=0,v=0)=>thrownTurret(k,lod,v)};
