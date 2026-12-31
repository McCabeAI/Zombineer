// All dimensions in metres, including the furthest blade, tank or bucket.
// The travel axis is +Z. A machine's stance stays fixed at every scale.
export const machineSizes={
 excavator:[3,7.4],bulldozer:[3.6,5.8],farmTractor:[2.5,4.2],harvester:[5.8,7.6],
 fuelTruck:[2.7,8.2],dumpTruck:[2.7,7.6],boxTruck:[2.7,7.8],forklift:[1.7,3.9],logTruck:[2.7,9.4]
};
const black='#272932',iron='#3e5055',rubber='#343339',steel='#93a49f',cream='#fff1c7';
const brass='#f3ac36',red='#c7442c',glint='#6494a0',rust='#994826',soil='#745040';
const sides=[-1,1],h=Math.PI/2;
const works=['#efa22a','#ef7525','#d9af48','#bd8032'];
const field=['#64913e','#c5462c','#3f87a4','#98703f'];
const haul=['#247e88','#c65235','#5581a0','#956247'];

function tools(k,lod,v){
 const close=!lod,mid=lod<2,worn=v===3;
 const b=(x,y,z,w,t,d,c,r=0,rx=0)=>k.box(x,y,z,w,t,d,c,close?r:0,rx);
 const axle=(x,y,z,r,w,c)=>k.cyl(x,y,z,r,w,c,close?16:8,0,0,h);
 const roll=(x,y,z,r,d,c)=>k.cyl(x,y,z,r,d,c,close?16:8,h);
 function chip(x,y,z,r){
  if(!worn||!mid)return;
  k.cyl(x,y,z,r,.016,soil,7);
  k.cyl(x+r*.59,y+.01,z+r*.32,r*.71,.015,rust,5);
  if(close)k.cyl(x-r*.87,y,z+r*1.4,r*.28,.018,rust,5);
 }
 function tires(x,z,r,w,hub=steel,traction=false){
  for(const s of sides){
   axle(x*s,r,z,r,w,black);
   const edge=x+w*.5;
   if(mid)axle(edge*s,r,z,r*.58,.035,hub);
   if(close){
    axle((edge+.02)*s,r,z,r*.34,.052,iron);
    axle((edge+.055)*s,r,z,r*.17,.043,hub);
    if(traction)for(let j=0;j<12;j++){
     const a=(j+.5)*Math.PI/6;
     if(Math.cos(a)<-.9)continue;
     k.box(x*s,r+Math.cos(a)*r*.982,z+Math.sin(a)*r*.982,w*1.04,.05,r*.17,rubber,0,a,.25*s);
    }
   }
  }
 }
 function glass(x,y,z,w,t,d,paint,cap=paint){
  const tint=worn?'#283e42':'#2c5363';
  b(x,y,z,w,t,d,tint,.093);
  b(x,y+t/2,z,w+.17,.17,d+.19,cap,.076);
  chip(x-.21*w,y+t/2+.087,z-.07,.17);
  if(!mid)return;
  for(const s of sides){
   const dx=x+s*(w/2-.037);
   for(const u of sides)b(dx,y,z+u*(d/2-.035),.1,t,.1,paint);
   b(dx,y,z-.13*d,.095,t,.076,iron);
  }
  if(close){
   b(x,y,z+d/2,.037,t,.046,iron);
   b(x,y+.27*t,z+d/2,w-.18,.083,.013,glint);
   if(worn){
    const p=[x+.19*w,y+.1,z+d/2+.016];
    for(const [a,c] of [[.4,.32],[.31,-.26],[-.18,.1],[-.16,-.21]])
     k.rod(p,[x+a*w,y+c*t,p[2]],.012,steel,4);
   }
  }
 }
 function pipe(x,y,z,len){
  if(!mid)return;
  k.cyl(x,y+len*.5,z,.063,len,black,8);
  if(close){
   k.cyl(x,y+len*.37,z,.099,len*.58,iron,8);
   k.cyl(x,y+len,z,.082,.083,black,8);
  }
 }
 function radiator(y,z,w,t){
  b(0,y,z,w,t,.084,black,.04);
  if(!mid)return;
  for(const s of sides)b((w*.5+.135)*s,y,z,.207,.19,.112,cream,.04);
  if(close)for(const j of [-1,0,1])b(0,y+t*j*.26,z+.049,w*.84,.038,.018,steel);
 }
 function tracks(z,span,x){
  b(0,.58,z,2*x,.6,span-.75,iron,.1);
  for(const s of sides){
   b(x*s,.48,z,.65,.96,span,rubber,.31);
   if(!mid)continue;
   b((x+.32)*s,.49,z,.044,.54,span-.38,black,.015);
   const n=close?5:3;
   for(let j=0;j<n;j++){
    const p=z+(j/(n-1)-.5)*(span-.98);
    axle((x+.34)*s,.48,p,.273,.065,iron);
    if(close)axle((x+.38)*s,.48,p,.131,.05,brass);
   }
   if(close)for(let j=-5;j<=5;j++)b(x*s,.965,z+j*(span-.84)/10,.65,.054,.11,iron);
  }
 }
 return {b,axle,roll,chip,tires,glass,pipe,radiator,tracks,mid,close};
}

