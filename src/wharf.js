// Buildings on the old harbor streets. Fronts face the street at local +Z.
import {aged,breach,openDoor,ruin} from './decay.js';

const cream='#ffebbc',stone='#b2a18d',trim='#e8d7ae',iron='#3b4850',slate='#45576a',
  glass='#274554',black='#251f25',oak='#84573b',rust='#ac533a',gold='#ffbc4e',
  teal='#246e66',verdigris='#4b9387',sides=[-1,1],pi=Math.PI;

function sash(k,lod,x,y,z,w,h,busted=false){
 if(lod<2)k.box(x,y,z,w+.2,h+.2,.16,trim);
 k.box(x,y,z+.076,w,h,.088,busted?black:glass);
 if(lod===2)return;
 k.box(x,y-h*.5-.08,z+.044,w+.33,.15,.31,stone);
 if(busted){
  k.box(x,y+.08,z+.193,w+.23,.213,.09,oak,0,0,0,-.29);
  if(!lod)k.box(x,y-.32,z+.19,w+.33,.14,.082,'#ac8058',0,0,0,.09);
 }else{
  k.box(x,y+.13,z+.132,w,.074,.05,trim);
  if(!lod)k.box(x,y,z+.14,.053,h,.044,trim);
 }
}

// Individual enamel strokes let the light catch the lettering at any zoom.
const bars={P:'abefg',U:'bcdef',A:'abcefg',T:'ah',O:'abcdef'};
const strokes={
 a:[0,.445,.77,.15],b:[.31,.22,.152,.5],c:[.31,-.22,.152,.5],d:[0,-.445,.77,.15],
 e:[-.31,-.22,.152,.5],f:[-.31,.22,.152,.5],g:[0,0,.72,.15],h:[0,0,.16,1]
};
function letters(k,word,paint,slip=false){
 for(let i=0;i<word.length;i++)k.group(i-(word.length-1)/2,slip&&i===2?-.16:0,.126,0,0,
  slip&&i===2?-.22:0,()=>{
   if(word[i]==='B'){
    k.box(-.31,0,0,.19,1.04,.088,paint);
    for(const s of sides){
     const end=s===1?.206:.295;
     k.box(-.084,s*.445,0,.732,.15,.088,paint);
     k.box(end,s*.224,0,.17,.351,.088,paint);
    }
    k.box(-.043,0,0,.584,.152,.088,paint);
    return;
   }
   for(const letter of bars[word[i]]){
    const [x,y,w,h]=strokes[letter];
    k.box(x,y,0,w,h,.088,paint);
   }
 });
}

