import {aged,openDoor,breach} from './decay.js';
// The signs tilt toward the elevated camera. Even the distant mesh retains
// the marquee star, the diner cup or the repair shop's spare wheel.
const gold='#ffc142', cream='#fff0bf', glass='#254157', sky='#619aa6';
const ink='#363342', teal='#217978', iron='#3a454c', brick='#bb4638';
const pair=[-1,1], half=Math.PI/2;

export function storefront(k,lod=0,variant=0){
 const stage=variant>>3;
 k=aged(k,stage);
 const v=(variant&7)%3, near=lod===0, far=lod===2;
 const h=[5.22,5.55,3.6][v];
 const wall=['#db8258','#78bba1','#ebc081'][v];
 const trim=['#a9353e',teal,'#356493'][v], roof=['#524c5c','#795e52','#4087a0'][v];
 const box=(x,y,z,w,b,d,col,r=0,rx=0)=>k.box(x,y,z,w,b,d,col,near?r:0,rx);
 const round=(x,y,z,r,b,col,n,rx=0,top=r)=>k.cyl(x,y,z,r,b,col,far?8:n,rx,0,0,top);
 const sign=(x,y,z,r,c)=>round(x,y,z,r,.092,c,10,half);
 // The main frontage is at z=2.25. The cap, stoop and awnings project beyond it.
 box(0,h/2+.003,-.71,7.57,h-.006,5.92,wall,.12);
 box(0,.24,-.71,7.7,.48,6.03,trim,.06);
 box(0,h,-.71,7.99,.29,6.37,cream,.088);
 box(0,h+.18,-.71,7.73,.2,6.11,roof,.075);
 if(!far){
  box(0,.069,3.05,7.82,.138,1.7,'#c2ac90',.061);
  box(0,.51,-.71,7.78,.105,6.13,cream);
  for(const s of pair){
   box(3.63*s,h*.49,2.24,.29,h*.94,.24,trim,.05);
   box(3.74*s,h*.49,-3.61,.225,h*.94,.22,trim);
   for(const z of [-2.01,.43]){
    box(s*3.791,2.04,z,.113,1.38,1.58,cream);
    box(s*3.86,2.04,z,.067,1.15,1.35,glass);
    box(s*3.91,2.31,z,.059,.075,1.41,trim);
    if(near)box(s*3.92,2.04,z,.055,1.2,.06,cream);
   }
   box(s*2.3,1.85,-3.683,1.62,1.23,.073,glass);
   box(s*2.3,1.28,-3.744,1.83,.116,.226,cream);
  }
  box(.2,1.22,-3.691,1.35,2.4,.116,trim);
  // Roof equipment, including a louvered vent.
  box(-2.35,h+.53,-2.32,1.65,.54,1.22,iron,.082);
  box(-2.35,h+.79,-2.32,1.71,.095,1.28,'#b3b9ad');
  round(-2.35,h+.85,-2.32,.488,.059,ink,12);
  for(let i=-2;i<=2;i++)box(-2.35+i*.161,h+.894,-2.32,.042,.055,.95,iron);
  if(near){
   for(const x of [-3.66,3.66])for(const y of [1.09,2.74])sign(x,y,2.37,.065,iron);
   box(2.8,h+.65,-2.48,.62,.79,.59,iron);
   box(2.8,h+1.04,-2.48,.79,.17,.79,trim,.064);
  }
 }
 if(stage===2)breach(k,lod,2.22,h+.3,-.59,2.45,2.42,-half,true);
 function door(x){
  if(stage)return openDoor(k,lod,x,1.35,2.38,1.32,2.41,trim,x>0?-1:1);
  box(x,1.35,2.325,1.38,2.46,.16,trim,.046);
  box(x,1.62,2.425,1.05,1.54,.06,glass);
  if(!far){
   box(x,2.02,2.48,1.02,.54,.054,sky);
   box(x,.86,2.5,1.075,.11,.1,cream);
   box(x+.426,1.17,2.53,.067,.38,.085,gold,.031);
   if(near)box(x,.396,2.428,1.13,.36,.05,iron);
  }
 }
 function pane(x,w){
  if(stage===2)breach(k,lod,x,1.56,2.573,Math.min(w,1.95),1.86);
  box(x,1.56,2.33,w,1.98,.175,glass);
  if(!far){
   box(x,2.12,2.431,w-.09,.72,.06,sky);
   box(x,1.81,2.483,w,.094,.094,cream);
   box(x,.577,2.442,w+.15,.13,.34,cream);
   if(near)for(const s of pair)
    k.beam([x+.3*s-.19,1.15,2.441],[x+.3*s+.19,1.59,2.441],.071,.029,sky);
  }
 }
 if(v===0){
  // Art deco cinema. Brass wings run from the marquee to the rooftop fin.
  for(const s of pair){
   door(.727*s);pane(2.56*s,1.68);
   box(1.75*s,4.62,2.267,2.83,2.68,.36,trim,.063);
   box(1.47*s,4.95,2.449,1.98,2.98,.286,brick,.048);
   box(1.51*s,5.6,2.618,.19,2,.157,gold);
   if(!far){
    for(let i=0;i<3;i++)box((2.12+.31*i)*s,5.22-i*.255,2.545,.16,1.53-.5*i,.123,cream);
    box(2.56*s,1.46,2.447,1.1,1.31,.068,s<0?'#279897':brick);
    sign(2.56*s,1.68,2.512,.355,gold);
    box(2.56*s,1.02,2.53,.76,.1,.068,cream);
   }
  }
  box(0,5.48,2.357,2.26,3.66,.67,ink,.123);
  box(0,5.52,2.647,1.93,3.83,.236,trim,.11);
  box(0,3.28,3.077,7.71,1.295,1.69,trim,.188);
  box(0,3.29,3.17,7.79,.85,1.6,cream,.078);
  box(0,3.92,3.074,7.8,.142,1.768,gold,.064);
  if(!far){
   box(0,2.646,3.074,7.8,.14,1.768,gold,.064);
   // Changeable raised type on the marquee.
   const glyphs=['ltb','itb','lr','ltmb','lr','lrm'];
   glyphs.forEach((glyph,i)=>{
    const cx=(i-2.5)*.863;
    const bar=(x,y,w,h,angle=0)=>k.box(cx+x,3.29+y,3.982,w,h,.025,ink,0,0,0,angle);
    if(glyph.includes('l'))bar(-.222,0,.124,.664);
    if(glyph.includes('r'))bar(.222,0,.124,.664);
    if(glyph.includes('i'))bar(0,0,.134,.664);
    if(glyph.includes('t'))bar(0,.262,.54,.13);
    if(glyph.includes('m'))bar(0,0,.469,.109);
    if(glyph.includes('b'))bar(0,-.262,.54,.13);
    if(i===2)bar(0,0,.127,.695,.632);
    if(i===4)for(const side of pair)bar(.111*side,.137,.12,.421,-side*.537);
    if(i===5)bar(0,.262,.477,.135);
   });
   for(const s of pair)for(const y of [3.15,3.405])box(3.08*s,y,3.982,.615,.11,.026,brick);
   if(near)for(let i=-8;i<=8;i++)for(const y of [2.689,3.91])sign(i*.42,y,3.928,.068,cream);
  }
  k.group(0,5.93,2.926,-.443,0,0,()=>{
   round(0,0,0,1.38,.36,ink,20,half);
   round(0,0,.19,1.229,.102,brick,18,half);
   function point(i,r){return [Math.sin(i*Math.PI/5)*r,Math.cos(i*Math.PI/5)*r,.263]}
   for(let i=0;i<10;i++){
    const a=point(i,i%2?.522:1.136),b=point(i+1,i%2?1.136:.522);
    k.tri([0,0,.553],b,a,i%2?cream:gold);
    if(near)sign(a[0]*1.1,a[1]*1.1,.265,.081,cream);
   }
  });
 }else if(v===1){
  // Diner with apartment above. Wide canvas awning and an enamel cup.
  door(2.676);pane(-.91,4.98);
  box(0,3.21,2.265,7.69,.21,.29,cream);
  for(const x of [-2.51,0,2.51]){
   box(x,4.367,2.248,1.536,1.859,.104,glass);
   if(!far){
    box(x,4.846,2.33,1.332,.719,.088,sky);
    box(x,4.367,2.393,.084,1.802,.066,cream);
    box(x,3.483,2.355,1.834,.156,.312,trim);
    box(x-.13,1.57,2.487,.094,1.87,.11,cream);
    if(near)for(const s of pair)box(x+s*.922,4.364,2.34,.234,1.833,.174,trim,.054);
   }
  }
  for(let i=-5;i<=5;i++){
   const col=i%2?'#e35632':cream;
   box(.71*i,2.871,3.053,.71,.19,1.768,col,0,.34);
   if(!far)box(.71*i,2.451,3.858,.716,.29,.158,col,.05);
  }
  if(!far)round(0,h+.337,.2,1.956,.164,trim,20);
  round(0,h+.49,.2,1.902,far?.42:.175,cream,20,0,2.034);
  round(0,h+1.248,.2,.934,1.4,gold,18,0,1.346);
  if(!far)round(0,h+1.982,.2,1.332,.091,cream,18);
  round(0,h+(far?1.96:2.042),.2,1.167,.047,'#543028',18);
  k.ring(1.269,h+1.31,.2,.558,.178,gold,far?7:14,far?4:6);
  if(!far){
   k.ring(0,h+2.072,.2,.84,.054,'#bc8456',16,4,half);
   k.ring(0,h+1.675,.2,1.267,.078,cream,16,5,half);
  }
 }else{
  // Service bays with roll-up doors, blue steel fascia and spare-wheel sign.
  door(-2.78);
  for(const x of [-.618,2.121]){
   box(x,1.485,2.293,2.545,2.812,.129,iron);
   if(stage){
    box(x,1.39,2.374,2.33,2.64,.131,'#252327');
    const raised=x>0?.38:1.01;
    box(x,2.78-raised/2,2.457,2.32,raised,.079,'#98a4a2');
    if(!far)for(let y=.15;y<raised;y+=.24)box(x,2.786-y,2.516,2.24,.04,.05,iron);
    continue;
   }
   box(x,1.59,2.398,2.33,2.53,.157,'#aac4c3');
   box(x,2.058,2.49,2.123,.573,.08,glass);
   if(!far){
    for(let i=0;i<6;i++)box(x,.49+.217*i,2.495,2.29,.045,.052,'#748f92');
    for(const i of pair)box(x+i*.446,2.059,2.558,.087,.561,.064,cream);
    for(const i of pair)box(x+i*1.286,.6,2.59,.149,1.17,.265,gold,.073);
   }
  }
  box(0,3.36,3.06,7.91,.491,1.82,trim,.101);
  box(0,3.354,3.09,7.966,.175,1.817,gold);
  box(0,h+.444,1.648,6.081,.447,1.066,trim,.062);
  k.group(-.23,5.391,1.666,-.46,0,0,()=>{
   round(0,0,0,.98,.586,cream,16,half);
   round(0,0,.313,.759,.126,trim,14,half);
   round(0,0,.467,.357,.228,gold,12,half);
   k.ring(0,0,0,1.233,.465,iron,far?10:18,far?5:8);
   if(!far){
    for(let i=0;i<6;i++)sign(.554*Math.cos(i*Math.PI/3),.554*Math.sin(i*Math.PI/3),.414,.093,cream);
    if(near)for(let i=0;i<18;i++){
     const a=i*Math.PI/9;
     k.box(1.658*Math.sin(a),1.658*Math.cos(a),0,.206,.113,.572,ink,.039,0,0,-a);
    }
   }
  });
  if(!far)for(const s of pair){
   for(let i=0;i<3;i++)box(s*2.48,h+.53+i*.231,1.661,2.252-i*.424,.164,.299,i%2?cream:gold);
  }
 }
}
