// Separate rigid castings, built once. All the arm castings point along
// local +Z, with an X-axis pin at the origin of each rotating joint.
const gold='#f6aa26',light='#ffca47',orange='#c56316',iron='#374850',rubber='#282933';
const steel='#a5b6b7',chrome='#dae7de',cream='#fff0be',windowBlue='#255368';
const sides=[-1,1],half=Math.PI/2;
function pin(k,y,z,r=.23,w=.64){
 k.cyl(0,y,z,r,w,gold,16,0,0,half);
 k.cyl(0,y,z,r*.68,w+.06,iron,12,0,0,half);
 k.cyl(0,y,z,r*.36,w+.11,steel,6,0,0,half);
}
function digTracks(k){
 k.box(0,.56,0,2.28,.65,2.96,iron,.17);
 k.cyl(0,.99,0,1.12,.3,rubber,20);
 k.cyl(0,1.08,0,1.17,.11,steel,20);
 for(const s of sides){
  const x=s*1.07;
  k.box(x,.47,0,.71,.94,4.03,rubber,.32);
  k.box(x+s*.343,.49,0,.054,.58,3.74,'#141f26',.024);
  for(let n=-2;n<=2;n++){
   const z=n*.74;
   k.cyl(s*1.44,.47,z,.284,.096,iron,14,0,0,half);
   k.cyl(s*1.5,.47,z,.161,.06,gold,10,0,0,half);
   k.cyl(s*1.54,.47,z,.075,.032,steel,6,0,0,half);
  }
  for(let n=-6;n<=6;n++)k.box(x,.935,n*.266,.74,.058,.156,iron);
  for(const d of sides)for(let n=-3;n<=3;n++){
   k.box(x,.47+.427*Math.sin(.425*n),d*(1.567+.454*Math.cos(.425*n)),.74,.128,.061,iron,0,-d*n*.425);
  }
 }
}
function digCab(k){
 k.box(0,1.32,-.14,2.85,.53,3.91,gold,.21);
 k.box(0,1.48,-.16,2.78,.083,3.96,orange,.04);
 k.box(0,1.91,-1.24,2.8,.91,1.85,gold,.27);
 k.box(0,1.85,-2.143,2.36,.37,.096,iron,.044);
 k.box(.97,1.99,.33,.83,.88,2.32,gold,.13);
 for(let i=-2;i<=2;i++){
  k.box(1.393,2,.34+i*.189,.035,.48,.095,iron);
  k.box(-.33,2.375,-1.17+i*.169,1.22,.052,.088,iron);
  k.box(i*.346,1.85,-2.202,.16,.32,.026,light,0,0,-.33);
 }
 k.cyl(.85,2.58,-1.28,.103,.69,iron,10);
 k.cyl(.85,2.92,-1.28,.13,.103,rubber,10);
 k.box(.335,1.74,.97,.69,.56,1.23,iron,.103);
 // Cab is to the left of the boom. The frosted sunroof, safety rails
 // and the yellow hood distinguish the turret from the fixed tracks.
 k.box(-.761,2.34,.64,1.136,1.664,1.948,windowBlue,.138);
 k.box(-.761,3.158,.64,1.307,.191,2.116,gold,.084);
 k.box(-.761,3.259,.46,.82,.041,.896,iron,.018);
 k.box(-.761,3.285,.46,.665,.019,.717,'#507d86');
 k.box(-.761,2.59,1.62,1.01,.15,.02,'#6797a6');
 for(const s of sides){
  k.box(-.761+s*.535,2.36,.35,.099,1.53,.11,iron);
  for(const t of sides)k.box(-.761+s*.501,2.36,.64+t*.922,.115,1.53,.124,iron);
  k.box(-.761+s*.45,3.064,1.676,.25,.167,.128,cream,.052);
  k.box(-1.447,1.282+s*.116,.593,.212,.062,1.33,iron);
  k.box(-1.4,2.24,.617+s*.69,.061,.94,.063,light);
 }
 k.box(-1.406,2.705,.617,.081,.074,1.443,light);
 k.cyl(-.35,3.302,-.118,.136,.108,rubber,12);
 k.ball(-.35,3.412,-.118,.111,.148,.111,'#ff7419');
}
export const BOOM=4.55,STICK=4.24;
function digBoom(k){
 const neck=[0,.71,2.32],end=[0,0,BOOM];
 k.beam([0,0,0],neck,.513,.613,gold);
 k.beam(neck,end,.504,.522,gold);
 k.cyl(0,.71,2.32,.307,.518,gold,14,0,0,half);
 for(const s of sides){
  const x=s*.172;
  k.rod([x,.58,.82],[x,1.056,2.29],.032,iron);
  k.rod([x,1.056,2.29],[x,.453,4.089],.032,iron);
  k.box(x*1.54,.58,1.91,.032,.224,.411,orange,0,-.297);
  k.box(x*1.54,.58,2.731,.032,.183,.424,cream,0,.31);
 }
 pin(k,0,0,.284);
 pin(k,.533,2.72,.2,.768);
 pin(k,.97,2.22,.154,.348);
 pin(k,0,BOOM,.254);
}
function digStick(k){
 k.box(0,0,1.75,.428,.461,4.872,gold,.119);
 k.box(0,.158,1.12,.442,.241,2.12,gold,.085);
 k.box(0,0,.05,.456,.591,.786,gold,.115);
 k.box(0,.216,2.17,.368,.438,.617,gold,.083);
 pin(k,0,-.59,.189,.481);
 pin(k,.391,2.119,.147,.468);
 pin(k,0,STICK,.201,.589);
}
// Lip has five individual caps. Local (y,z) of the middle tooth tip
// is also the point the IK solver tracks throughout the cut.
export const TOOTH_Y=-.84,TOOTH_Z=-.91;
function digBucket(k){
 k.box(0,-.422,.227,1.278,.941,.255,iron,.119,-.076);
 k.box(0,-.822,-.186,1.296,.181,1.01,iron,.085,-.043);
 k.box(0,-.792,-.553,1.347,.141,.181,'#748787',.031);
 for(const s of sides){
  k.box(.592*s,-.432,-.091,.124,.792,.71,iron,.061,.288);
  k.box(.615*s,-.548,-.288,.066,.614,.446,iron,.032,.466);
  k.box(.246*s,.018,.152,.177,.291,.796,gold,.069,.256);
 }
 pin(k,-.074,.481,.131,.763);
 for(let j=-2;j<=2;j++)k.box(j*.279,TOOTH_Y+.045,TOOTH_Z+.166,.168,.09,.332,steel,.019);
}
function digLoad(k){
 const edge=[[-.54,-.23,-.33],[-.49,-.12,.31],[.38,-.17,.3],[.553,-.25,-.41]];
 const rim=[[-.544,.16,-.176],[-.327,.19,.236],[.436,.134,.158],[.431,.21,-.266]];
 const crest=[.041,.411,-.275];
 for(let j=0;j<4;j++){
  const n=(j+1)%4;
  k.quad(edge[j],edge[n],rim[n],rim[j],'#804228');
  k.tri(rim[j],rim[n],crest,j%2?'#a56136':'#95562c');
 }
 for(const [x,y,z,r,c] of [[-.248,.277,-.286,.164,'#914f26'],[-.18,.277,.054,.124,'#be743f'],
   [.133,.346,-.183,.13,'#9d5b34'],[.304,.26,-.263,.137,'#7f4929'],[.214,.196,.102,.09,'#b17148']])
  k.ball(x,y,z,r,r*.82,r,c,5);
}
function digClod(k){
 k.ball(0,0,0,.184,.137,.169,'#884623',6);
 k.ball(.076,.056,.049,.112,.099,.098,'#aa643b',5);
}
function sleeve(len,r,color){
 return k=>{
  k.cyl(0,0,len*.5,r,len,color,10,half);
  k.cyl(0,0,len-.091,r*1.215,.147,iron,10,half);
  k.cyl(0,0,.174,r*1.088,.098,steel,10,half);
 };
}
function piston(len,r){
 return k=>k.cyl(0,0,-len*.5,r,len,chrome,10,half);
}
// Loose dirt, one metre from the middle to the toe, scaled by its weight.
function spoilHeap(k){
 const n=12,ring=(r,y,j)=>{const a=j*Math.PI/6,w=r*(1+.07*Math.sin(3*a)+.05*Math.cos(5*a));return [w*Math.sin(a),y,w*Math.cos(a)]};
 for(let j=0;j<n;j++){
  const tone=['#713a20','#7f4426','#67351d'][j%3];
  k.quad(ring(1,0,j),ring(1,0,j+1),ring(.5,.36,j+1),ring(.5,.36,j),tone);
  k.tri(ring(.5,.36,j),ring(.5,.36,j+1),[.06,.66,-.04],'#8b4c2b');
 }
 for(let j=0;j<11;j++){const a=2.4*j,r=.5+.045*j;k.ball(r*Math.sin(a),.66*(1-r)*.9,r*Math.cos(a),.05,.045,.05,'#97603b',5)}
}
// The same dirt in the bed of a dump truck.
function dirtLoad(k){
 k.box(0,2.2,-1.17,1.96,.34,4.3,'#713a20',.1);
 for(const [x,z,r] of [[-.2,-2.4,.72],[.1,-1.3,.84],[-.1,-.2,.7]])k.ball(x,2.34,z,r,.45,r,'#7f4426',8);
 for(let j=0;j<9;j++)k.ball(.8*Math.sin(j*2.3),2.55,-1.2+1.7*Math.cos(j*1.7),.14,.12,.14,'#97603b',5);
}
export const diggerModels={
 spoilHeap,dirtLoad,
 digTracks,digCab,digBoom,digStick,digBucket,digLoad,digClod,
 digLift:sleeve(1.88,.11,iron),digRam:piston(1.83,.066),
 digReach:sleeve(1.62,.113,gold),digSlide:piston(1.537,.071),
 digCurl:sleeve(1.461,.092,iron),digLink:piston(1.37,.055)
};
