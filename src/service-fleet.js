import {openPanel} from './machinery.js';

// Dimensions include the spare wheels, bumper guards and projecting barrel.
// Units are metres, front +Z. Keep these bounds even for damaged variants.
export const serviceSizes={
 battleTank:[3.6,8],humvee:[2.4,4.9],jeep:[2,4.1],armyTruck:[2.7,7.4],armoredCarrier:[2.9,6.6]
};
const half=Math.PI/2,pair=[-1,1];
const rubber='#292a2b',black='#1e2426',iron='#3a4244',steel='#738388',brass='#dc9f40';
const glass='#254455',cream='#ffe8ac',red='#bd4332',rust='#8d4931';
const colors=[
 ['#88934e','#515e39','#b5b77d'],
 ['#cba066','#846442','#f0cd8e'],
 ['#64808a','#374f59','#91a7ae'],
 ['#796e4c','#544537','#968159']
];

// Shared bevels, metalwork and wheel treatment. At atlas transition scale
// the body and wheel silhouettes carry the detail without separate fasteners.
function finish(k,lod,v,damage,civilian=false){
 const [paint,shade,top]=civilian?['#d06139','#7a3d32','#f6d991']:colors[v%4];
 const worn=v===3,hit=damage===1,side=v%2?1:-1,near=!lod,mid=lod<2,n=near?12:8;
 const box=(x,y,z,w,h,d,c,b=0,...r)=>k.box(x,y,z,w,h,d,c,near?b:0,...r);
 function axle(x,z,r,w){
  if(near)box(0,r,z,x*2,.19,.22,iron);
  for(const s of pair){
   const rim=x+w/2;
   if(damage&&s===side&&z>.98){
    box(s*x,.057,z,w+.017,.114,r*1.84,rubber,.046);
    k.cyl(s*x,r*.825,z,r*.691,w*.92,iron,n,0,0,half);
    if(mid)k.cyl(s*rim,r*.825,z,r*.49,.041,steel,n,0,0,half);
    if(near)k.cyl(s*(rim+.028),r*.825,z,r*.233,.055,black,6,0,0,half);
    continue;
   }
   const hub=(u,radius,width,col)=>k.cyl(s*u,r,z,radius,width,col,n,0,0,half);
   if(!mid){box(s*x,r,z,w,r*2,r*1.87,rubber);continue}
   hub(x,r,w,rubber);
   hub(rim,r*.62,.045,shade);
   if(!near)continue;
   hub(rim+.024,r*.44,.04,paint);
   k.cyl(s*(rim+.05),r,z,r*.18,.04,iron,6,0,0,half);
   for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    box(s*x,r+.96*r*Math.cos(a),z+.96*r*Math.sin(a),w+.023,.08*r,.31*r,black,0,a);
   }
  }
 }
 function grille(width,y,z,count){
  box(0,y,z,width,.48,.09,shade,.04);
  if(!mid)return;
  const step=width*.59/count;
  for(let i=0;i<count;i++)box((i-(count-1)/2)*step,y,z+.055,.52*step,.35,.045,black);
  for(const s of pair){
   const x=width*.395*s;
   if(hit&&s===side){
    k.cyl(x,y,z+.066,.164,.061,black,n,half);
    continue;
   }
   if(near)k.cyl(x,y,z+.055,.166,.074,iron,12,half);
   k.cyl(x,y,z+.096,.119,.056,worn&&s<0?black:cream,n,half);
  }
 }
 // Angular lip around a dark penetration and pieces of torn sheet metal.
 function breach(x,y,z,r){
  k.cyl(x,y,z,r,.057,'#513b32',7);
  k.cyl(x-.31*r,y+.006,z+.42*r,r*.68,.061,'#3a3431',6);
  k.cyl(x+.49*r,y+.006,z-.24*r,r*.61,.054,'#6c5041',6);
  k.cyl(x,y+.026,z,r*.78,.053,black,6);
  if(!mid)return;
  for(const [a,h] of [[-.7,.32],[.12,.13],[.84,.27],[2.98,.26],[4.31,.19]]){
   const c=Math.cos(a),s=Math.sin(a);
   const tip=[x+r*c*(1+h),y+h*r,z+r*s*(1+h)];
   const left=[x+r*(.71*c-.32*s),y+.045,z+r*(.71*s+.32*c)];
   const right=[x+r*(.71*c+.32*s),y+.045,z+r*(.71*s-.32*c)];
   k.tri(left,tip,right,h>.22?steel:'#675649');
   k.tri(right,tip,left,iron);
  }
  if(near)for(const [u,t] of [[.94,-.59],[.81,-1.03],[-.8,.81]])
   k.cyl(x+r*u,y+.012,z+r*t,.146*r,.036,black,6);
 }
 function scar(x,y,z,scale){
  if(!worn||!mid)return;
  for(const [u,t,r,c] of [[0,0,.42,rust],[.25,-.11,.35,iron],[.04,.04,.24,black],[-.46,.19,.12,rust]]){
   y+=.009;
   k.cyl(x+scale*u,y,z+scale*t,r*scale,.018,c,6);
  }
 }
 function vent(x,y,z,w,d){
  if(!mid)return;
  box(x,y,z,w,.046,d,iron,.02);
  if(near)for(let i=-2;i<=2;i++)box(x,y+.028,z+i*d*.19,w*.93,.05,d*.067,steel);
 }
 function hatch(x,y,z,r){
  k.cyl(x,y,z,r,.13,shade,n);
  if(!mid)return;
  const open=worn||damage;
  if(open)k.cyl(x,y+.06,z,.85*r,.04,black,n);
  const lid=(t,a)=>{
   k.cyl(x,t,z-a*r,.9*r,.08,top,n,a);
   if(near)box(x,t+.063,z-a*r,r*.9,.11,.085,iron);
  };
  lid(y+(open?r:.09),open?1.22:0);
 }
 // Broad chevron stencil. The shoulder of an armored hull is visible
 // even when taller buildings obscure all but the roof.
 function insignia(x,y,z,r){
  if(!mid||civilian||worn)return;
  for(const s of pair)box(x+s*.2*r,y,z,.56*r,.019,.167*r,cream,0,0,s*.69);
 }
 return {paint,shade,top,worn,damage,hit,side,mid,near,n,box,axle,grille,scar,vent,hatch,insignia,breach};
}