function pub(k,lod){
 k=aged(k,1);
 const brick='#b75138',green='#165443',fine=!lod;
 k.box(0,3.28,-.6,10.9,6.56,7.9,brick,fine?.12:0);
 k.box(0,.24,-.6,11.08,.48,8.08,stone);
 k.box(0,3.29,-.6,11.16,.26,8.22,cream);
 k.box(0,6.35,-.6,11.16,.3,8.22,cream);
 // A slate mansard has its ridge set back behind a narrow cornice.
 k.box(0,6.57,-.6,11.62,.25,8.69,iron);
 for(const s of sides){
  k.box(0,7.46,-.6+s*3.71,11.29,.19,2.13,slate,0,s*.95);
  k.box(s*5.1,7.46,-.6,2.13,.18,7.36,slate,0,0,0,-s*.95);
  if(lod<2)for(const z of [-3.1,-.6,1.9])k.group(s*5.45,0,z,0,s*pi/2,0,()=>{
   sash(k,lod,0,4.94,0,1.09,1.76,z===-.6&&s===1);
   sash(k,lod,0,1.84,0,1.37,1.97,z===-3.1);
  });
  const x=3.83*s;
  k.box(x,8.06,-3.08,.8,2.57,.71,brick);
  k.box(x,9.33,-3.08,.99,.22,.93,stone);
  if(lod<2)k.box(x,9.44,-3.08,.59,.04,.47,black);
 }
 k.box(0,8.29,-.6,9.22,.19,6.32,iron);
 if(lod<2){
  for(let i=-3;i<=3;i++)k.box(i*1.42,7.46,3.22,.071,.093,2.18,iron,0,.95);
  breach(k,lod,2.09,8.394,-.61,2.46,1.84,-pi/2,true);
  k.group(0,0,-4.55,0,pi,0,()=>{for(const x of [-3.7,-1.26,1.26,3.7])
   for(const y of [1.81,4.94])sash(k,lod,x,y,0,1.26,1.69,x>2&&y<2)});
 }
 for(const x of [-1.49,.38,2.25,4.12])sash(k,lod,x,4.94,3.35,1.08,1.69,x<0);
 k.box(1.43,1.72,3.414,7.94,2.87,.26,green);
 for(const x of [-.98,3.84]){
  sash(k,lod,x,1.64,3.58,2.21,1.86,x>0);
  k.box(x,2.67,4.19,2.81,.17,1.51,green,0,.38);
  k.box(x,2.37,4.87,2.84,.26,.11,teal);
  if(lod<2)for(const side of sides)k.box(x+side*1.25,2.76,4.19,.154,.059,1.5,cream,0,.38);
 }
 k.box(1.43,.163,4.16,2.32,.326,1.61,stone);
 openDoor(k,lod,1.43,1.44,3.58,1.43,2.3,teal);
 k.group(1.43,3.47,4.05,-.62,0,0,()=>{
  k.box(0,0,0,4.26,1.53,.16,green,.067);
  for(const s of sides){
   k.box(0,s*.702,.085,4.24,.082,.081,gold);
   k.cyl(s*1.8,0,.147,.112,.074,gold,6,pi/2);
  }
  letters(k,'PUB',cream);
 });
 // Copper cap and octagonal oriel on the street corner.
 k.group(-4.21,0,3.03,0,pi/8,0,()=>{
  k.cyl(0,3.61,0,1.87,7.22,brick,8);
  for(const y of [.37,3.25,6.46])k.cyl(0,y,0,1.98,.29,trim,8);
  for(let i=-2;i<=1;i++)k.group(0,0,0,0,i*pi/4-pi/8,0,()=>{
    sash(k,lod,0,4.92,1.74,.97,1.78);
    sash(k,lod,0,1.82,1.74,1.08,1.98,i===-1);
  });
  k.cyl(0,7.05,0,2.16,.36,green,8);
  k.cyl(0,8.27,0,2.2,2.16,verdigris,8,0,0,0,.29);
  k.ball(0,9.48,0,.268,.31,.268,gold);
 });
 if(fine)for(let i=0;i<21;i++)k.box(4.87-(i*2.257)%7.1,5.96-(i%4)*.128,3.354,.267,.105,.023,i%3?'#98452e':'#ce6640');
}

