import {coach,metal as M,sides,tint} from './coachwork.js';
// Motorcycles and the farm quad, with the same round metal as the cars.
const {PI,sin,cos,max,min}=Math,H=PI/2;
export const bikeSizes={fallenBike:[1.42,2.35],motorbike:[.98,2.35]};
export const quadSizes={quad:[1.38,2.32]};
const paints=['#c4422c','#4b9097','#dc9f2b','#8d5238'];
const leather='#5b3a2b';
function motorbike(k,lod=0,v=0,down=false){
 const g=coach(k,lod),{near,mid}=g,c=paints[v],hi=tint(c,.25),lo=tint(c,-.3),worn=v===3,R=.34,nc=near?.03:0;
 for(const s of sides){
  const z=s*.765,seg=near?20:mid?11:7;
  g.lathe(1,0,R,z,near?[[-.05,R*.76],[-.085,R*.9],[-.04,R*.985],[.04,R*.985],[.085,R*.9],[.05,R*.76]]:[[-.08,R*.72],[-.06,R*.985],[.06,R*.985],[.08,R*.72]],M.tyre,seg);
  if(!near)k.cyl(0,R,z,R*.74,.05,M.iron,seg,0,0,H);
  else{
   k.ring(0,R,z,R*.74,.022,M.chrome,18,5,0,H);
   for(let i=0;i<12;i++){const a=i*PI/6;k.rod([(i%2-.5)*.1,R+.05*cos(a),z+.05*sin(a)],[0,R+R*.74*cos(a+.2),z+R*.74*sin(a+.2)],.007,M.chrome,3)}
  }
  if(mid)k.cyl(0,R,z,.07,.17,M.chrome,near?10:6,0,0,H);
  // Deep valanced fenders.
  if(s>0)g.fender(1,0,R,z,R+.005,.1,.055,.35,2.75,c);else g.fender(1,0,R,z,R+.005,.115,.06,.5,3.0,c);
 }
 for(const s of sides){
  k.rod([s*.105,R,.765],[s*.1,.98,.5],.032,M.chrome,near?8:5);if(mid)k.rod([s*.105,.62,.66],[s*.1,1.02,.48],.045,c,near?8:5);
  k.rod([s*.11,R,-.765],[s*.1,.42,.05],.028,M.dark,near?6:4);if(mid)k.rod([s*.12,.42,-.72],[s*.12,.78,-.5],.03,M.chrome,near?7:4);
 }
 // Cradle, finned engine and gearbox.
 k.box(0,.4,-.02,.26,.2,.62,M.iron,near?.06:0);
 if(mid){
  for(const t of sides){
   k.group(0,.52,.06,t*.42,0,0,()=>{k.cyl(0,.13,0,.1,.28,M.steel,near?12:7);if(near)for(let i=0;i<5;i++)k.cyl(0,.04+i*.05,0,.125,.018,M.chrome,12);k.cyl(0,.29,0,.09,.06,M.dark,near?10:6)});
  }
  k.cyl(0,.42,-.16,.13,.34,M.chrome,near?12:7,0,0,H);k.cyl(.0,.42,.1,.1,.36,M.chrome,near?12:7,0,0,H);
  if(!down||true)g.path([[.14,.56,.16],[.2,.36,.2],[.2,.3,-.1],[.2,.32,-.98]],.034,M.chrome,near?7:4);
  k.cyl(.2,.32,-.78,.052,.5,M.chrome,near?10:6,H,0,0,.04);
 }else k.box(0,.58,.05,.2,.3,.4,M.steel);
 // Teardrop tank and sprung saddle.
 g.along([[-.17,.05,.76,.9,.04,.01],[-.02,.13,.72,.96,.1,.02],[.2,.17,.72,1.0,.12,.02],[.36,.14,.76,.99,.1,.02],[.45,.05,.82,.94,.04,.01]],c);
 if(near){k.cyl(0,1.01,.2,.035,.03,M.chrome,8);for(const s of sides)k.ball(s*.155,.88,.16,.02,.05,.1,M.cream,7)}
 k.ball(0,.83,-.34,.17,.055,.2,leather,near?12:7);if(mid){k.ball(0,.85,-.47,.19,.07,.12,leather,near?10:6);k.ball(0,.84,-.74,.13,.045,.15,leather,near?10:6);for(const s of sides)k.cyl(s*.09,.74,-.47,.025,.12,M.steel,6)}
 // Lamp, bars, grips and mirrors.
 k.ball(0,1.02,.6,.125,.125,.14,mid?M.chrome:M.lamp,near?12:mid?8:6);
 if(mid)k.ball(0,1.02,.67,.105,.105,.09,M.lamp,near?12:7);
 const low=down?.36:.46,bar=s=>[[0,1.08,.47],[s*.16,1.16,.44],[s*(low-.1),1.22,.3],[s*low,1.17,.18]];
 for(const s of sides){
  g.path(bar(s),.018,M.chrome,near?6:4);k.rod(bar(s)[2],bar(s)[3],.03,M.tyre,near?7:5);
  if(near){k.rod([s*(low-.12),1.22,.32],[s*(low-.06),1.35,.34],.009,M.chrome,4);k.ball(s*(low-.06),1.37,.34,.055,.04,.018,M.chrome,8)}
  if(mid&&!down)k.group(s*.235,.58,-.72,0,0,s*.05,()=>{k.box(0,0,0,.14,.26,.36,leather,near?.045:0);if(near){k.box(s*.02,.09,0,.13,.1,.375,tint(leather,.12),.035);for(const t of sides)k.box(s*.085,.03,t*.09,.02,.07,.03,M.brass)}});
 }
 if(mid){k.cyl(0,.72,-1.1,.045,.05,M.red,near?9:5,H);if(!down)k.beam([-.1,.34,-.1],[-.28,.01,-.16],.03,.03,M.steel)}
 if(near){k.box(0,.58,-1.155,.17,.11,.015,M.brass);if(worn)k.ball(.02,1.02,.28,.07,.012,.08,M.rust,7)}
}
function fallenBike(k,lod,v){
 k.warp((x,y,z)=>[max(-.705,min(.705,.64-y)),max(0,.3+x),z],()=>motorbike(k,lod,v,true));
}
function quad(k,lod=0,v=0){
 const g=coach(k,lod),{near,mid}=g,c=['#d64328','#40898c','#e8a525','#708e43'][v%4],hit=v>=4,lo=tint(c,-.3),nc=near?.03:0,side=v%2?-1:1;
 for(const s of sides)for(const z of [-.7,.7])g.wheel(s,.5,z,.34,.3,{hub:M.steel,rim:M.chrome,lugs:true,flat:hit&&z>0&&s===side,bent:hit&&z>0&&s===side?.3:0});
 if(mid)for(const z of [-.7,.7])k.cyl(0,.34,z,.05,.8,M.dark,near?7:5,0,0,H);
 const body=()=>{
  k.box(0,.42,0,.44,.2,1.7,M.dark,nc);
  for(const s of sides){
   g.fender(s,.47,.34,.7,.385,.2,.065,.0,PI*.95,c);g.fender(s,.47,.34,-.7,.385,.2,.065,.1,PI*1.0,c);
   k.box(s*.42,.36,0,.3,.05,.62,M.iron);if(near)for(let i=-2;i<=2;i++)k.box(s*.42,.395,i*.11,.24,.02,.03,M.steel);
   g.lamp(s*.3,.78,1.02,.075,{out:hit&&s===side});
   if(mid)k.cyl(s*.34,.72,-1.03,.05,.05,M.red,near?9:6,H);
   g.path([[0,1.0,.38],[s*.16,1.12,.34],[s*.4,1.1,.2]],.02,M.dark,near?6:4);k.rod([s*.3,1.11,.25],[s*.43,1.09,.18],.032,M.tyre,near?8:5);
  }
  // Nose cowl, tank and long seat.
  g.along(g.roll([[.3,.2,.62,.98,.12,.02],[.7,.25,.6,.92,.13,.03],[.95,.2,.6,.82,.12,.02]],.07),c);
  g.along([[-.05,.13,.66,.9,.08],[.3,.19,.64,.99,.11]],c);
  g.along(g.roll([[-.86,.19,.72,.9,.08,.01],[-.5,.2,.72,.88,.08,.01],[-.02,.15,.72,.92,.07,.01]],.05,undefined,true),leather);
  if(mid){
   k.box(0,.55,0,.34,.24,.44,M.iron,near?.05:0);if(near)for(let i=0;i<4;i++)k.box(0,.49+i*.045,0,.38,.018,.4,M.steel);
   k.box(0,.68,1.02,.32,.14,.04,M.well,near?.015:0);
   // Racks front and back.
   for(const [z,y,d] of [[-.84,.96,.44],[.84,.97,.26]]){
    for(const s of sides){k.rod([s*.42,y,z-d/2],[s*.42,y,z+d/2],.02,M.iron,near?6:4);k.rod([s*.3,y,z],[s*.3,.75,z],.016,M.iron,4)}
    for(let i=0;i<4;i++)k.rod([-.42,y,z+(i/3-.5)*d],[.42,y,z+(i/3-.5)*d],.018,M.iron,near?6:4);
   }
   g.path([[-.3,.5,1.06],[-.32,.66,1.11],[.32,.66,1.11],[.3,.5,1.06]],.028,M.steel,near?7:4);
  }
  if(near){k.cyl(.0,1.03,.3,.06,.04,M.cream,10,.4);k.cyl(0,1.0,.1,.035,.03,M.chrome,8);k.cyl(.26,.55,-.7,.05,.5,M.chrome,8,H);k.box(-.1,1.03,-.84,.34,.12,.26,'#b9854c',.04);k.box(-.1,1.03,-.84,.05,.13,.275,leather)}
 };
 if(hit)k.warp((x,y,z)=>{const u=max(0,min(1,(z-.15)/.9)),e=max(0,x*side);return [max(-.685,min(.685,x-side*u*e*.3)),y+u*e*.5*max(0,y-.4)-u*max(0,-x*side)*.12*y,min(1.155,z-u*.08*(1+x*side))]},body,near?.3:0);else body();
}
export const bikeModels={motorbike,fallenBike};
export const quadModels={quad};