// A one-piece glazed cabin with an inclined windshield and split panes.
function cabin(k,f,w,z,d,base,height){
 const {box,paint,shade,worn,hit,side,mid,near}=f;
 const y=base+height*.5,front=z+d/2,roof=base+height;
 box(0,y,z-.13,w,hit?height-.19:height,d-.26,hit?black:worn?iron:glass,.13);
 box(0,roof,z-.13,w+.12,.14,d-.03,paint,.065,hit?.079:0,0,hit?-.118*side:0);
 if(!mid)return;
 if(hit){
  box(-side*w*.253,y,front-.145,w*.443,height*.98,.12,glass,.05,-.34);
  if(near)for(const [u,t] of [[-.41,.31],[-.18,.46],[-.44,-.28],[-.098,-.36]]){
   k.rod([-side*w*.26,y,front-.073],[side*w*u,y+height*t,front-.073-height*t*.354],.013,steel,4);
  }
 }else box(0,y,front-.145,w-.075,height*.98,.12,worn?black:'#467788',.05,-.34);
 for(const s of pair){
  const x=s*(w/2-.049);
  box(x,y,front-.12,.108,height*1.05,.12,paint,.04,-.34);
  box(x,y,z-d/2+.05,.12,height,.14,shade);
  if(near&&(!hit||s!==side)){
   box(s*(w/2+.087),y-.06,front-.24,.16,.29,.13,iron,.045);
   box(s*(w/2+.03),y-.12,front-.24,.22,.044,.04,steel);
  }
 }
 box(0,y,front-.081,.075,height*1.04,.067,shade,0,-.34);
 if(near&&!worn&&!hit)box(-w*.26,y+.18,front-.15,w*.31,.052,.022,'#8caeb1',0,-.34);
}
function spare(k,z,y,r,color,lod){
 k.cyl(0,y,z,r,.27,rubber,lod?8:16,half);
 if(lod!==2)k.cyl(0,y,z-.143,r*.63,.082,color,10,half);
 if(!lod)k.cyl(0,y,z-.204,r*.24,.054,iron,6,half);
}

