import {coach} from './coachwork.js';
// The eye on each drawbar ends at +depth/2, level with the tractor hitch.
export const implementSizes={flatbed:[3.05,9.2],cultivator:[4.4,3.6]};
const iron='#37474d',steel='#9aaba1',brass='#f6ae34',tire='#292931',rust='#874529';
const sides=[-1,1],h=Math.PI/2;

function tongue(k,lod,tip,base,width,y,paint){
 for(const s of sides)k.beam([s*width,y,base],[0,.55,tip-.29],.16,.18,paint);
 k.box(0,.55,tip-.23,.25,.16,.46,iron,lod?0:.05);
 if(lod<2)k.cyl(0,.65,tip-.12,.084,.08,brass,8);
 if(!lod){
  const z=base*.62+(tip-.29)*.38;
  k.box(0,y*.62+.55*.38,z,width*1.26,.11,.1,steel);
 }
}

function wheels(k,lod,z,x,r,width,paint){
 const g=coach(k,lod);
 k.cyl(0,r,z,.095,2*x,iron,lod?6:10,0,0,h);
 for(const s of sides)g.wheel(s,x,z,r,width,{hub:paint,rim:steel,cap:brass});
}

function load(k,lod,hay){
 // Two layers of tied bales or squared beams, with room at the tail.
 const top=hay?2.59:2.06,strap=hay?'#4a5e51':'#d95426';
 if(lod===2)k.box(0,(1.15+top)/2,-.72,2.28,top-1.15,5.16,hay?'#dca54c':'#b2713c');
 else if(hay){
  for(const s of sides)for(let j=-1;j<=1;j++)for(let i=0;i<2;i++){
   const z=j*1.72-.72,y=1.51+i*.72,x=s*.58;
   k.box(x,y,z,1.15,.72,1.71,(i+j)%2?'#dba349':'#eabd5d',lod?0:.113);
   if(!lod)for(const t of sides)k.box(x+t*.33,y,z,.042,.731,1.72,'#a86c2e');
  }
 }else{
  for(let i=0;i<3;i++)for(let j=-3;j<=3;j++){
   const x=j*.325,y=1.302+i*.303,z=-.72+((i+j)%2)*.076;
   k.box(x,y,z,.317,.302,5.28,(i+j)%2?'#b5733e':'#ce904f');
   if(!lod)k.box(x,y,z-2.64,.3,.294,.018,'#efbb77');
  }
 }
 for(const z of [-2.44,1]){
  k.box(0,top+.016,z,2.34,.04,.114,strap);
  for(const s of sides){
   k.beam([s*1.17,top,z],[s*1.33,1.07,z],.05,.114,strap);
   if(!lod)k.box(s*1.32,1.23,z,.1,.175,.166,brass,.028);
  }
 }
}