function excavator(k,lod,v){
 const {b,axle,chip,glass,pipe,tracks,close,mid}=tools(k,lod,v),c=works[v];
 tracks(-1.48,3.87,1);
 k.cyl(0,1,-1.48,1.15,.31,black,mid?14:8);
 b(0,1.32,-1.62,2.72,.52,3.77,c,.19);
 b(0,1.84,-2.75,2.63,.78,1.55,c,.23);
 b(0,1.79,-3.51,2.14,.32,.076,iron,.032);
 chip(.51,2.234,-2.89,.27);
 glass(-.71,2.24,-1.04,1.03,1.4,1.78,iron,c);
 pipe(.91,2.13,-2.71,.68);
 b(.68,1.81,-1.24,1.15,.53,1.55,iron,.14);
 const a=[.5,1.86,-.67],p=[.5,4.08,.88],t=[.5,4.34,2.24],q=[.5,.99,3.01];
 for(const [from,to,w] of [[a,p,.48],[p,t,.48],[t,q,.39]])k.beam(from,to,w,.43,c);
 if(mid){
  for(const [,y,z] of [a,p,t,q]){
   axle(.5,y,z,.23,.53,c);
   axle(.5,y,z,.135,.62,iron);
  }
  for(const x of [.24,.76]){
   k.rod([x,1.4,.02],[x,2.79,.49],.095,iron);
   k.rod([x,2.76,.48],[x,3.84,.86],.057,steel);
  }
  if(close){
   k.rod([.5,4.3,.8],[.5,4.72,2.13],.09,c);
   k.rod([.5,4.7,2.08],[.5,4.66,2.25],.062,steel);
   k.beam([.5,4.68,2.25],t,.24,.18,c);
   for(let j=0;j<5;j++)b(-.48,2.241,-3.16+j*.167,.82,.022,.086,iron);
  }
 }
 // Curled bucket and its replaceable teeth
 b(.5,.63,3.19,1.17,1.07,.53,iron,.19,.33);
 b(.5,.24,2.81,1.19,.28,.85,iron,.08);
 for(const s of sides)b(.5+s*.55,.58,2.92,.105,.81,.83,iron,.04,.32);
 if(mid)for(let j=-2;j<=2;j++)b(.5+j*.255,.14,2.35,.14,.12,.35,steel,0,-.21);
}

function bulldozer(k,lod,v){
 const {b,glass,tracks,pipe,chip,radiator,mid,close}=tools(k,lod,v),c=works[v];
 tracks(-.65,3.99,1.01);
 b(0,1.27,-.63,2.24,.68,3.85,c,.2);
 glass(0,2.27,-1.21,1.86,1.41,1.81,iron,c);
 b(0,1.74,.72,1.78,.96,1.53,c,.14);
 radiator(1.79,1.494,1.09,.65);
 pipe(.66,2.14,.46,.73);
 chip(-.39,2.221,.68,.16);
 for(const s of sides){
  k.beam([s*1.47,.51,-.81],[s*1.47,.52,2.33],.2,.22,c);
  if(mid){
   k.rod([s*.92,1.94,.78],[s*1.24,1.24,1.74],.12,c);
   k.rod([s*1.24,1.24,1.74],[s*1.4,.91,2.27],.064,steel);
  }
  b(s*1.667,.79,2.38,.16,1.37,.67,c,.064);
 }
 b(0,.85,2.24,3.31,1.24,.29,steel,.092);
 b(0,1.48,2.32,3.51,.26,.51,c,.082);
 b(0,.197,2.45,3.43,.22,.59,iron,.06,.23);
 if(close)for(let j=-4;j<=4;j++)k.cyl(j*.344,.92,2.394,.046,.036,iron,6,h);
}

