import {coach,metal as M,sides,tint} from './coachwork.js';
import {cab} from './plant.js';
// Separate rigid castings, built once. All the arm castings point along
// local +Z, with an X-axis pin at the origin of each rotating joint.
const gold='#f0a829',light=tint(gold,.25),deep=tint(gold,-.28),half=Math.PI/2;
function digTracks(k){
 const g=coach(k,0);
 for(const s of sides)g.track(s,1.08,0,4.03,.94,.7,M.iron);
 k.box(0,.55,0,1.7,.4,2.1,M.dark,.05);
 k.cyl(0,.93,0,1.0,.3,M.iron,22);
 k.cyl(0,1.08,0,1.1,.08,M.steel,22);
 for(let i=0;i<14;i++)k.ball(1.04*Math.cos(i*Math.PI/7),1.11,1.04*Math.sin(i*Math.PI/7),.045,.04,.045,M.dark,5);
}
function digCab(k){
 const g=coach(k,0);
 // Turntable house with a fat rounded counterweight.
 g.upward([[1.1,1.32,-2.08,1.72,.3],[1.18,1.4,-2.16,1.78,.32],[1.44,1.4,-2.16,1.78,.32],[1.54,1.34,-2.1,1.72,.3]],gold);
 g.upward([[1.5,1.38,-2.15,-.34,.34],[2.16,1.37,-2.15,-.34,.36],[2.29,1.3,-2.08,-.4,.34],[2.34,1.14,-1.92,-.54,.28]],gold);
 k.box(0,1.48,-2.14,2.1,.12,.09,deep,.03);
 k.box(0,1.95,-2.15,1.6,.36,.05,light,.025);
 for(let i=-3;i<=3;i++)k.box(i*.21,1.95,-2.18,.1,.32,.02,M.dark,0,0,0,.5);
 for(const s of sides){
  g.louvers(s,1.37,1.78,-1.0,.32,.85,5,deep);g.handle(s,1.385,1.78,-1.65,.2);
  k.box(s*.95,1.35,-2.15,.18,.1,.05,M.red,.02);
  for(const z of [-1.8,-.5])g.bolt(s*1.37,1.98,z,.034);
 }
 for(let i=0;i<5;i++)k.box(-.3,2.345,-1.62+i*.18,.95,.03,.07,M.dark);
 for(const [x,z] of [[-1,-1.72],[1,-1.72],[-1,-.7],[1,-.7]])g.bolt(x,2.34,z,.035,deep);
 g.stack(.85,2.3,-1.5,.66,.075);
 cab(k,g,-.8,1.74,3.12,[.53,-.32,1.66],[.48,-.26,1.46],M.iron,{roof:tint(gold,.1),skirt:.3,side:-1});
 // Tool locker, step and grab rail on the other side.
 k.box(1.0,1.74,.55,.62,.5,1.9,gold,.13);
 for(const z of [-.1,.55,1.2])k.box(1.315,1.78,z,.02,.26,.46,light,.008);
 g.path([[1.28,1.96,-.2],[1.28,2.34,-.2],[1.28,2.34,1.3],[1.28,1.96,1.3]],.025,M.steel,6);
 k.box(.34,1.72,.97,.5,.5,1.0,deep,.1);
}
export const BOOM=4.55,STICK=4.24;
// A tapering limb along +Z. Sections are [z, middle height, half height].
function limb(g,list,wide,c){g.along(list.map(([z,y,h,r=.07])=>[z,wide,y-h,y+h,r]),c)}
function digBoom(k){
 const g=coach(k,0);
 limb(g,[[-.22,0,.16,.1],[0,0,.25],[.9,.28,.31],[1.9,.58,.36],[2.5,.66,.36],[3.3,.42,.31],[4.3,.07,.23],[BOOM+.18,0,.14,.1]],.24,gold);
 // Welded edge strips, hydraulic lines and a work lamp.
 for(const s of sides){
  g.path([[s*.17,.3,0],[s*.17,.62,.9],[s*.17,.99,1.9],[s*.17,1.06,2.5],[s*.17,.78,3.3],[s*.17,.36,4.2]],.032,M.dark,6);
  for(const z of [.6,1.5,3.0,3.8])g.bolt(s*.245,z<2.4?z*.3:.66-(z-2.5)*.33,z,.035);
  k.box(s*.245,.42,1.25,.02,.16,.9,light,.008,-.3);
  k.box(s*.14,.95,2.22,.06,.36,.4,gold,.025);
 }
 k.cyl(-.33,.5,1.9,.1,.1,M.chrome,10,half);k.cyl(-.33,.5,1.96,.08,.02,M.lamp,10,half);
 g.pin(0,0,0,.27,.6);g.pin(0,.533,2.72,.19,.77);g.pin(0,.97,2.22,.14,.35);g.pin(0,0,BOOM,.25,.56);
}
function digStick(k){
 const g=coach(k,0);
 limb(g,[[-.76,0,.1,.06],[-.5,0,.19],[0,0,.3],[.5,.05,.3],[1.9,.1,.25],[3.2,.02,.2],[STICK+.15,0,.13,.08]],.2,gold);
 for(const s of sides){
  k.box(s*.205,.08,1.35,.02,.15,1.1,light,.008);
  for(const z of [.5,2.2,3.5])g.bolt(s*.205,.05,z,.032);
  k.box(s*.12,.36,2.12,.06,.24,.36,gold,.025);
 }
 g.path([[-.1,.34,.3],[-.1,.38,1.2],[-.1,.34,2.2],[-.1,.25,3.2]],.026,M.dark,6);
 g.pin(0,0,-.59,.17,.48);g.pin(0,.391,2.119,.13,.47);g.pin(0,0,STICK,.19,.54);
}
// Lip has five individual caps. Local (y,z) of the middle tooth tip
// is also the point the IK solver tracks throughout the cut.
export const TOOTH_Y=-.84,TOOTH_Z=-.91;
function digBucket(k){
 const g=coach(k,0),w=.62;
 const curve=[[.02,-.18],[.02,.16],[-.1,.33],[-.36,.4],[-.63,.3],[-.8,.04],[-.84,-.3],[-.83,-.66]];
 k.skin(curve.map(([a,b])=>[-w,w].map(u=>[u,a,b])),M.iron,{out:[0,-.4,5]});
 k.skin(curve.map(([a,b])=>[-w,w].map(u=>[u,-.42+(a+.42)*.86,-.1+(b+.1)*.88])),M.dark,{out:[0,-.3,-6]});
 for(const s of sides){
  k.skin([curve.map(([a,b])=>[s*w,a,b]),curve.map(()=>[s*w,-.36,-.16])],M.iron,{out:[s*5,-.4,0]});
  k.skin([curve.map(([a,b])=>[s*(w-.05),a,b]),curve.map(()=>[s*(w-.05),-.36,-.16])],M.dark,{out:[-s*5,-.4,0]});
  k.beam([s*w,0,-.2],[s*w,-.8,-.64],.09,.12,M.steel);
  k.box(s*.24,.1,.16,.1,.36,.74,gold,.035,.2);
  for(const y of [-.25,-.5])k.cyl(s*(w+.02),y,.02,.04,.04,M.steel,6,0,0,half);
 }
 k.box(0,-.82,-.62,1.3,.1,.16,M.steel,.02);
 for(const x of [-.36,0,.36])k.box(x,-.62,.33,.07,.5,.05,M.steel,0,.62);
 g.pin(0,0,0,.14,.64);g.pin(0,-.074,.481,.12,.62);
 for(let j=-2;j<=2;j++)k.box(j*.279,TOOTH_Y+.045,TOOTH_Z+.166,.15,.09,.332,M.chrome,.03);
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
  k.cyl(0,0,len*.5,r,len,color,12,half);
  k.cyl(0,0,len-.07,r*1.2,.15,M.dark,12,half);
  k.cyl(0,0,.1,r*1.15,.2,M.dark,12,half);
  k.rod([0,r*1.1,.3],[0,r*1.1,len-.2],.02,M.steel,5);
 };
}
function piston(len,r){
 return k=>k.cyl(0,0,-len*.5,r,len,M.chrome,10,half);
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
 digLift:sleeve(1.88,.11,M.iron),digRam:piston(1.83,.066),
 digReach:sleeve(1.62,.113,gold),digSlide:piston(1.537,.071),
 digCurl:sleeve(1.461,.092,M.iron),digLink:piston(1.37,.055)
};