function flatbed(k,lod=0,v=0){
 const close=!lod,mid=lod<2,c=['#26787b','#b23e2a','#528543','#875039'][v];
 const b=(x,y,z,w,t,d,color,r=0)=>k.box(x,y,z,w,t,d,color,close?r:0);
 tongue(k,lod,4.6,2.38,.99,.87,c);
 for(const z of [-2.37,-1.26])wheels(k,lod,z,1.188,.47,.435,c);
 // Oak planks on a painted ladder frame.
 b(0,.935,-.77,2.58,.216,6.84,iron,.06);
 if(mid){
  const boards=v===3?['#996744','#aa7852','#865638']:['#c68a52','#d6a063','#b77947'];
  for(let j=-4;j<=4;j++){
   const x=j*.269;
   b(x,1.09,-.77,.258,.12,6.76,boards[(j+4)%3],.017);
   if(close)for(const z of [-3.9,2.36])k.cyl(x,1.154,z,.034,.013,iron,6);
   if(close&&v===3)b(x,1.154,j*.4-.81,.06,.014,.49+.17*Math.abs(j),rust);
  }
 }else b(0,1.09,-.77,2.42,.12,6.76,'#c68a52');
 for(const s of sides){
  b(s*.86,.708,-.77,.23,.35,6.75,c,.05);
  b(s*1.282,1.025,-.77,.152,.29,6.86,c,.04);
  k.rod([s*1.33,1.16,-4.15],[s*1.33,1.16,2.6],.05,c,mid?8:5);
  // Rolled guards over the paired wheels.
  const g=coach(k,lod);
  for(const z of [-2.37,-1.26])g.fender(s,1.25,.47,z,.53,.2,.07,.15,Math.PI-.15,c);
  b(s*1.15,1.639,2.54,.165,1.28,.162,c,.043);
  if(mid){
   b(s*1.26,.698,-2.98,.42,.62,.08,tire);
   b(s*1.211,.98,-4.22,.26,.155,.12,'#dc3925',.034);
   for(const z of [-3.79,-.46,.71,2.32])b(s*1.368,1.05,z,.052,.091,.24,brass);
  }
  // The twin loading ramps are folded up on their hinges.
  const x=s*.794;
  k.cyl(x,1.06,-4.283,.118,.901,iron,mid?10:6,0,0,h);
  for(const t of sides)b(x+t*.339,1.795,-4.305,.14,1.57,.182,c,.039);
  if(mid)for(let j=0;j<5;j++)b(x,1.29+j*.294,-4.3,.69,.124,.112,j===4?brass:steel);
  else b(x,1.8,-4.29,.66,1.43,.097,steel);
 }
 for(const y of [1.46,2.19])b(0,y,2.54,2.39,.157,.16,c,.036);
 if(close)for(const i of [-1,0,1])b(i*.56,1.64,2.54,.083,1.09,.085,steel);
 if(v===1||v===2)load(k,lod,v===2);
 // Support the unhitched trailer on its drop leg.
 if(v===3){
  b(.37,.325,3.55,.145,.65,.14,iron);
  b(.37,.044,3.55,.41,.088,.36,steel);
  if(close)b(.37,.75,3.55,.32,.065,.08,brass);
 }
}

function cultivator(k,lod=0,v=0){
 const mid=lod<2,c=['#c3452b','#ef9b28','#27868b','#985037'][v];
 tongue(k,lod,1.8,.14,.86,.79,c);
 wheels(k,lod,-.43,1.89,.43,.347,c);
 // Hinged wings carry two offset rows of chisels followed by a packer.
 for(const z of [.18,-.964])k.box(0,.786,z,4.26,.188,.2,c,lod?0:.04);
 for(const s of sides){
  for(const x of [.79,1.591])k.box(s*x,.79,-.43,.163,.19,1.49,c);
  k.box(s*1.59,.58,-.43,.157,.4,.253,iron);
  k.beam([s*.79,.86,-.98],[s*.52,1.281,-.29],.139,.146,c);
  k.beam([s*.52,1.281,-.29],[s*.79,.84,.18],.139,.146,c);
  k.beam([s*1.59,.79,-1],[s*1.59,.314,-1.46],.141,.141,iron);
  if(mid){
   k.cyl(s*.88,.92,-.41,.088,1.47,iron,8,h);
   for(const z of [.18,-.964])k.cyl(s*.88,.92,z,.122,.246,brass,8,h);
  }
 }
 k.box(0,1.29,-.29,1.226,.146,.167,c);
 k.cyl(0,.303,-1.456,lod?.303:.263,4.065,iron,mid?12:8,0,0,h);
 if(!lod)for(let i=-8;i<=8;i++)k.cyl(i*.239,.303,-1.456,.303,.06,steel,12,0,0,h);
 for(let j=-5;j<=5;j++){
  const x=j*.385,z=j%2?-.964:.18;
  k.beam([x,.78,z],[x,.102,z-.284],.092,.103,iron);
  if(mid){
   k.box(x,.064,z-.246,.211,.127,.27,steel,lod?0:.044);
   if(!lod)k.cyl(x,.903,z,.066,.076,brass,6);
  }
 }
}

export const implementModels={flatbed,cultivator};