function farmTractor(k,lod,v){
 const {b,tires,pipe,chip,radiator,glass,mid}=tools(k,lod,v),c=field[v];
 b(0,.78,0,1.38,.65,3.61,iron,.17);
 tires(.88,-1.02,.89,.52,brass,true);
 tires(.84,1.26,.56,.42,brass,true);
 b(0,1.29,-.87,1.4,.76,1.9,c,.16);
 glass(0,2.14,-.85,1.38,1.21,1.52,iron,cream);
 for(const s of sides)b(s*.9,1.84,-1.08,.57,.128,1.57,c,.058);
 b(0,1.29,.95,1.22,1.04,1.91,c,.195);
 radiator(1.38,1.91,.64,.59);
 pipe(.47,1.72,.47,.89);
 chip(-.11,1.815,1.06,.21);
 // Rear drawbar meets the implement exactly at the back of the envelope.
 b(0,.55,-1.87,.34,.20,.46,iron,.04);
 if(mid)k.cyl(0,.69,-1.99,.088,.12,brass,8);
 if(mid){
  b(0,.57,1.87,1.22,.27,.35,iron,.08);

  for(let j=0;j<4;j++)b(0,1.37,.95+j*.135,1.235,.38,.066,iron);
 }
}

function harvester(k,lod,v){
 const {b,axle,glass,pipe,tires,chip,mid,close}=tools(k,lod,v),c=field[v];
 tires(1.22,.31,.89,.59,brass,true);
 tires(1,-2.52,.55,.47,brass);
 b(0,1.25,-1.27,2.1,.93,4.62,iron,.17);
 b(0,2.14,-1.98,2.65,1.72,3.19,c,.24);
 b(0,2.33,-1.99,2.69,.27,3.22,cream,.112);
 b(0,3.05,-1.69,2.38,.41,1.91,c,.092);
 b(0,3.26,-1.69,2.11,.04,1.61,soil);
 glass(0,2.58,.53,2.08,1.44,1.83,iron,cream);
 pipe(.92,2.84,-3.09,.68);
 chip(-.32,3.015,-3.03,.19);
 k.rod([-1.37,2.66,-.47],[-1.8,2.86,-3.22],.17,c,mid?10:6);
 k.rod([-1.8,2.86,-3.22],[-1.8,2.43,-3.37],.19,black,mid?10:6);
 k.beam([0,1.37,1],[0,.51,2.55],1.42,.62,c);
 b(0,.33,2.7,5.57,.22,1.53,c,.083);
 b(0,.79,2.06,5.55,1.02,.21,c,.075);
 for(const s of sides)b(s*2.738,.73,2.75,.16,.9,1.52,c,.066,.32);
 axle(0,.97,2.88,.177,5.62,iron);
 if(mid){
  for(let j=-2;j<=2;j++){
   const x=j*1.29;
   axle(x,.97,2.88,.52,.076,black);
   if(close)axle(x,.97,2.88,.38,.092,iron);
  }
  for(let j=0;j<6;j++){
   const a=j*Math.PI/3;
   b(0,.97+.49*Math.cos(a),2.88+.49*Math.sin(a),5.31,.086,.09,brass);
  }
  if(close)for(let j=-14;j<=14;j++)b(j*.188,.21,3.49,.103,.094,.328,steel);
 }else axle(0,.97,2.88,.43,5.27,black);
}

function forklift(k,lod,v){
 const {b,tires,mid,close}=tools(k,lod,v),c=works[v];
 tires(.58,-1.27,.324,.27);
 tires(.59,.16,.386,.3);
 b(0,.57,-.63,1.18,.57,2.43,c,.198);
 b(0,1,-1.45,1.33,.71,.86,c,.22);
 b(0,.87,-.67,.61,.19,.56,black,.077);
 b(0,1.18,-.91,.57,.52,.16,black,.07,-.15);
 b(0,2.23,-.52,1.43,.16,1.44,c,.057);
 for(const s of sides){
  for(const z of [-1.12,.106])b(s*.59,1.46,z,.091,1.5,.091,iron);
  b(s*.44,1.36,.552,.17,2.41,.182,black);
  b(s*.39,.19,1.25,.166,.098,1.36,iron);
  b(s*.39,.69,.67,.166,1.12,.105,iron);
  if(mid)b(s*.44,1.45,.64,.09,2.12,.035,steel);
 }
 b(0,2.52,.55,1.02,.169,.17,black);
 b(0,1.09,.69,1.37,.35,.15,iron);
 if(close){
  k.rod([0,.66,.03],[0,1.38,-.16],.05,iron);
  k.ring(0,1.38,-.16,.151,.03,black,10,4,h-.25);
  k.cyl(.44,2.402,-1,.093,.22,brass,8);
 }
}

