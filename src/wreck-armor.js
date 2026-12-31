// Match the parked fleet's axes and envelopes. Even variants lose the
// entire turret, so a thrown turret can occupy its own patch of ground.
export const wreckSizes={tankWreck:[3.6,8],humveeWreck:[2.4,4.9],thrownTurret:[3,6.4]};
const black='#19191e',coal='#302d31',iron='#504849',steel='#92877b',ash='#b5a893';
const rust='#a1532d',scoria='#68372b',half=Math.PI/2,sides=[-1,1];
const finishes=['#797849','#967143','#687179','#724432'];

function tools(k,lod,v){
 const near=lod===0,mid=lod<2,paint=finishes[v],n=near?16:8;
 const box=(x,y,z,w,h,d,c,b=0,...angles)=>k.box(x,y,z,w,h,d,c,near?b:0,...angles);
 // Torn edges curl away from a dark opening. Preserve the hole at low detail.
 function breach(x,y,z,r){
  const teeth=[.77,.91,.58,.85,.72,.63,.97,.69,.84,.73,.99,.59,.96,.86,.54,.94];
  const point=(i,d,h)=>{
   const a=i*Math.PI/8;
   return [x+r*d*Math.sin(a),y+h*r,z+r*d*Math.cos(a)];
  };
  const center=point(0,0,.036);
  for(let i=0;i<16;i++){
   const a=teeth[i],b=teeth[(i+1)%16];
   const p=point(i,a,.058),q=point(i+1,b,.058);
   k.tri(center,p,q,black);
   k.quad(p,point(i,a*1.45,.03),point(i+1,b*1.45,.03),q,i%3?coal:scoria);
   if(!mid||i%3===0)continue;
   const tip=point(i+.38,i%4?.95:1.34,.14+.14*(i%4));
   k.tri(p,q,tip,i%2?scoria:steel);
   k.tri(p,tip,q,i%2?iron:rust);
   if(near)k.rod(q,tip,.018,i%2?steel:ash,4);
  }
 }
 return {near,mid,paint,n,box,breach};
}

function track(k,f,s,torn){
 const {near,mid,n,box,paint}=f;
 const x=1.34*s;
 // On a hit side the tread has come off the front wheels and folded
 // underneath, leaving the front idler tilted out of the line of the track.
 box(x,.51,torn?-1.66:-.8,.75,1.02,torn?4.28:6.08,black,.29);
 if(torn){
  box(x,.072,1.16,.78,.144,2.28,coal,.05);
  k.cyl(x,.51,1.54,.37,.61,scoria,n,0,.32,half);
  k.cyl(x,.51,.78,.362,.62,iron,n,0,0,half);
  box(x,.525,.41,.76,.17,1.13,iron,.04,.94);
 }
 box(s*1.418,1.133,torn?-2.014:-.8,.58,.22,torn?3.39:5.92,paint,.085);
 if(!mid)return;
 for(let i=-3;i<=(torn?1:3);i++){
  const z=-.8+i*.78;
  k.cyl(s*1.674,.507,z,.374,.105,iron,n,0,0,half);
  if(near)k.cyl(s*1.74,.507,z,.196,.078,i%2?scoria:steel,8,0,0,half);
 }
 for(let i=0;i<(torn?3:5);i++){
  box(s*1.575,1.205,-2.97+i*1.081,.34,.356,.98,i===2?coal:paint,.063);
 }
 if(!near)return;
 for(let i=0;i<19;i++){
  const z=-3.51+i*.306;
  if(!torn||z<.17)box(x,1.015,z,.806,.075,.213,iron);
  else box(x,.143,z,.812,.071,.218,i%2?steel:iron);
 }
 for(let i=-1;i<=1;i++){
  box(x,.523+i*.226,-3.80+.08*Math.abs(i),.777,.156,.127,iron,0,-i*.53);
  if(!torn)box(x,.523+i*.226,2.20-.08*Math.abs(i),.777,.156,.127,iron,0,i*.53);
 }
}