const houses=[
 ['#e3c886',slate,teal,5.25],['#50937a','#914f3b','#a34631',4.62],
 ['#bd5c43','#475866',teal,5.68],['#799dab','#594a43','#925732',3.28]
];
function saltHouse(k,lod,v=0){
 if(v===4)return ruin(k,lod,0,6.42,7.56,5.2,-.54,'#846753',slate);
 k=aged(k,v===1||v===3?2:1);
 const [paint,roof,door,h]=houses[v],s=v%2?-1:1,front=2.98;
 k.box(0,h/2,-.65,6.23,h,7.26,paint,lod?0:.101);
 k.box(0,.26,-.65,6.45,.52,7.41,stone);
 if(!lod)for(let y=.76;y<h;y+=.314)k.box(0,y,-.65,6.28,.038,7.31,'#866951');
 // Tall, street-facing gables with patches of stripped shingles.
 const rise=v===3?2.58:2.12,peak=h+rise,angle=Math.atan2(rise,3.12);
 for(const side of sides){
  const z=-.65+side*3.63;
  k.tri([-3.12*side,h,z],[3.12*side,h,z],[0,peak,z],paint);
  const x=side*1.744,y=peak-Math.tan(angle)*1.744;
  k.box(x,y,-.65,3.55/Math.cos(angle),.224,7.97,roof,0,0,0,-side*angle);
  for(const b of sides)k.box(x,y,-.65+b*3.99,3.55/Math.cos(angle),.21,.145,trim,0,0,0,-side*angle);
  k.box(side*3.052,h*.51,2.977,.176,h,.13,trim);
  k.group(x,y,-.65,0,0,-side*angle,()=>{
    if(lod<2)for(const t of [-1.55,-.87,-.19,.49,1.17,1.85])k.box(t,.117,0,.046,.022,7.85,iron);
    if(v===1&&side===-1||v===3&&side===1)breach(k,lod,-.1,.131,1.39,2.7,2.24,-pi/2,true);
    else if(!lod)for(let j=0;j<8;j++)k.box(.15+((j%4)-2)*.68,.128,(j*2.16+v*3)%7-3.53,.57,.032,.41,j%2?'#82674e':'#41464b');
  });
  if(lod<2){
   k.group(side*3.122,0,-.64,0,side*pi/2,0,()=>{
    for(const p of [-2.02,1.75])sash(k,lod,p,1.57,0,1.02,1.27,v===3);
   });
   k.group(0,0,-4.29,0,pi,0,()=>{
    for(let j=0;j<(v===3?1:2);j++)sash(k,lod,side*1.49,1.6+j*2.48,0,1.06,1.3,v===1&&j===1);
   });
  }
  if(v!==3)sash(k,lod,side*1.46,h-1.07,front,1.23,1.54,v===1&&side===1);
 }
 k.box(0,peak+.065,-.65,.29,.189,8.16,iron);
 k.box(-s*2,peak-.65,-2.4,.65,2.12,.76,rust);
 k.box(-s*2,peak+.426,-2.4,.82,.166,.95,stone);
 sash(k,lod,0,h+.714,front,.76,1,v===3);
 sash(k,lod,-s*1.36,1.69,front,1.64,1.49,v===2);
 k.box(0,.207,3.753,5.75,.414,1.68,oak);
 k.box(s*1.41,.12,4.625,1.59,.24,.465,stone);
 openDoor(k,lod,s*1.39,1.534,3.042,1.16,2.25,door,s);
 const damage=v===1;
 k.box(0,2.82,3.78,5.95,.16,1.82,v===2?teal:roof,0,.22,0,damage?.087:0);
 for(const side of sides){
  if(damage&&side===-1)continue;
  k.box(2.645*side,1.496,4.435,.165,2.31,.165,trim);
  if(lod<2&&side!==s){
   k.box(-s*1.57,1.229,4.433,2.23,.128,.171,trim);
   for(let i=0;i<6;i++)k.box(-s*(.55+i*.36),.802,4.433,.091,.817,.1,trim);
  }
 }
}