function jeep(k,lod,v,damage){
 const f=finish(k,lod,v,damage,v===2),{paint,shade,top,box,near,mid,worn,hit,axle,grille,scar,insignia}=f;
 axle(.754,-1.06,.406,.307);axle(.754,1.24,.406,.307);
 box(0,.61,.1,1.48,.39,3.53,shade,.14);
 box(0,.958,-.375,1.69,.58,2.51,paint,.124);
 box(0,1.236,-.326,1.337,.056,1.931,shade,.02);
 box(0,1.046,1.32,1.39,.447,1.049,paint,.105);
 box(0,.619,1.888,1.88,.2,.215,iron,.052,0,0,hit?.248*f.side:0);
 grille(1.32,.984,1.838,7);
 spare(k,-1.794,1.088,.429,paint,lod);
 for(const s of pair){
  box(.777*s,.914,1.25,.371,.139,1.139,paint,.063);
  box(.78*s,.914,-1.06,.358,.16,1.175,shade,.066);
  if(!mid)continue;
  box(s*.853,.61,.1,.24,.112,1.098,iron);
  box(s*.688,1.54,-1.26,.106,.804,.12,shade,0,.22);
  box(s*.71,1.56,.726,.09,.789,.083,shade,0,-.181);
  box(s*.44,1.277,-.249,.579,.57,.187,rubber,.08,-.147);
  if(near){
   box(s*.44,1.564,-.289,.313,.17,.165,rubber,.067);
   box(s*.634,1.036,-1.628,.188,.103,.048,red);
   k.rod([s*.72,1.4,.757],[s*.91,1.63,.75],.036,iron);
   box(s*.906,1.64,.75,.148,.19,.071,iron,.034);
   box(s*.844,1.075,-.278,.034,.059,.222,steel);
   box(s*.859,.937,.304,.04,.31,.054,shade);
  }
 }
 if(hit)box(-f.side*.349,1.548,.721,.65,.704,.071,iron,.03,-.181);
 else box(0,1.548,.721,1.426,.704,.071,worn?iron:glass,.03,-.181);
 if(mid)box(0,1.536,.757,.059,.726,.072,paint,0,-.181);
 if(!hit&&(v===0||v===2))box(0,1.941,-.32,1.636,.152,2.131,top,.075);
 else{
  box(0,1.935,.648,1.555,.1,.129,shade);
  box(0,1.913,-1.157,1.519,.112,.139,iron);
  for(const s of pair)box(s*.686,1.926,-.276,.112,.109,1.825,iron);
 }
 if(!lod&&v===2&&!hit)for(const s of pair){
  box(s*.577,2.037,-.331,.068,.085,1.67,iron);
  box(0,2.073,s*.547-.331,1.172,.054,.066,steel);
 }
 if(hit)f.breach(f.side*.147,1.267,1.295,.427);
 else if(damage)openPanel(k,lod,0,1.271,1.313,1.142,.868,paint);
 else{
  insignia(0,1.28,1.29,.77);
  scar(.19,1.277,1.343,.745);
 }
}

function humvee(k,lod,v,damage){
 const f=finish(k,lod,v,damage),{paint,shade,box,near,mid,axle,grille,vent,hatch,scar,insignia}=f;
 for(const z of [-1.482,1.502])axle(.919,z,.495,.384);
 box(0,.745,-.078,1.865,.616,4.33,shade,.13);
 box(0,1.105,.04,2.104,.476,4.33,paint,.109);
 box(0,.78,2.266,2.259,.246,.286,iron,.066,0,0,f.hit?-.226*f.side:0);
 grille(1.754,1.084,2.201,8);
 cabin(k,f,1.884,-.078,2.16,1.283,.713);
 box(0,1.589,-1.646,1.908,.233,1.521,paint,.112,-.565);
 for(const s of pair){
  for(const z of [-1.48,1.488])box(s*.93,1.076,z,.468,.21,1.379,shade,.096);
  if(!mid)continue;
  box(s*.962,1.65,-.264,.087,.742,.134,paint);
  const high=[s*.952,1.86,-1.12],tail=[s*.952,1.29,-2.146];
  k.tri([s*.952,1.29,-1.12],s>0?tail:high,s>0?high:tail,shade);
  box(s*1.035,.664,.01,.213,.103,1.777,iron);
  if(near){
   for(const z of [-.641,.272]){
    box(s*1.054,1.083,z,.07,.439,.851,paint,.034);
    box(s*1.104,1.188,z-.211,.042,.071,.203,iron);
   }
   box(s*.782,1.058,-2.131,.196,.149,.114,red);
   box(s*.948,1.3,-2.004,.112,.27,.115,iron);
   box(s*.612,1.716,-1.644,.097,.056,1.315,shade,0,-.565);
  }
 }
 if(f.hit)f.breach(f.side*.258,1.343,1.568,.543);
 else if(damage)openPanel(k,lod,0,1.344,1.533,1.567,1.018,paint);
 else vent(0,1.356,1.383,1.036,.491);
 hatch(.21,2.129,-.353,.404);
 if(!f.hit)insignia(-.525,2.074,.106,.635);
 if(!damage)scar(-.216,1.351,1.703,.68);
}