// The displaced mantlet and folded muzzle are visible even at town zoom.
function turret(k,f,v,detached){
 const {near,mid,paint,n,box,breach}=f;
 box(0,0,-.085,2.31,.86,2.55,coal,.236);
 box(0,.225,-.124,2.362,.643,2.337,paint,.259);
 box(0,.033,1.101,.978,.64,.704,iron,.205);
 const sign=v===1?-1:1;
 const knee=[.019,-.057,2.48],tip=[.73*sign,detached?-.31:-.99,4.38];
 k.rod([0,.058,1.2],knee,.218,paint,n);
 k.rod(knee,tip,.14,coal,n);
 k.rod([.58*sign,detached?-.25:-.79,3.974],tip,.208,iron,n);
 if(v===3){
  // Heat buckled the roof plate, leaving the commander's hatch exposed.
  box(.456,.56,-.101,.964,.103,1.66,iron,.046,.087,-.16,-.18);
  box(.589,.671,.231,.657,.085,1.201,scoria,.05,-.215,.14,-.06);
  breach(.39,.719,.525,.36);
 }else breach(.382,.554,.075,.69);
 k.cyl(-.54,.554,-.382,.47,.1,iron,n);
 k.cyl(-.54,.616,-.382,.36,.044,black,n);
 if(!mid)return;
 k.rod([0,-.021,2.187],knee,.238,rust,n);
 k.cyl(-.535,.851,-.757,.379,.11,steel,n,1.02);
 for(const s of sides){
  box(s*1.11,.22,-.118,.232,.425,1.52,s===1?scoria:iron,.084);
  if(near)for(let i=-1;i<=1;i++)box(s*1.15,.246,-.124+i*.57,.22,.451,.077,steel);
 }
 if(near){
  box(-.532,1.023,-.769,.39,.075,.067,coal);
  k.rod(tip,[.75*sign,tip[1]-.02,4.428],.137,black,n);
 }
}

export function thrownTurret(k,lod=0,v=0){
 const f=tools(k,lod,v);
 k.cyl(0,.204,-1.65,1.19,.408,coal,f.n);
 k.group(0,.72,-1.65,0,0,v%2?.24:-.24,()=>turret(k,f,v,true));
 if(f.mid){
  for(let i=0;i<8;i++){
   const a=i*Math.PI/4;
   f.box(1.144*Math.sin(a),.167,-1.65+1.144*Math.cos(a),.196,.30,.198,iron,0,0,a);
  }
 }
}

function tankWreck(k,lod=0,v=0){
 const f=tools(k,lod,v),{box,paint,near,mid,n,breach}=f;
 const torn=v<2?1:-1;
 for(const s of sides)track(k,f,s,s===torn);
 box(0,.86,-.91,2.56,.946,5.56,coal,.196);
 box(0,1.349,-.898,2.902,.342,5.03,iron,.12);
 box(0,1.236,1.744,2.697,.329,1.176,paint,.129,.477);
 // Burnt power compartment. One grille lies crushed into the deck.
 box(0,1.523,-2.929,2.70,.076,1.105,paint,.035);
 box(-torn*.648,1.577,-2.963,.971,.088,.73,black,.025);
 if(v!==1)breach(.514*torn,1.573,-2.886,.565);
 k.cyl(0,1.543,-.779,1.281,.17,coal,n);
 if(v%2){
  k.group(-.085*torn,2.014,-.771,.102,-torn*.115,-torn*.177,()=>turret(k,f,v,false));
 }else{
  k.cyl(0,1.625,-.779,1.163,.097,steel,n);
  k.cyl(0,1.662,-.779,.992,.049,black,n);
  if(mid){
   k.ring(0,1.699,-.779,1.036,.075,rust,n,5,half);
   k.ring(0,1.698,-.779,.822,.053,coal,n,5,half);
   box(.344,1.731,-1.42,.78,.122,.191,iron,.042,0,-.64);
   box(-.614,1.771,-.824,.122,.173,1.0,coal,.036,0,.38);
   for(let i=0;i<12;i++){
    const a=i*Math.PI/6,x=Math.sin(a),z=Math.cos(a);
    if(i<4||i===8)box(x*1.109,1.819,-.779+z*1.11,.361,.434,.113,i%2?iron:scoria,.039,.32,a,-.239);
    else if(near)k.cyl(x*1.103,1.689,-.779+z*1.103,.052,.083,coal,6);
   }
  }
 }
 if(!mid)return;
 box(.67*torn,1.544,.867,1.374,.127,.83,scoria,.037,0,.117);
 if(v!==2)breach(.67*torn,1.609,.864,.42);
 box(-.79*torn,1.567,1.039,.558,.184,.39,paint,.064);
 box(-.79*torn,1.607,1.23,.434,.083,.062,black);
 if(near){
  for(let i=-2;i<=2;i++)box(-torn*.648,1.63,-2.96+i*.138,.805,.049,.069,steel);
  for(const s of sides)box(-.713*torn+s*.137,1.464,1.78,.372,.035,.11,ash,0,.477,s*.591);
 }
}

