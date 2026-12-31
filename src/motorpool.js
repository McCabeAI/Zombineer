// Local +Z is the nose. Parked footprints include bumpers, mirrors and wheels.
export const motorSizes={
 fallenBike:[1.42,2.35],
 carShell:[2.14,4.45],sedan:[1.94,4.32],pickup:[2.08,5.04],motorbike:[.98,2.35],taxi:[1.94,4.32],
 policeCar:[1.94,4.32],ambulance:[2.42,5.96],fireEngine:[2.56,7.8],
 transitBus:[2.56,9.4],deliveryVan:[2.22,5.16],stationWagon:[1.94,4.6]
};
const H=Math.PI/2,sides=[-1,1];
const rubber='#26252a',iron='#34434b',glass='#30536a',sky='#628fa1',chrome='#b5c6bb';
const cream='#ffedc5',yellow='#ffbc26',red='#ec4430',blue='#2484c6',navy='#26374f';
const white='#efe8ce',rust='#a15134',soot='#483b38';
const paint={
 sedan:['#ca5641','#50979d','#d1af73','#996851'],
 stationWagon:['#698951','#b97847','#5f8297','#99715a'],
 policeCar:[navy,'#204664','#333039','#414043'],
 taxi:[yellow,'#f3aa28','#ffd14b','#cb8b31'],
 pickup:['#438788','#b3543a','#6f8963','#97583c'],
 ambulance:[white,'#f1e1b3','#e1e2d6','#c3a97c'],
 deliveryVan:['#e7c688','#90b6a3','#d7c7ac','#af8860'],
 fireEngine:['#c33829','#a92825','#da4927','#9a432e'],
 transitBus:['#289589','#467ba4','#e89929','#9f7042'],
 motorbike:['#c4422c','#528b93','#d79a27','#965238']
};

// A stack of rings describes the shoulders, sloping glass and crown. Only
// close views need the intermediate segments of the rolled corners.
function shell(k,lod,rows){
 const n=lod===0?3:1;
 let prev;
 for(const [y,x,b,f,r,c] of rows){
  const ring=[];
  for(let j=0;j<4;j++)for(let i=0;i<=n;i++){
   const a=(j+i/n)*H;
   ring.push([(j<2?x-r:r-x)+r*Math.sin(a),y,(j===0||j===3?f-r:b+r)+r*Math.cos(a)]);
  }
  for(let i=0;i<ring.length;i++){
   const j=(i+1)%ring.length;
   if(prev)k.quad(prev[i],prev[j],ring[j],ring[i],c);
   else k.tri([0,y,0],ring[j],ring[i],c);
   if(y===rows.at(-1)[0])k.tri([0,y,(b+f)/2],ring[i],ring[j],c);
  }
  prev=ring;
 }
}

function axles(k,lod,x,positions,r,hit=0){
 for(const s of sides)for(const z of positions){
  // A bent spindle tucks the wheel into the fender. On a disabled
  // vehicle the tyre is flat and the rim is sitting on it.
  if(s===1&&hit&&(hit===2?z<0:z>0)){
   const u=x-r*.36,t=z+(hit===1?-r*.42:hit===2?r*.37:0);
   k.cyl(x-.102,r,t,r,.14,rubber,lod?8:14,0,0,H);
   if(hit===3){
    k.box(u,.065,t,.89*r,.13,r*2.17,rubber,lod?0:.054);
    k.cyl(u,r*.7,t,r*.699,.81*r,rubber,lod?8:14,0,0,H);
    k.cyl(x,r*.7,t,r*.58,.04,chrome,lod?6:12,0,0,H);
    if(!lod)k.cyl(x+.015,r*.7,t,r*.32,.062,iron,6,0,0,H);
   }else{
    k.cyl(u-.036,r,t,r*.86,r*.56,rubber,lod?8:12,0,-.24,H+.23);
    k.cyl(x-.029,r+.017,t+.038,r*.51,.032,chrome,lod?6:10,0,-.24,H+.23);
    if(!lod)k.cyl(x-.018,r+.02,t+.042,r*.29,.045,iron,7,0,-.24,H+.23);
   }
   continue;
  }
  if(lod===2){
   k.box((x-r*.42)*s,r,z,r*.82,r*2,r*1.87,rubber);
   continue;
  }
  k.cyl((x-r*.4)*s,r,z,r,.8*r,rubber,lod?8:16,0,0,H);
  k.cyl(x*s,r,z,r*.59,.036,chrome,lod?8:12,0,0,H);
  if(!lod){
   k.cyl((x+.019)*s,r,z,r*.41,.025,iron,12,0,0,H);
   k.cyl((x+.034)*s,r,z,r*.22,.036,chrome,6,0,0,H);
   // Raised lip above a recessed wheel well.
   k.group(0,0,z,0,s*H,0,()=>{
    const edge=(i,m,u)=>[r*m*Math.cos(i*Math.PI/8),r+r*m*Math.sin(i*Math.PI/8),u];
    for(let i=0;i<8;i++){
     k.quad(edge(i,.93,x),edge(i,1.19,x),edge(i+1,1.19,x),edge(i+1,.93,x),rubber);
     k.quad(edge(i,1.19,x),edge(i,1.26,x-.10),edge(i+1,1.26,x-.10),edge(i+1,1.19,x),iron);
    }
   });
  }
 }
}