function truck(k,lod,v,type){
 const {b,roll,tires,glass,pipe,radiator,chip,mid,close}=tools(k,lod,v);
 const c=type==='dumpTruck'?works[v]:haul[v],length=machineSizes[type][1],front=length/2-.13;
 const rear=.99-front,midZ=-1.17,span=length-2.78;
 b(0,.79,0,2.09,.49,length-.31,iron,.15);
 for(const z of [front-1.02,rear,rear+1.25])tires(1.041,z,.56,.406);
 b(0,1.39,front-1.14,2.29,1.02,2.16,c,.168);
 glass(0,2.317,front-1.14,2.125,1.01,1.74,c,cream);
 b(0,1.85,front-1.14,2.24,.112,2.11,cream,.044);
 radiator(1.41,front-.045,1.36,.613);
 b(0,.753,front-.073,2.41,.277,.331,steel,.08);
 pipe(-.93,.9,front-2.329,2.012);
 if(mid)for(const s of sides){
  b(1.174*s,1.448,front-1.43,.102,.11,.27,steel);
  b(1.19*s,2.196,front-.33,.178,.31,.16,iron,.038);
  b(s*.875,.857,-front,.34,.17,.092,red);
  b(s*1.022,.664,.294,.331,.59,1.19,steel,.118);
 }
 switch(type){
 case 'fuelTruck':{
  const r=1.13,paint=v===3?'#c5ad88':'#e5e2ca',stripe=v===1?'#e1792d':red;
  roll(0,2.18,midZ,r,span,paint);
  roll(0,2.18,midZ,r+.01,span*.204,stripe);
  for(const s of sides){
   roll(0,2.18,midZ+span*.389*s,r+.016,.106,iron);
   if(mid){
    k.cyl(0,3.327,midZ+s*1.12,.32,.171,iron,10);
    k.cyl(0,3.423,midZ+s*1.12,.261,.061,steel,10);
    k.box(s*1.144,2.18,midZ,.05,.552,.552,'#f8d881',0,Math.PI/4);
    k.box(s*1.179,2.18,midZ,.047,.402,.402,stripe,0,Math.PI/4);
   }
  }
  if(close){
   for(const x of [-.359,.359])b(x,2.04,midZ-span/2-.052,.062,2.11,.102,iron);
   for(let i=0;i<7;i++)b(0,1.16+i*.311,midZ-span/2-.053,.731,.062,.103,iron);
  }
  break;
 }
 case 'dumpTruck':{
  b(0,1.19,midZ,2.31,.34,span,iron,.137);
  b(0,1.345,midZ,2.21,.092,span-.125,soil);
  for(const s of sides){
   b(1.129*s,1.899,midZ,.132,1.32,span,c,.056);
   b(1.13*s,2.538,midZ,.213,.154,span+.032,brass,.05);
   b(0,1.891,midZ+s*(span/2-.089),2.28,1.335,.18,c,.063);
   if(mid)for(let j=-2;j<=2;j++)b(s*1.208,1.899,midZ+j*span*.215,.109,1.31,.148,brass);
  }
  if(close)for(let j=-2;j<=2;j++)b(j*.43,1.896,midZ-span/2,.14,1.27,.09,brass);
  break;
 }
 case 'boxTruck':{
  b(0,2.266,midZ,2.34,2.41,span,v===3?'#c3ae91':'#ece6ce',.114);
  b(0,2.32,midZ,2.36,.436,span+.012,c);
  chip(-.53,3.474,midZ-.825,.33);
  if(mid){
   for(const s of sides){
    b(s*.55,2.316,midZ-span/2,1.089,2.117,.077,steel);
    b(s*.15,2.284,midZ-span/2-.054,.062,1.443,.059,iron);
   }
   if(close)for(let j=-2;j<=2;j++)b(0,3.482,midZ+j*.89,2.116,.036,.081,steel);
  }
  break;
 }
 case 'logTruck':{
  b(0,1.119,midZ,2.31,.17,span,soil);
  for(const s of sides)for(const t of [-1,0,1])b(1.161*s,1.885,midZ+t*span*.411,.111,1.77,.121,iron);
  if(!mid)b(0,1.981,midZ,2.217,1.521,span,soil);
  else for(let row=0;row<3;row++)for(let j=0;j<4-row;j++){
   const x=(j-(3-row)*.5)*.552,y=1.474+row*.48;
   const len=span-.06-((j+row)%3)*.14;
   roll(x,y,midZ,.274,len,(j+row)%2?'#8b4e2c':'#67412a');
   roll(x,y,midZ-len/2,.223,.024,'#ebb878');
   if(close)roll(x,y,midZ-len/2-.015,.117,.013,'#bf8048');
  }
  break;
 }
 }
}

export const machineModels={};
for(const [type,builder] of Object.entries({excavator,bulldozer,farmTractor,harvester,
 fuelTruck:truck,dumpTruck:truck,boxTruck:truck,forklift,logTruck:truck})){
 machineModels[type]=(k,lod=0,variant=0)=>{builder(k,lod,variant%4,type)};
}
