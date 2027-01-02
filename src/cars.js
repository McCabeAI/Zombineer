import {coach,crush,metal as M,sides,tint} from './coachwork.js';
// Round-shouldered family cars, and the same bodies after a crash or a fire.
const {PI,max,min,exp,sin}=Math,H=PI/2;
export const carSizes={sedan:[1.94,4.32],taxi:[1.94,4.32],policeCar:[1.94,4.32],stationWagon:[1.94,4.6],carShell:[2.14,4.45]};
export const crashSizes={roofCar:[1.94,4.32],sideCar:[1.66,4.32],smashedCar:[1.94,4.32],crushedCar:[1.94,4.32]};
const paints={
 sedan:['#c9503a','#4b979b','#d3ad6c','#996851'],
 stationWagon:['#6f8f55','#bf7a45','#5f8799','#99715a'],
 policeCar:['#2b3a50','#274a63','#383d45','#47474a'],
 taxi:['#ffbb2a','#f3a82b','#ffcb4a','#cb8b31']
};
const wrecked=['#cc4937','#3d9197','#e29b38','#6a4536'],burned=['#884831','#694237','#5c554e','#5b4136'];

// damage: nose, tail, open, smashed, caved. burnt leaves bare hollow steel.
function car(k,g,{type='sedan',c,damage,burnt=false,worn=false,side=1,belly=false,bare=false}){
 const {near,mid}=g,wagon=type==='stationWagon',police=type==='policeCar',taxi=type==='taxi';
 const broken=burnt||worn||!!damage,open=damage==='open',nose=damage==='nose'||damage==='smashed';
 const chrome=burnt?'#8b7767':M.chrome,bar=burnt?'#7a6a5e':M.steel,lo=tint(c,-.28),hi=tint(c,.22);
 const fore=1.31,rear=-1.28,r=.37,tail=wagon?-2.16:-2.02,nc=near?.03:0;
 const roof=burnt?tint(c,-.45):police||wagon?M.cream:c,wood=burnt?'#6a4a38':'#c08a4e',timber=burnt?'#553b2f':'#8a552f';
 function wheels(){
  for(const s of sides)for(const z of [fore,rear]){
   const hurt=s===side&&(z>0?nose||open||damage==='caved':damage==='tail');
   g.wheel(s,.79,z,bare?.3:r,.27,{hub:burnt?'#6a5346':lo,rim:burnt?'#8b7767':M.chrome,cap:chrome,flat:hurt||bare,bent:hurt&&nose?.24:0});
  }
  if(mid)for(const z of [fore,rear])k.cyl(0,r,z,.06,1.4,M.dark,6,0,0,H);
 }
 function tub(){
  const t=wagon?-.14:0;
  g.along([[tail+.04,.58,.42,.8,.2],[-1.75+t,.73,.36,.92,.22],[-1.2,.795,.33,1.0,.2],[.9,.795,.33,1.0,.2],[1.3,.68,.35,.95,.2],[1.95,.46,.38,.84,.18]],c);
  k.box(0,.35,0,1.5,.12,wagon?3.9:3.7,M.dark);
  for(const s of sides){
   g.well(s,.6,r+.03,fore,.41);g.well(s,.6,r+.03,rear,.41);
   g.fender(s,.775,r,fore,.415,.185,.14,-.1,PI,c);
   g.fender(s,.79,r,rear,.415,.17,.14,-.05,PI*1.03,c);
   // The front fender runs out over the doors, the rear one into the tail.
   k.group(s*.765,0,0,0,0,0,()=>g.along([[-.35,.03,.66,.74,.03],[.3,.1,.52,.83,.09],[1.0,.16,.42,.9,.14]],c));
   k.group(s*.68,0,0,0,0,0,()=>g.along(g.roll([[tail+.08,.17,.52,.88,.15],[-1.35,.19,.48,.94,.17]],.07,undefined,true),c));
   k.box(s*.8,.36,0,.12,.09,1.75,burnt?M.soot:bar,near?.03:0);
  }
 }
 function face(){
  const list=[[.7,.72,.6,1.05,.24,.03],[1.25,.61,.6,1.03,.24,.055],[1.8,.46,.56,.97,.22,.06],[1.94,.43,.54,.92,.2,.05]];
  g.along(g.roll(open?list.map(([z,u,a,b,q])=>[z,u,a,b-.12,q,0]):list,.1),c,[0,1]);
  for(const s of sides){
   k.group(s*.665,0,0,0,0,0,()=>g.along(g.roll([[1.5,.11,.62,.9,.1],[1.7,.16,.56,.945,.15],[1.9,.165,.55,.93,.155]],.08),c,[0,1]));
   g.lamp(s*.665,.76,2.0,.115,{shell:chrome,out:burnt||broken&&!worn&&s===side});
   if(near){k.ball(s*.8,.56,1.96,.04,.04,.04,burnt?M.soot:M.amber,6);
    k.rod([s*.655,.86,.98],[s*.49,.83,1.72],.016,chrome,5)}
  }
  g.grille(.53,.83,2.045,.33,{bars:4,c:chrome});
  g.bumper(.43,2.115,.93,.15,.075,.2,bar);
  if(open)engine();
  else if(near){g.path([[0,1.083,.78],[0,1.09,1.25],[0,1.036,1.8],[0,.978,1.95]],.014,chrome,5);k.ball(0,1.02,1.97,.028,.05,.06,chrome,7)}
  if(near)k.box(0,.43,2.157,.3,.11,.006,M.brass);
 }
 function engine(){
  k.box(0,.935,1.34,.86,.04,.94,M.well);
  k.box(0,.99,1.34,.3,.16,.6,M.iron,nc);k.cyl(0,1.09,1.26,.13,.09,M.red,near?12:7);k.cyl(.27,1.0,1.64,.08,.13,M.brass,near?9:6);
  if(near){k.box(-.28,.99,1.06,.17,.13,.22,M.well,nc);k.cyl(0,1.14,1.26,.04,.04,M.chrome,7);for(let i=0;i<3;i++)k.rod([.16,1.02,1.16+i*.16],[.28,.95,1.16+i*.16],.018,M.hub,5)}
  k.group(0,1.04,.76,side>0?-1.1:-.85,0,worn?.07:0,()=>{
   g.along([[0,.64,-.025,.025,.025,.04],[.5,.55,-.025,.025,.025,.06],[1.08,.42,-.025,.02,.025,.05]],c);
   if(mid)k.box(0,-.03,.52,.74,.02,.82,lo);
  });
 }
 function stern(){
  if(!wagon)g.along(g.roll([[-1.9,.5,.5,.84,.2,.04],[-1.68,.6,.5,.98,.24,.06],[-1.2,.69,.5,1.08,.24,.06],[-.75,.71,.5,1.1,.22,.05]],.09,undefined,true),c);
  const z=tail+.02;
  g.bumper(.43,z-.07,.92,.14,.07,.17,bar,{back:true});
  for(const s of sides){if(mid)k.cyl(s*.68,.74,z-.005,.07,.06,burnt?M.soot:M.red,near?12:7,H);if(near)k.ring(s*.68,.74,z-.035,.072,.014,chrome,12,4)}
  if(near){k.box(0,.6,z-.03,.34,.13,.02,M.brass);if(!wagon){k.box(0,.86,-2.0,.2,.035,.05,chrome,.012);}
   k.cyl(.42,.3,tail+.04,.035,.2,M.iron,8,H)}
 }
 const glass={glass:burnt?'#1c1a1c':broken?'#2b464f':M.glass,frame:burnt?'#4b3a33':M.dark,sheen:!broken,width:.03,lift:damage==='caved'?.03:.008};
 const wide=y=>.7-(y-1.05)*.235;
 function cabin(){
  const back=wagon?[-2.06,-2.04,-1.94]:[-1.26,-1.2,-.95];
  g.upward([[.95,.735,back[0],.84,.2],[1.05,.705,back[1],.75,.2],[1.42,.617,back[2],.37,.2]],c,[0,1]);
  const a=back[2]-.03;
  g.upward([[1.415,.64,a-.01,.43,.24,.0],[1.465,.64,a-.01,.43,.25,.02],...(mid?[[1.53,.59,a+.06,.37,.25,.02],[1.575,.48,a+.17,.26,.22,.02]]:[]),[1.605,.24,a+.42,0,.12,.0]],roof);
  const zf=y=>.75-(y-1.05)*1.027,zb=y=>back[1]+(y-1.05)*(back[2]-back[1])/.37,lo2=1.08,hi2=1.4;
  for(const s of sides){
   const w=(u,y)=>s*(u*wide(y)),q=[[w(s>0?.06:.86,lo2),lo2,zf(lo2)],[w(s>0?.86:.06,lo2),lo2,zf(lo2)],[w(s>0?.84:.06,hi2),hi2,zf(hi2)],[w(s>0?.06:.84,hi2),hi2,zf(hi2)]];
   g.pane(q,{...glass,r:.07,broken:broken&&(burnt||nose||s===side)});
  }
  {const y=[1.1,1.37],w=wagon?.55:.4;g.pane([[w,y[0],zb(y[0])],[-w,y[0],zb(y[0])],[-w*.94,y[1],zb(y[1])],[w*.94,y[1],zb(y[1])]],{...glass,r:.12,broken:damage==='tail'||burnt})}
  const lights=wagon?[[.6,-.2],[-.28,-1.05],[-1.13,-1.9]]:[[.6,-.2],[-.28,-1.0]];
  for(const s of sides)for(const [i,[f,b]] of lights.entries()){
   const m=i?.0:.27,e=!wagon&&i===1?.17:0;
   const q=[[lo2,f],[lo2,b],[hi2,b+e],[hi2,f-m]].map(([y,z])=>[s*(wide(y)+.004),y,z]);
   g.pane(s>0?q:[q[1],q[0],q[3],q[2]],{...glass,r:.07,broken:broken&&(burnt||s===side)&&i<2});
  }
  if(near)for(const x of [-.5,.12])k.rod([x,1.09,zf(1.07)+.02],[x+.26,1.18,zf(1.18)+.03],.009,M.well,4);
  for(const s of sides){
   g.handle(s,.815,.93,.0-.1,.12);g.handle(s,.815,.93,-.86,.12);
   if(mid&&!police&&!taxi&&!wagon)k.rod([s*.815,.86,-.78],[s*.875,.8,.85],.014,chrome,near?5:4);
   if(near){
    for(const z of [.66,-.24,-.98])g.seam([s*.8,.44,z],[s*(z>0?.795:.797),.98,z],.009);
    for(const z of [.68,-.2])k.cyl(s*.8,.9,z,.018,.07,chrome,5);
   }
   if(!belly)g.mirror(s,[s*.72,1.06,.68],[s*.89,1.15,.66],chrome);
  }
  if(near&&!belly&&!burnt)k.rod([-.66,1.0,.86],[-.7,1.5,.72],.008,M.chrome,3);
 }
 function dress(){
  if(police){
   for(const s of sides){k.box(s*.802,.7,-.16,.03,.46,1.5,M.cream,near?.012:0);if(mid)k.cyl(s*.822,.7,-.42,.14,.02,M.brass,near?6:5,0,0,H)}
   k.cyl(0,1.63,-.28,.2,.07,M.iron,near?14:7);k.cyl(0,1.73,-.28,.13,.16,M.red,near?12:7);
   if(mid){k.ball(0,1.81,-.28,.13,.06,.13,M.red,near?10:6);for(const s of sides)k.cyl(s*.36,1.64,-.24,.075,.15,M.chrome,near?10:6,H,0,0,.1)}
   if(near)k.ball(s1(),1.16,.84,.06,.06,.06,M.chrome,8);
  }
  if(taxi){
   for(const s of sides){
    k.box(s*.804,.87,-.17,.03,.15,1.6,M.cream,near?.01:0);
    if(mid)for(let i=0;i<16;i++)k.box(s*.815,.87+(i%2?.034:-.034),-.17+(i-7.5)*.098,.02,.066,.098,M.dark);
   }
   k.box(0,1.62,-.28,.66,.05,.24,M.iron,near?.015:0);k.box(0,1.74,-.28,.6,.2,.19,'#fff1c4',near?.05:0);
   if(mid)for(const t of sides)k.box(0,1.74,-.28+t*.097,.44,.07,.012,M.dark);
  }
  if(wagon){
   for(const s of sides){
    k.box(s*.8,.72,-.72,.03,.44,2.5,wood);
    for(const y of [.5,.95])k.box(s*.81,y,-.72,.05,.06,2.54,timber,near?.015:0);
    if(mid)for(const z of [.5,-.24,-1.0,-1.95])k.box(s*.81,.72,z,.05,.5,.06,timber,near?.015:0);
    k.rod([s*.5,1.68,-1.85],[s*.5,1.68,.1],.022,bar,near?6:4);
    if(near)for(const z of [-1.8,-.9,.05])k.rod([s*.5,1.55,z],[s*.5,1.68,z],.018,bar,4);
   }
   k.box(0,.8,tail+.03,1.1,.36,.05,wood);
   if(mid){for(const y of [.63,.98])k.box(0,y,tail+.02,1.16,.06,.07,timber);for(let i=0;i<5;i++)k.rod([-.5,1.69,-1.75+i*.42],[.5,1.69,-1.75+i*.42],.016,bar,4);k.box(.1,1.79,-.9,.62,.18,.5,'#8f4a35',near?.05:0);if(near){for(const x of [-.05,.25])k.box(x,1.79,-.9,.05,.19,.515,M.hub);k.box(-.28,1.76,-1.45,.3,.13,.36,'#c9a35c',.04)}}
  }
 }
 const s1=()=>-.8;
 // Pan, frame, driveshaft and exhaust. Only an overturned car shows them.
 function under(){
  const frame=burnt?'#54443c':'#55595a',pipe=burnt?M.rust:M.steel;
  for(const s of sides)k.box(s*.5,.27,0,.1,.12,3.5,frame,near?.025:0);
  if(!mid)return;
  for(const z of [-1.7,-.5,.5,1.75])k.box(0,.27,z,1.0,.09,.1,frame);
  k.rod([0,.28,rear],[0,.3,.5],.05,pipe,near?8:5);k.ball(0,.33,rear,.17,.16,.17,M.iron,near?9:6);
  k.box(0,.26,1.0,.42,.2,.66,M.iron,near?.05:0);k.cyl(0,.28,.48,.13,.5,'#6d7270',near?10:6,H,0,0,.09);
  k.cyl(.3,.25,-.55,.1,.6,M.rust,near?10:6,H);k.rod([.3,.25,-.3],[.24,.25,1.1],.035,pipe,5);k.rod([.3,.25,-.85],[.42,.28,-1.95],.035,pipe,5);
  k.box(-.24,.27,-1.72,.5,.14,.4,'#8a8f88',near?.05:0);
  if(near)for(const s of sides){for(let i=-1;i<=1;i++)k.box(s*.64,.33+i*.022,rear,.07,.016,.9-Math.abs(i)*.25,M.dark);k.rod([s*.5,.3,fore],[s*.66,.42,fore],.05,M.iron,6)}
 }
 const shell=()=>{tub();face();stern();cabin();dress()};
 const edge=(wagon?2.3:2.16)-.005;
 if(damage==='nose')k.warp(crush({from:.72,to:2.155,depth:.5,side,wide:.965,drop:.12,tent:.24,top:1}),shell,mid?.5:0);
 else if(damage==='smashed')k.warp((x,y,z)=>{const q=crush({from:.76,to:2.155,depth:.86,side,wide:.965,drop:.16,tent:.42,top:1})(x,y,z);return [q[0],max(0,q[1]-max(0,q[1]-1.1)*.18*max(0,x*side+.6)),q[2]]},shell,mid?.34:0);
 else if(damage==='tail')k.warp(crush({from:wagon?-1:-.85,to:-edge,depth:.5,side,wide:.965,drop:.1,tent:.2,top:1}),shell,mid?.5:0);
 else if(damage==='caved')k.warp((x,y,z)=>{
  const u=exp(-((z+.25)**2)/.85),e=max(0,min(1,(x*side+.75)/1.5)),f=sin(z*8+x*3)*.05+sin(x*9-z*4)*.03;
  const h=max(0,y-.9),q=.5*u*e*e;
  return [max(-.965,min(.965,x-side*q*(.55+min(.7,y)*.4))),max(.02,y-h*u*(.25+.75*e)+f*u*min(1,y)),max(-edge,min(edge,z+f*u*.6))];
 },shell,near?.28:mid?.4:.8);
 else shell();
 wheels();
 if(belly)under();
 if(burnt||worn&&!damage){g.blister(.2,1.625,-.35,.2);if(!open)g.blister(-.26,1.06,1.2,.13);if(!wagon)g.blister(.1,1.13,-1.1,.16)}
}
export function family(k,lod,v,type,hit){
 const style=[,'nose','tail','open'][hit];
 car(k,coach(k,lod),{type,c:paints[type][v],damage:style||(v===3&&type==='sedan'?'open':undefined),worn:v===3,side:v%2?1:-1});
}
function carShell(k,lod,v){
 car(k,coach(k,lod),{c:burned[v],burnt:true,bare:true,side:v%2?1:-1,damage:[,'open','tail','open'][v]||'nose'});
}
function crash(k,lod,v,pose){
 const g=coach(k,lod),burnt=v===3,o={c:wrecked[v],burnt,side:v%2?-1:1};
 if(pose==='roof'){
  // Resting on a flattened roof.
  const top=1.53,turned=(x,y,z)=>[-x,max(0,top-y+max(0,y-1.5)*.5*(1+x*.3)),z];
  k.warp(turned,()=>car(k,g,{...o,belly:true,damage:'tail'}));
 }else if(pose==='side'){
  k.warp((x,y,z)=>[max(-.825,min(.825,.8-y)),max(0,.935+x),z],()=>car(k,g,{...o,side:1,belly:true}));
 }else car(k,g,{...o,side:pose==='caved'?1:o.side,damage:pose});
}
export const carModels={carShell};
export const crashModels={roofCar:(k,lod,v)=>crash(k,lod,v,'roof'),sideCar:(k,lod,v)=>crash(k,lod,v,'side'),
 crushedCar:(k,lod,v)=>crash(k,lod,v,'caved'),smashedCar:(k,lod,v)=>crash(k,lod,v,'smashed')};