function lightBar(k,lod,y,z,w,fire=false){
 k.box(0,y+.04,z,w,.08,.31,iron);
 for(const s of sides)k.box(s*w*.324,y+.157,z,w*.35,.174,.28,fire||s<0?red:blue,lod?0:.054);
 k.box(0,y+.135,z,w*.25,.12,.25,cream);
}

function pitting(k,lod,x,y,z,r){
 if(lod===2)return;
 const shape=[[-.58,.13],[-.27,.42],[-.12,.27],[.27,.38],[.57,-.07],[.34,-.29],[.21,-.21],[-.06,-.49],[-.46,-.31]];
 for(const scale of lod?[1]:[1,.68]){
  const h=y+.009+(1-scale)*.023;
  const p=([u,t])=>[x+r*u*scale,h,z+r*t*scale];
  for(let i=0;i<shape.length;i++)k.tri([x,h,z],p(shape[i]),p(shape[(i+1)%shape.length]),scale===1?rust:soot);
 }
 if(!lod){
  k.box(x-r*.41,y+.006,z+r*.57,r*.27,.015,r*.21,rust,0,0,.61);
  k.box(x+r*.13,y+.006,z-r*.61,r*.28,.014,r*.15,soot);
 }
}

// The broken pane follows the same slope as the glass. Its jagged opening
// stays in the same place when the camera changes detail level.
function pane(k,lod,w,y,z,h,lean,broken){
 const pt=(x,t)=>[x*w,y+t*h,z-t*lean+.012];
 if(lod<2){
  k.quad(pt(-1,.76),pt(1,.76),pt(1,.94),pt(-1,.94),sky);
  k.beam(pt(-1,.03),pt(1,.03),.045,.045,iron);
 }
 if(broken){
  k.quad(pt(-.95,.08),pt(.2,.08),pt(-.05,.75),pt(-.76,.86),rubber);
  if(!lod){
   k.rod(pt(.03,.48),pt(.52,.84),.014,chrome,4);
   k.rod(pt(.3,.68),pt(.66,.56),.012,chrome,4);
  }
 }
 if(!lod)for(const x of [-.8,.1])k.rod(pt(x,.065),pt(x+.61,.232),.018,rubber,5);
}

// A collision peels paint away well beyond the bumper. The sheared edge
// catches the light above the darker stripe of exposed steel.
function sideswipe(k,l,x,y,z,length){
 for(const s of sides)k.group(s*x,y,z,0,s*H,0,()=>{
  k.box(0,0,0,length,.149,.028,iron,0,0,0,s*.093);
  if(l===2)return;
  k.box(-length*.19,.093,.006,length*.51,.041,.026,chrome,0,0,0,-s*.08);
  k.box(length*.225,-.097,.005,length*.39,.106,.029,iron,0,0,0,-s*.157);
  if(!l)k.box(length*.258,-.112,.019,length*.32,.027,.013,chrome,0,0,0,s*.074);
 });
}

function face(k,lod,w,z,y,paint,broken){
 k.box(0,y-.318,z,2*w,.15,.18,chrome,lod?0:.048);
 if(lod<2){
  k.box(0,y,z,w*.95,.31,.10,iron,lod?0:.035);
  if(!lod){
   for(const t of [-1,0,1])k.box(0,y+t*.096,z+.053,w*.83,.035,.02,chrome);
   k.box(0,y-.30,z+.096,.37,.13,.025,'#e3b866');
  }
 }
 for(const s of sides){
  const color=broken&&s===1?rubber:cream;
  if(lod)k.box(s*w*.747,y,z,.265,.22,.12,color);
  else{
   k.cyl(s*w*.747,y,z,.168,.158,paint,12,H);
   k.cyl(s*w*.747,y,z+.071,.12,.044,color,12,H);
   k.cyl(s*w*.747,y-.181,z+.037,.049,.048,yellow,8,H);
  }
 }
}