function armyTruck(k,lod,v,damage){
 const f=finish(k,lod,v,damage),{paint,shade,top,box,near,mid,worn,axle,grille,vent,scar,insignia}=f;
 for(const z of [-2.677,-1.42,2.279])axle(1.011,z,.552,.416);
 box(0,.81,0,1.873,.574,6.91,iron,.15);
 box(0,1.361,1.582,2.262,.943,1.924,paint,.13);
 box(0,1.385,2.837,1.736,.726,1.282,paint,.145);
 box(0,.822,3.494,2.447,.262,.301,shade,.103,0,0,f.hit?-.244*f.side:0);
 grille(1.594,1.331,3.435,9);
 cabin(k,f,2.09,1.632,1.885,1.74,.88);
 // Ribbed canvas over a separate steel bed, open at the tailgate.
 box(0,1.421,-1.53,2.47,.727,4.106,paint,.094);
 box(0,2.166,-1.534,2.325,1.13,4.05,shade,.147);
 box(0,2.683,-1.534,2.291,.831,4.091,top,.387);
 for(const s of pair){
  box(1.08*s,1.243,2.334,.432,.243,1.636,paint,.082);
  if(!mid)continue;
  box(1.241*s,1.686,-1.542,.102,.11,4.072,shade);
  box(s*1.137,.708,1.042,.271,.118,.951,steel);
  box(s*1.138,1.435,1.689,.058,.745,1.416,paint);
  box(s*1.179,1.593,1.228,.05,.084,.266,iron);
  box(s*.918,1.331,-3.585,.262,.162,.068,red);
 }
 if(mid){
  box(0,2.192,-3.576,1.778,.937,.041,black,.014);
  for(let i=-2;i<=2;i++){
   const z=-1.55+.936*i;
   box(0,3.095,z,1.638,.05,.074,shade);
   if(near)for(const s of pair){
    k.beam([s*.795,3.103,z],[s*1.153,2.827,z],.073,.068,shade);
    box(s*1.157,2.309,z,.067,1.071,.071,shade);
    box(s*1.236,1.413,z,.097,.724,.128,shade);
   }
  }
  if(worn)box(-.33,3.096,-.47,.796,.043,1.003,iron,0,0,.226);
 }
 if(f.hit){
  f.breach(f.side*.18,1.751,2.934,.449);
  f.breach(-f.side*.186,3.125,-1.446,.716);
 }else if(damage)openPanel(k,lod,0,1.75,2.961,1.271,.814,paint);
 else vent(0,1.748,2.879,.956,.481);
 if(!f.hit)insignia(0,2.699,1.561,1.04);
 scar(.507,3.105,-2.596,.757);
}

function armoredCarrier(k,lod,v,damage){
 const f=finish(k,lod,v,damage),{paint,shade,box,near,mid,axle,hatch,vent,scar,insignia}=f;
 for(const z of [-2.389,-1.108,.934,2.248])axle(1.131,z,.576,.462);
 box(0,.984,-.08,2.056,1.067,5.976,shade,.241);
 box(0,1.426,-.022,2.773,.496,6.257,shade,.17);
 box(0,1.795,-.561,2.626,.87,5.289,paint,.251);
 box(0,1.854,2.351,2.513,.305,1.721,paint,.137,.494);
 box(0,2.143,1.606,1.93,.353,.628,shade,.115);
 if(mid){
  for(const s of pair){
   box(s*.529,2.187,1.915,.761,.222,.084,glass,0,.18);
   box(s*1.007,1.531,3.083,.309,.146,.156,cream);
   for(const z of [-2.458,-1.265,-.089,1.083]){
    if(f.hit&&s===f.side&&z<.2&&z>-2){
     box(1.317*s,1.827,z,.068,.471,.936,iron,0,.22);
     continue;
    }
    box(1.319*s,1.862,z,.194,.571,1.109,paint,.069);
    if(near)box(1.419*s,1.943,z,.033,.098,.44,black);
   }
   box(s*.992,1.384,-3.135,.179,.105,.079,red);
  }
 }
 hatch(-.509,2.287,-.206,.547);
 hatch(.628,2.283,-.37,.368);
 if(f.hit)f.breach(f.side*.19,2.234,-2.061,.736);
 else if(damage)openPanel(k,lod,0,2.232,-2.166,1.74,1.334,paint);
 else{
  vent(0,2.242,-2.162,1.417,.892);
  scar(-.38,2.241,-1.141,.742);
 }
 insignia(0,2.241,.831,.912);
 if(near)for(const s of pair)k.rod([s*.91,2.177,-2.628],[s*.96,2.918,-2.793],.033,iron);
}