function humveeWreck(k,lod=0,v=0){
 const {box,near,mid,n,paint,breach}=tools(k,lod,v);
 const hit=v%2?1:-1;
 box(0,.571,-.045,1.787,.422,4.158,coal,.137);
 box(0,.819,-.057,2.048,.257,4.192,iron,.097);
 box(0,.967,-.12,1.894,.104,2.293,black,.05);
 // Burned-out interior with exposed seat frames and collapsed pillars.
 box(0,1.133,-1.695,1.968,.345,1.086,paint,.104,-.302);
 breach(.319*hit,1.345,-1.739,.422);
 for(const s of sides){
  for(const z of [-1.49,1.471]){
   const flat=z>0&&s===hit;
   const r=flat?.311:.449,x=s*.922;
   k.cyl(x,r,z,r,.381,flat?iron:black,n,0,flat?.25:0,half);
   box(x,.929,z,.438,.184,1.201,flat?rust:paint,.062,flat?.239:0);
   if(mid)k.cyl(s*1.111,r,z,r*.562,.074,flat?rust:iron,n,0,0,half);
  }
  box(s*.975,1.064,-.13,.147,.42,1.991,s===hit?scoria:paint,.048);
  box(s*.49,1.238,-.113,.524,.586,.189,coal,.061,s===hit?.439:-.102);
  k.beam([s*.885,1.13,-1.068],[s*.826,1.876,-.985],.101,.101,iron);
  k.beam([s*.826,1.876,-.985],[s*.822,1.359-.24*s*hit,.56],.096,.083,iron);
  if(mid){
   box(s*.937,1.115,-1.781,.117,.265,.669,scoria);
   box(s*.456,1.179,-.799,.518,.361,.122,coal,.055);
   k.beam([s*.949,1.22,.903],[s*.625,1.526+.22*s*hit,.724],.068,.078,steel);
  }
 }
 box(0,1.855,-.989,1.732,.112,.123,paint,.054);
 box(0,1.134,.853,1.79,.38,.217,iron,.048);
 box(0,1.041,1.539,1.639,.202,1.052,black,.059);
 box(-.477*hit,1.265,1.49,.748,.17,1.05,paint,.075,.176,0,.375*hit);
 box(.439*hit,1.142,1.623,.627,.182,.842,scoria,.028,-.219,0,-.495*hit);
 box(0,.929,2.056,1.747,.458,.181,iron,.084,0,.136*hit,-.132*hit);
 box(0,.525,2.143,2.112,.243,.255,coal,.087,0,.14*hit,-.218*hit);
 if(!mid)return;
 k.beam([-.625,1.526-.22*hit,.724],[.625,1.526+.22*hit,.724],.069,.071,rust);
 for(let i=-3;i<=3;i++)box(i*.138,.96-i*.018*hit,2.153-i*.019*hit,.071,.263,.042,black);
 k.cyl(-.647*hit,1.027,2.247,.124,.057,ash,8,half);
 if(!near)return;
 for(const s of sides){
  k.beam([s*.884,1.188,-.116],[s*.73,1.592,-.047],.077,.087,scoria);
  box(s*1.054,1.161,-.475,.041,.057,.201,steel);
  box(s*.695,1.052,-2.159,.17,.112,.067,scoria);
  for(const a of sides)k.rod([s*.471+a*.183,1.053,.084],[s*.471+a*.183,1.468,-.135],.029,iron,6);
 }
}

export const wreckModels={tankWreck,humveeWreck,thrownTurret};