// The crushed end is shorter than the original. Both ends use the same
// torn crossmember, with the lamps and grille facing out from the impact.
function crushed(k,l,w,z,y,rear=false){
 k.group(0,y,z,0,rear?Math.PI:0,0,()=>{
  k.box(0,0,0,w*1.93,.46,.091,rubber,l?0:.035);
  k.beam([-w,-.264,.157],[-.1,-.217,.036],.133,.119,chrome);
  k.beam([-.1,-.217,.036],[w*.93,-.449,.191],.116,.15,iron);
  k.box(-w*.76,.061,.048,.223,.158,.09,rear?red:cream,l?0:.034,0,0,.17);
  if(l===2)return;
  k.box(w*.64,-.138,.121,.218,.112,.095,rear?red:yellow,0,.14,0,.48);
  k.box(-.17,-.165,.11,.34,.136,.032,'#d79c46',0,0,0,-.43);
  for(let j=0;j<(l?2:4);j++)
   k.beam([-.42,.103-.064*j,.066],[.298,.076-.093*j,.136],.027,.042,iron);
  if(!l)k.rod([.54,.07,.08],[.679,-.276,.243],.024,chrome,5);
 });
}

// Folded paint, torn edge and exposed inner skin. The crease is higher at
// one corner so the silhouette reads even from the far side of the road.
function fold(k,l,w,y,z,d,c,v,rear=false){
 k.group(0,y,z,0,rear?Math.PI:0,0,()=>{
  k.box(0,.017,-d*.46,w*1.92,.05,d*.94,rubber);
  const left=v%2,deep=v>1;
  const a=[-w,.04,-d],b=[w,.04,-d],p=[-w*.9,left?.54:.15,-d*.36],q=[w*.56,left?.165:.49,-d*.64],
   tip=[w*.84,.088,-d*.03],tear=[deep?.124:-.122,.19,-d*.272],edge=[-w*.92,.071,.023];
  const crease=[deep?.171:-.254,deep?.27:.42,-d*(deep?.417:.666)];
  k.quad(a,p,crease,b,c);
  k.tri(crease,q,b,c);
  k.tri(p,tear,crease,c);
  k.tri(crease,tear,q,c);
  k.tri(p,edge,tear,iron);
  k.tri(tear,tip,q,iron);
  k.tri(q,tip,b,c);
  k.tri(p,a,edge,iron);
  k.tri([q[0],.036,q[2]],tip,q,rubber);
  k.beam(p,crease,.041,.036,chrome);
  k.beam(crease,q,.041,.036,chrome);
  if(l===2)return;
  k.beam(tear,tip,.037,.035,chrome);
  k.box(w*.81,.135,-d*.76,.2,.062,d*.74,c,0,-.39,-.087,.54);
  if(!l)k.beam([-.24,.061,-d*.47],[w*.73,.119,-.037],.04,.055,iron);
 });
}

function engineBay(k,l,w,y,z,d,c,loose){
 // The block is smaller than the aperture. A dropped belt hangs by
 // the radiator and a brace holds up the hood.
 k.box(0,y+.012,z,w*2,.078,d,rubber);
 k.box(0,y+.081,z,.609,.143,.462,iron,l?0:.052);
 k.box(-.044,y+.165,z,.393,.066,.377,chrome,l?0:.027);
 const hinge=z-d*.52;
 k.group(0,y+.019,hinge,loose?-.836:-1.292,0,loose?-.156:0,()=>{
  k.box(0,0,d*.5,2*w,.079,d,c,l?0:.035);
  k.box(0,-.046,d*.5,w*1.78,.021,d*.84,iron);
  if(!l)for(const s of sides)k.box(s*w*.59,-.069,d*.5,.047,.044,d*.75,chrome);
 });
 if(l===2)return;
 if(!loose)k.rod([w*.87,y,z+d*.359],[w*.87,y+.877*d,hinge+d*.246],.019,chrome,5);
 k.box(.469,y+.085,z,.235,.136,.32,iron);
 k.box(.472,y+.153,z+.078,.122,.036,.108,red);
 if(!l){
  for(const t of [-1,0,1])k.box(-.044,y+.21,z+t*.103,.328,.028,.031,iron);
  k.ring(-.393,y+.119,z+.113,.11,.026,rubber,12,4,.64,.16);
  k.cyl(-.477,y+.105,z-.119,.084,.112,cream,8);
 }
}