function battleTank(k,lod,v,damage){
 const f=finish(k,lod,v,damage),{paint,shade,top,box,mid,near,n,worn,hatch,vent,scar,insignia}=f;
 for(const s of pair){
  const thrown=damage&&s===f.side;
  if(thrown){
   box(s*1.337,.558,-1.922,.768,1.116,3.844,black,.326);
   box(s*1.334,.091,1.069,.769,.179,2.231,iron);
   box(s*1.334,.438,.314,.773,.147,1.183,black,0,.636);
  }else box(s*1.337,.558,-.803,.768,1.116,6.082,black,.326);
  if(mid){
   for(let i=-3;i<=3;i++){
    const z=-.8+i*.786;
    if(thrown&&i===2)continue;
    if(thrown&&i===3)k.cyl(s*1.416,.529,z,.383,.555,iron,n,0,0,half);
    k.cyl(s*1.709,.529,z,.383,.068,shade,n,0,0,half);
    if(near)k.cyl(s*1.743,.529,z,.221,.091,paint,8,0,0,half);
   }
   if(near)for(let i=-9;i<=9;i++){
    const z=-.8+i*.307;
    if(!thrown||z<0)box(s*1.343,1.089,z,.798,.118,.208,iron);
    if(Math.abs(i)<9)box(s*1.347,.085,z,.793,.146,.21,iron);
   }
   if(near)for(const end of pair)for(let i=-1;i<=1;i++){
    if(thrown&&end>0)continue;
    const a=i*.583;
    box(s*1.346,.554+.452*Math.sin(a),-.803+end*(2.552+.477*Math.cos(a)),.764,.166,.087,iron,0,-end*a);
   }
  }
  if(thrown)box(s*1.493,1.279,-1.935,.524,.23,3.756,paint,.084);
  else box(s*1.493,1.279,-.796,.524,.23,6.034,paint,.084);
 }
 box(0,1.037,-.803,2.615,1.219,5.929,shade,.263);
 box(0,1.539,-.951,2.938,.435,5.173,paint,.15);
 box(0,1.379,1.671,2.811,.331,1.174,paint,.139,.49);
 if(damage===2)openPanel(k,lod,0,1.759,-2.949,1.795,1.066,paint);
 if(mid)for(const s of pair){
  if(damage!==2)vent(s*.603,1.761,-2.991,.871,.683);
  box(s*1.379,1.46,1.949,.284,.159,.176,cream);
  for(let i=-2;i<=(damage&&s===f.side?0:2);i++)box(s*1.635,1.37,-.824+i*1.064,.256,.415,.98,shade,.088);
 }
 k.cyl(0,1.739,-.735,1.277,.277,iron,n);
 k.group(0,2.225,-.722,0,worn?-.299:.104,0,()=>{
  box(0,0,-.08,2.294,.946,2.586,shade,.286);
  box(0,.249,-.124,2.389,.664,2.371,paint,.291);
  box(0,.039,1.156,.978,.686,.739,top,.239);
  if(f.hit){
   // Sheared muzzle, still hanging by the bent forward sleeve.
   k.cyl(0,.06,2.027,.148,1.234,iron,n,half);
   k.rod([0,.06,2.608],[.524,-.89,3.664],.138,iron,n);
   k.rod([.453,-.762,3.521],[.645,-1.11,3.91],.223,shade,n);
  }else{
   k.cyl(0,.06,2.931,.148,3.042,iron,n,half);
   k.cyl(0,.06,4.302,.23,.599,shade,n,half);
  }
  if(mid){
   if(!f.hit)k.cyl(0,.06,4.6,.157,.034,black,n,half);
   k.cyl(0,.06,1.983,.242,1.022,paint,n,half);
   k.cyl(0,.06,2.542,.203,.159,brass,n,half);
   for(const s of pair){
    box(s*1.108,.267,-.092,.29,.485,1.592,top,.126);
    if(near)for(let i=-1;i<=1;i++)box(s*1.113,.271,-.092+i*.614,.305,.522,.078,shade);
   }
  }
  hatch(-.353,.633,-.325,.562);
  vent(.616,.591,-.564,.48,.683);
  if(f.hit)f.breach(.302,.589,.379,.643);
  else{
   insignia(.229,.591,.547,.898);
   scar(.541,.594,.331,.97);
  }
 });
}

export const serviceModels={};
for(const [type,builder] of Object.entries({battleTank,humvee,jeep,armyTruck,armoredCarrier})){
 serviceModels[type]=(k,lod=0,v=0)=>builder(k,lod,v%4,v>>2);
}