// A gutted plate-glass showroom. The projecting fascia hangs from the last
// intact corner while the roof folds down between exposed steel frames.
function autoSales(k,lod){
 const ash='#423734',soot='#2f2a2a',red='#be482c';
 k=aged(k,1);
 k.box(0,.155,-.28,17.66,.31,9.58,'#807065');
 k.box(0,.321,-.46,16.94,.044,8.61,soot);
 k.box(-5.81,2.01,-.46,5.42,3.73,8.93,'#9b6a4c');
 k.box(-5.8,3.94,-.49,5.92,.24,9.29,ash);
 k.box(-5.83,1.72,4.05,4.91,2.65,.18,glass);
 openDoor(k,lod,-4.4,1.49,4.19,1.12,2.33,red);
 for(let i=0;i<6;i++){
  const x=-2.212+i*1.949,h=[4.07,3.94,3.28,1.69,2.27,1.34][i];
  k.box(x,h/2,-4.617,1.967,h,.375,i%3?ash:'#724933');
  k.box(x,h,-4.617,1.975,.14,.438,soot);
 }
 for(let j=0;j<4;j++){
  const x=-3.04+j*3.79;
  k.box(x,2.108,3.89,.298,3.82,.29,iron);
  k.box(x,2.108,-4.53,.34,3.82,.29,iron);
  k.box(x,3.93,-.32,.24,.208,8.8,soot);
  if(j===3)break;
  k.box(x+1.895,.53,3.88,3.79,.461,.31,'#755046');
  k.box(x+1.895,3.78,3.88,3.79,.32,.31,ash);
  if(j===0)k.box(x+1.89,2.12,3.879,3.65,2.79,.126,glass);
  else k.tri([x+.075,.75,3.897],[x+2.61,.75,3.897],[x+.075,2.1,3.897],'#567179');
  if(lod<2){
   k.beam([x,3.88,3.71],[x+1.064,3.06,3.71],.115,.139,rust);
   k.beam([x,3.88,-4.38],[x+.1,3.14,-3.22],.126,.132,rust);
  }
 }
 k.box(-.844,3.94,-.49,4.52,.24,9.29,ash);
 if(lod<2)for(let j=0;j<5;j++)
  k.box(-7.7+j*1.924,4.064,-.49,.075,.047,9.2,soot);
 breach(k,lod,-3.38,4.102,-1.39,4.51,5.32,-pi/2,true);
 for(let i=0;i<4;i++){
  const y=i%2?1.49:2.13;
  k.box(2.18+i*1.03,y,-1.11,1.074,.13,i%2?5.2:7.18,i%3?ash:'#725448',0,.47,0,i*.08);
 }
 k.box(7.028,2.16,-.34,3.71,.19,8.998,ash,0,0,0,-1.194);
 k.beam([.86,4.098,3.91],[7.94,.655,4.98],.39,.36,soot);
 k.box(-3.83,3.8,4.26,9.98,.48,.66,red);
 k.group(-4.56,4.31,4.38,-.51,0,-.069,()=>{
  k.box(0,0,0,5.69,1.72,.199,red,.08);
  k.box(0,.804,.11,5.69,.09,.082,trim);
  letters(k,'AUTO',cream,true);
 });
}

function fishShop(k,lod){
 k=aged(k,1);
 k.box(0,1.656,-.625,8.96,3.31,6.04,verdigris,lod?0:.1);
 k.box(0,.226,-.625,9.16,.452,6.26,stone);
 for(const side of sides){
  const x=4.48*side;
  k.tri([x,3.3,-.62+3.03*side],[x,3.3,-.62-3.03*side],[x,5.13,-.62],verdigris);
  k.box(0,4.08,-.62+side*1.775,9.59,.219,4.168,'#45596b',0,side*.551);
  k.box(0,3.004,-.62+side*3.565,9.6,.224,.153,trim);
  if(lod<2){
   k.group(x,0,-.62,0,side*pi/2,0,()=>{
    sash(k,lod,-1.1,1.7,0,1.38,1.46,side===-1);
    sash(k,lod,1.1,1.7,0,1.38,1.46);
   });
   for(let j=-5;j<=5;j++)k.box(j*.824,4.19,-.62+side*1.77,.059,.056,4.07,iron,0,side*.551);
  }
 }
 k.box(0,5.19,-.62,9.68,.24,.25,cream);
 k.box(-1.35,1.59,2.441,5.29,1.52,.17,black);
 k.box(-1.35,.871,2.868,5.53,.14,1.03,oak);
 k.box(2.71,.169,2.938,2.15,.338,1.176,stone);
 openDoor(k,lod,2.71,1.49,2.456,1.31,2.35,rust);
 for(let i=-5;i<=5;i++){
  const c=i%2?cream:'#be4e33';
  k.box(i*.8,2.602,3.279,.806,.119,1.922,c,0,.277);
  if(lod<2)k.box(i*.8,2.263,4.17,.8,.238,.104,c);
 }
 for(const side of sides)k.box(4.15*side,1.24,4.06,.159,2.48,.171,teal);
 // Carved wooden fish on the ridge board.
 k.group(0,4.73,1.61,-.662,0,0,()=>{
  k.box(0,0,0,5.48,1.96,.25,teal,.117);
  k.ball(-.31,0,.153,1.634,.69,.25,cream,14);
  k.tri([.838,0,.213],[1.93,-.723,.213],[1.93,.723,.213],gold);
  k.cyl(-1.27,.061,.357,.125,.102,iron,8,pi/2);
  if(!lod)for(const x of [-.53,-.115,.3])k.box(x,0,.395,.108,.679,.077,gold,0,0,0,.31);
 });
}
export const wharfModels={pub,saltHouse,autoSales,fishShop};