function sedan(k,l,v,type,hit){
 const police=type==='policeCar',cab=type==='taxi',wagon=type==='stationWagon';
 const front=hit===1,rear=hit===2,crush=front?.286:0;
 const c=paint[type][v],broken=v===3||!!hit,b=(wagon?-2.2:-2.05)+(rear?.253:0);
 const roof=police||wagon?white:c;
 const glassBack=wagon?b+.12:-1.47,roofBack=wagon?b+.29:-.96;
 const h=wagon?1.59:1.48;
 axles(k,l,.899,[-1.28,1.31],.36,hit);
 if(l===2){
  k.box(0,.66,(b+2.04-crush)/2,1.69,.66,2.04-crush-b,c);
  k.box(0,(h+1)/2,(glassBack+1.1)/2,1.48,h-1,1.1-glassBack,glass);
  k.box(0,h+.065,(roofBack+.6)/2,1.35,.13,.6-roofBack,roof);
  if(police||cab)k.box(0,.623,0,1.759,.404,1.67,police?white:rubber);
 }else{
  shell(k,l,[[.31,.76,b+.09,1.93-crush,.19,iron],[.46,.83,b,2.04-crush,.24,iron],
   [.86,.852,b,2.05-crush,.23,c],[.99,.79,b+.075,1.96-crush,.23,c],[1.022,.707,b+.14,1.84-crush,.20,c]]);
  shell(k,l,[[.97,.791,glassBack-.035,1.16,.17,iron],[1.045,.776,glassBack,1.1,.15,chrome],
   [h,.663,roofBack,.59,.135,broken?iron:glass],[h+.071,.686,roofBack-.018,.61,.16,roof],
   [h+.139,.581,roofBack+.058,.539,.17,roof]]);
  pane(k,l,.55,1.045,1.1,h-1.045,.51,broken);
  for(const s of sides){
   for(const [base,top] of [[glassBack+.05,roofBack+.05],[-.14,-.12],[1.045,.53]])
    k.beam([s*.75,1.02,base],[s*.635,h,top],.067,.078,c);
   if(!rear)k.box(s*.59,.739,b,.275,.159,.09,red);
   k.box(s*.818,.67,-.095,.077,.49,1.59,police?white:cab?rubber:wagon?'#b7794c':c);
   if(police)k.cyl(s*.875,.72,.208,.163,.033,yellow,6,0,0,H);
   if(cab)for(let j=-3;j<=3;j++)k.box(s*.859,.66+(j%2===0?.09:-.09),j*.193,.021,.185,.184,cream);
   if(!l){
    k.box(s*.853,.667,-.136,.018,.54,.02,iron);
    for(const z of [-.753,.021])k.box(s*.863,.853,z,.028,.051,.186,chrome,.012);
    k.box(.873*s,1.113,.743,.178,.12,.147,c,.042);
   }
  }
  if(!rear){
   k.box(0,.439,b,1.61,.15,.18,chrome,l?0:.052);
   k.box(0,.683,b,.416,.139,.039,'#e3b866');
   if(!l)k.box(0,.836,b,.754,.053,.043,chrome);
  }
 }
 if(front){
  crushed(k,l,.813,2.05-crush,.724);
  fold(k,l,.732,1.022,1.79,.729,c,v);
 }else face(k,l,.824,2.05,.787,iron,broken);
 if(rear){
  crushed(k,l,.801,b,.716,true);
  fold(k,l,.736,1.022,b,.642,c,v,true);
  if(wagon)fold(k,l,.619,h+.139,roofBack,.836,roof,v,true);
 }
 if(front||rear)sideswipe(k,l,.869,.731,rear?-.625:.571,1.137);
 if(hit===3)engineBay(k,l,.672,1.022,1.525,.823,c,v%2);
 const y=h+.139;
 if(police)lightBar(k,l,y,.119,1.18);
 if(cab){
  k.box(0,y+.032,.064,.79,.067,.305,iron);
  k.box(0,y+.184,.064,.68,.251,.25,cream,l?0:.055);
  if(!l)for(let i=-2;i<=2;i++)k.box(i*.104,y+.168,.196,.064,.073,.016,iron);
 }
 if(wagon)for(const s of sides){
  k.box(.47*s,y+.036,-.675,.062,.088,2.13,iron);
  if(l<2)k.box(0,y+.095,-.675+s*.70,1.04,.057,.086,chrome);
 }
 if(v===3&&!hit){
  pitting(k,l,.253,y,-.58,.442);
  pitting(k,l,-.34,1.022,1.49,.496);
  if(!l)k.box(.33,1.049,1.48,.63,.068,.67,soot,.023,-.15,.09);
 }
}

function medic(k,x,y,z){
 for(let i=-1;i<=1;i++)k.box(x,y+.003*i,z,.23,.025,1.01,blue,0,0,i*Math.PI/3);
 k.cyl(x,y+.023,z,.105,.028,cream,6);
}

function utility(k,l,v,type,hit){
 const truck=type==='pickup',rescue=type==='ambulance',broken=v===3||!!hit;
 const c=paint[type][v],f=motorSizes[type][1]/2-.12,w=truck?.923:rescue?1.074:1.004;
 const split=f-2.47,r=truck?.415:.45,top=truck?1.77:1.97;
 const front=hit===1,rear=hit===2,nose=f-(front?.237:0),tail=-f+(rear?.308:0);
 axles(k,l,w+.038,[-f+.896,f-.816],r,hit);
 k.box(0,.465,(nose+tail)*.5,w*1.825,.31,nose-tail,iron);
 k.box(0,.866,(nose+tail)*.5,w*2,.66,nose-tail,c,l?0:.115);
 shell(k,l,[[1.17,w-.045,split,f-.736,.113,iron],[top,w-.151,split+.05,f-1.217,.137,broken?iron:glass],
  [top+.08,w-.11,split+.009,f-1.164,.134,c],[top+.157,w-.185,split+.07,f-1.24,.129,c]]);
 if(front){
  crushed(k,l,w-.05,nose,.901);
  fold(k,l,w-.098,1.196,nose,.562,c,v);
 }else face(k,l,w-.032,f,.874,iron,broken);
 if(front||rear)sideswipe(k,l,w+(!truck&&rear?.062:.01),rear&&!truck?1.499:.872,
  rear?tail+.922:f-1.219,1.528);
 if(hit===3)engineBay(k,l,w-.209,1.196,f-.379,.722,c,v%2);
 const bz=(tail+split)*.5,depth=split-tail;
 if(truck){
  k.box(0,1.211,bz,1.66,.05,depth,soot);
  for(const s of sides)k.box(s*.856,1.265,bz,.123,.20,depth,c,l?0:.037);
  if(rear)fold(k,l,.84,1.239,tail,.883,c,v,true);
  else k.box(0,1.247,-f+.089,1.71,.2,.178,c);
  if(l<2){
   for(let i=-3;i<=3;i++)k.box(i*.194,1.239,bz,.062,.052,depth-.34,iron);
   k.box(0,1.29,split-.08,1.76,.235,.135,c);
  }
 }else{
  const y=rescue?2.681:2.385;
  k.box(0,(y+.616)/2,bz,2*w+.088,y-.616,depth,c,l?0:.124);
  if(rescue){
   medic(k,0,y+.009,bz);
   lightBar(k,l,top+.16,f-1.667,1.39);
  }
  if(l<2){
   for(const s of sides){
    k.box(s*(w+.047),1.38,bz,.034,.246,depth-.056,rescue?red:['#b74b24','#156e70','#ac702e',rust][v]);
    k.box(s*w*.393,1.852,tail,.661,.57,.045,rear?rubber:glass,l?0:.021);
    k.box(s*.05,1.601,tail,.048,1.656,.055,iron);
    if(rescue){
     k.box(s*(w-.125),y-.182,bz,.22,.128,depth-.058,red);
     k.box(s*.85,y-.236,tail,.219,.13,.048,red);
    }
   }
   if(!rescue)k.box(0,y+.066,bz+.586,.68,.14,.51,chrome,.05);
  }
  if(rear){
   fold(k,l,w-.06,y,tail,.951,c,v,true);
   k.box(.423,1.756,tail-.144,.83,1.47,.079,c,0,.105,-.166,.159);
   k.box(.355,1.872,tail-.224,.607,.52,.036,iron,0,.105,-.166,.159);
  }else if(v===3)pitting(k,l,.52,y,-1.982,.629);
 }
 if(rear)crushed(k,l,w-.073,tail,.799,true);
 else{
  k.box(0,.56,-f,1.84,.154,.155,chrome,l?0:.042);
  if(!l)k.box(0,.56,-f-.081,.413,.148,.022,'#e3b866');
 }
 if(l<2){
  pane(k,l,w-.33,1.17,f-.736,top-1.17,.481,broken);
  for(const s of sides){
   if(!rear)k.box(s*(w-.101),.949,-f,.129,.296,.086,red);
   for(const a of [0,1])k.beam([s*(w-.075),1.164,a?split+.04:f-.761],
    [s*(w-.177),top,a?split+.075:f-1.253],.085,.095,c);
   k.box(s*(w+.018),1.015,split+.23,.036,.065,.243,chrome);
   if(!l)k.box(s*(w+.017),1.31,f-1.29,.174,.164,.186,iron,.049);
  }
 }
 if(!hit&&broken&&truck){
  // A stranded pickup. The exposed block fits between the two wings.
  k.box(0,1.198,f-.396,1.41,.055,.708,rubber);
  k.box(0,1.276,f-.36,.68,.135,.522,iron,l?0:.047);
  k.box(-.034,1.555,f-.598,1.433,.077,.806,c,l?0:.032,-1.29,.031,-.044);
  if(l<2){
   k.box(.51,1.267,f-.367,.258,.145,.381,rubber);
   k.box(-.081,1.346,f-.36,.334,.069,.401,'#98a39d');
   k.rod([-.607,1.216,f-.116],[-.614,1.827,f-.457],.019,chrome,5);
   if(!l)for(let t=-1;t<2;t++)k.box(-.081,1.39,f-.36+t*.104,.295,.027,.038,iron);
  }
 }else if(!hit&&broken)pitting(k,l,.331,1.204,f-.442,.409);
}

function heavy(k,l,v,type,hit){
 const bus=type==='transitBus',broken=v===3||!!hit,c=paint[type][v];
 const front=hit===1,rear=hit===2;
 const f=(bus?4.56:3.76)-(front||rear?.146:0),split=bus?-f:f-2.838,span=f-split,center=(f+split)/2;
 const crown=bus?2.967:2.772;
 axles(k,l,1.18,bus?[-2.82,2.96]:[-2.414,2.452],.512,hit);
 k.box(0,.596,0,2.148,.468,2*f-.065,iron);
 k.box(0,1.081,0,2.343,.922,2*f,c,l?0:.137);
 k.box(0,1.549,center,2.376,.268,span+.032,bus?cream:white,l?0:.118);
 k.box(0,2.215,center,2.265,1.153,span-.11,broken?iron:glass,l?0:.157);
 k.box(0,crown-.118,center,2.32,.342,span,bus?white:c,l?0:.132);
 if(front){
  crushed(k,l,1.116,f,1.075);
  fold(k,l,1.076,crown+.054,f,.852,bus?white:c,v);
  sideswipe(k,l,1.184,1.297,f-1.305,2.54);
 }else face(k,l,1.123,f,1.075,iron,broken);
 if(l<2){
  pane(k,l,.923,1.655,f-.055,crown-1.99,0,broken);
  k.box(0,2.14,f-.043,.07,.981,.094,iron);
  for(const s of sides){
   k.box(s*.877,.95,-f,.215,.34,.084,red);
   k.box(s*1.143,1.14,center,.065,.113,span-.126,bus?white:yellow);
   const n=bus?8:2;
   for(let i=0;i<=n;i++)k.box(s*1.09,2.146,split+.098+i*(span-.196)/n,.112,1.174,.103,bus?cream:c);
   k.box(s*1.179,1.963,f-.425,.181,.344,.172,iron,l?0:.044);
  }
 }
 if(rear){
  crushed(k,l,1.112,-f,.803,true);
  fold(k,l,1.068,bus?crown+.054:2.582,-f,1.313,bus?white:c,v,true);
  sideswipe(k,l,bus?1.184:1.233,bus?1.337:1.83,-f+1.456,2.695);
 }else k.box(0,.618,-f,2.29,.223,.162,chrome,l?0:.053);
 if(bus){
  if(l<2){
   k.box(0,2.176,-f,1.93,.872,.032,glass,l?0:.015);
   for(const j of [-1,0,1])k.box(0,.963+j*.132,-f,1.28,.051,.027,iron);
  }
  k.box(0,crown+.12,-1.075,1.522,.31,2.53,chrome,l?0:.146);
  k.box(0,crown+.114,1.294,.983,.15,1.04,hit===3?rubber:iron,l?0:.068);
  if(hit===3)k.box(.031,crown+.576,.948,1.025,.094,1.012,iron,l?0:.041,-1.179,0,.083);
  if(l<2){
   for(let i=0;i<2;i++){
    k.cyl(0,crown+.282,-1.708+1.245*i,.48,.053,iron,l?8:14);
    if(!l){
     k.cyl(0,crown+.316,-1.708+1.245*i,.124,.066,chrome,8);
     for(let j=-2;j<=2;j++)k.box(0,crown+.319,-1.708+1.245*i+j*.14,.688,.032,.039,chrome);
    }
   }
   k.box(0,2.801,f,.995,.252,.081,rubber);
   k.box(0,2.786,f+.052,.674,.097,.028,yellow);
   for(const z of [1.56,-1.24]){
    k.box(1.167,1.516,z,.066,2.13,1.174,iron);
    for(const s of sides)k.box(1.212,1.706,z+s*.27,.058,1.558,.455,glass);
    k.box(1.194,.436,z,.165,.082,1.314,chrome);
   }
  }
 }else{
  const z=-1.419,d=split+f;
  k.box(0,1.697,z,2.36,1.59,d,c,l?0:.128);
  if(front)k.group(0,crown+.063,f-.947,0,-.312,-.102,()=>lightBar(k,l,0,0,1.846,true));
  else lightBar(k,l,crown+.063,f-.643,1.846,true);
  k.box(0,2.524,z,1.947,.102,d-.263,iron);
  if(l<2){
   for(const t of [-3.08,-1.34])k.box(0,2.704,t,.984,.298,.133,chrome);
   for(const t of [-1,1]){
    k.cyl(t*.406,1.621,-f-.038,.39,.064,iron,l?8:14,H);
    k.cyl(t*.406,1.621,-f-.079,.282,.055,'#db8729',l?8:14,H);
    if(!l)k.cyl(t*.406,1.621,-f-.11,.139,.052,chrome,10,H);
   }
  }
  for(const s of sides){
   k.box(s*.427,2.958,-.568,.116,.192,6.051,chrome,l?0:.035);
   if(l<2){
    for(let j=0;j<3;j++){
     const u=-f+d*(j+.5)/3;
     k.box(s*1.18,1.826,u,.062,.984,d/3-.174,chrome);
     for(let n=-2;n<=2;n++)k.box(s*1.219,1.821+n*.16,u,.025,.046,d/3-.236,iron);
    }
    k.box(s*.82,2.229,-f,.431,.143,.083,yellow);
    k.box(s*.837,2.642,z,.264,.188,d-.41,'#e69323');
   }
  }
  const steps=l===2?5:14;
  for(let j=0;j<steps;j++)k.box(0,2.956,-3.28+5.44*j/(steps-1),.828,.083,.081,white);
 }
 if(hit===3){
  k.box(0,1.137,f+.041,1.714,.735,.136,rubber);
  for(let i=-2;i<=2;i++)k.box(0,1.117+i*.121,f+.119,1.596,.049,.023,iron);
  k.box(0,1.792,f+.057,1.852,.713,.087,c,l?0:.036,.069,0,.04);
  k.box(-.134,1.765,f+.112,1.188,.113,.037,cream);
 }else if(!hit&&broken)pitting(k,l,.61,crown+.057,f-1.384,.525);
}

function motorbike(k,l=0,v=0,down=false){
 const c=paint.motorbike[v];
 for(const s of sides){
  const z=.79*s;
  if(l)k.cyl(0,.344,z,.344,.194,rubber,8,0,0,H);
  else{
   k.ring(0,.344,z,.254,.09,rubber,16,8,0,H);
   k.cyl(0,.344,z,.189,.098,iron,12,0,0,H);
  }
  if(l<2)k.cyl(0,.344,z,.105,.237,chrome,8,0,0,H);
  k.beam([s*.107,.351,.802],[s*.107,1.251,.424],.061,.063,chrome);
  k.beam([s*.107,.351,-.79],[s*.107,.384,.082],.094,.079,iron);
  if(!l){
   k.cyl(.201*s,.37,-.47,.069,.959,chrome,8,H);
   if(!down||s>0){
    k.box(.272*s,1.259,.392,.341,.074,.069,rubber);
    k.box(.225*s,.708,-.582,.285,.362,.49,soot,.05);
   }
  }
 }
 k.box(0,.539,-.067,.461,.441,.69,iron,l?0:.103);
 k.box(0,.819,-.403,.461,.212,.828,rubber,l?0:.104);
 k.box(0,.932,.186,.491,.476,.541,c,l?0:.147);
 k.box(down?.08:0,1.251,.396,down?.65:.813,.07,.079,chrome);
 if(l===2)k.cyl(0,1.068,.619,.143,.217,cream,6,H);
 if(l<2){
  k.cyl(0,1.068,.593,.18,.211,iron,l?6:12,H);
  k.cyl(0,1.068,.717,.123,.042,cream,l?6:12,H);
  k.cyl(0,.568,-.093,.179,.5,chrome,10,0,0,H);
  k.box(0,.874,-.839,.241,.09,.061,red);
  if(!down)k.beam([-.081,.497,-.127],[-.321,.023,-.214],.047,.05,iron);
  if(v===3)pitting(k,l,.024,1.171,.213,.159);
 }
}

// A stripped shell at a fire scene. Bent windshield posts and a hollow
// cabin let the ground show through the roof when seen from overhead.
function carShell(k,lod,v){
 const c=['#884831','#694237','#535049','#503b36'][v],char='#292124',rim='#695b50';
 const hood=v===0||v===3;
 shell(k,lod,[[.19,.76,-1.92,1.96,.2,char],[.56,.92,-2.01,2.03,.25,c],
  [.72,.87,-1.97,1.94,.17,c]]);
 k.box(0,.74,-.16,1.57,.06,2.45,char);
 for(const s of sides){
  const back=[s*.71,1.38,-.96],front=[s*.69,1.26,.44];
  k.beam([s*.8,.68,-1.47],back,.1,.13,c);
  k.beam([s*.8,.68,1.12],front,.1,.1,rim);
  k.beam(back,front,.09,.085,c);
  k.box(s*.81,.78,-.19,.115,.2,2.58,c);
  for(const z of [-1.31,1.36]){
   k.cyl(s*.84,.27,z,.27,.22,char,lod?7:12,0,0,H);
   if(lod<2)k.cyl(s*.96,.27,z,.19,.052,rim,8,0,0,H);
  }
  if(lod<2){
   k.beam([s*.74,.77,-.36],[s*.65,1.31,-.34],.076,.066,c);
   k.box(.39*s,.92,-.34,.56,.32,.17,soot,lod?0:.04,-.3);
   k.box(s*.57,.62,2,.39,.18,.13,char);
  }
 }
 k.box(0,1.26,.45,1.43,.081,.1,rim);
 k.box(0,1.36,-.95,1.45,.087,.13,c);
 if(v%2)k.box(-.05,1.34,-.68,1.46,.071,.65,c,0,.12,.08);
 k.box(0,.77,-1.74,1.62,.115,.62,c,0,-.08);
 k.box(0,.76,1.55,1.49,.076,.76,char);
 k.box(.04,hood?1.06:.84,1.54,1.53,.087,.78,c,0,hood?-.73:.095,.07,.075);
 if(!lod){
  k.box(.083,.35,2.08,1.69,.12,.093,rim,.035,0,.085,-.071);
  k.box(0,.66,-2.02,1.49,.18,.08,char);
  for(let i=0;i<4;i++)k.box(-.39+i*.24,.813,1.36,.091,.094,.36,rim);
  pitting(k,0,.24,.845,-1.69,.49);
 }
}

function fallenBike(k,l,v){
 // The lower handlebar has folded against the tank.
 k.group(.65,l?.25:.27,0,0,0,H,()=>motorbike(k,l,v,true));
}
export const motorModels={motorbike,fallenBike,carShell};
for(const [build,types] of [
 [sedan,['sedan','stationWagon','taxi','policeCar']],
 [utility,['pickup','deliveryVan','ambulance']],
 [heavy,['fireEngine','transitBus']]
]){
 for(const type of types)motorModels[type]=(k,lod=0,variant=0)=>build(k,lod,variant%4,type,Math.floor(variant/4));
}
