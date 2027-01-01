// The street runs along +Z. All footprints, apron textures and approaches
// use this same local frame, so a rotated site still meets its road.
import {rng} from './valley.js';
import {mallPlan,paintMall} from './promenade.js';
const sizes={fuel:[52,40],rest:[64,38],store:[40,32]};
export function retailPlan(kind){
 if(kind==='mall')return mallPlan();
 const [w,d]=sizes[kind],items=[];
 const put=(type,x,z,variant=0,yaw=0)=>items.push({type,x,z,variant,yaw,scale:1});
 if(kind==='fuel'){
  put('highwayShop',0,-12,1);
  put('fuelRoof',0,4);
 }else if(kind==='rest'){
  put('restHall',-6,-10);
  put('restPorch',15,-10);
 }else put('highwayShop',0,-7);
 return {w,d,items};
}

const cream='#ecd5a3',brick='#b2593b',plaster='#d6a168',gold='#e7a439',teal='#2b736f',
 red='#aa4033',glass='#39636a',steel='#54585b',iron='#38383a',soot='#302b2d',
 white='#f8e4b6',dark='#211f26',brown='#764235',bronze='#7e5539',mint='#83ac99';
const pair=[-1,1],half=Math.PI*.5;

// Raised enamel letters. Tilt the sign toward the high camera. Uneven
// pigment and an occasional slipped letter keep the sign readable at scale.
const glyphs={O:'abcdef',U:'bcdef',T:'ah',L:'def',E:'adefg',S:'acdfg',
 F:'aefg',M:'bcfexy',A:'abcefg',R:'abefgj'};
const strokes={
 a:[0,.44,.64,.128],b:[.255,.211,.13,.465],c:[.255,-.211,.13,.465],
 d:[0,-.44,.64,.128],e:[-.255,-.211,.13,.465],f:[-.255,.211,.13,.465],
 g:[0,0,.557,.129],h:[0,0,.14,.94],x:[-.13,.256,.124,.45,.53],
 y:[.13,.256,.124,.45,-.53],j:[.13,-.224,.15,.54,.55]
};
function fascia(k,word,x,y,z,height,col,lod){
 const width=(word.length*.84+.25)*height;
 k.group(x,y,z,-.55,0,0,()=>{
  k.box(0,0,0,width,height*1.37,.49,brown,lod?0:.13);
  k.box(0,0,.255,width-.13,height*1.35-.14,.14,col);
  for(const s of pair)k.box(0,s*height*.616,.324,width-.14,.075,.1,gold);
  for(let i=0;i<word.length;i++){
   const faded=i===word.length-2;
   k.group((i-(word.length-1)/2)*.84*height,faded?-.03*height:0,.36,0,0,faded?-.1:0,()=>{
    for(const stroke of glyphs[word[i]]){
     const [u,v,a,b,r]=strokes[stroke];
     k.box(u*height,v*height,0,a*height,b*height,.14,faded?'#d7b174':white,0,0,0,r);
    }
   });
  }
 });
}

// Open shopfront. The door leaves pivot about the frame into the arcade.
// Dark recesses and torn reflections mark broken sections of the glazing.
function entry(k,x,z,w,lod,trim,broken){
 k.group(x,0,z,0,0,0,()=>{
  k.box(0,1.58,0,w,3.16,.18,dark);
  for(const s of pair){
   const u=s*(w/4+.52),a=(w-2.45)/2;
   k.box(u,1.6,.1,a,2.66,.08,broken&&s>0?soot:glass);
   if(lod<2){
    k.box(u,2.6,.15,a,.57,.08,broken&&s>0?iron:'#82a7a1');
    k.box(u,1.52,.22,.093,2.93,.133,trim);
    k.box(u,.29,.16,a+.09,.34,.28,trim);
    k.box(s*1.02,1.61,.16,.11,3.2,.21,cream);
    if(broken&&s>0){
     k.tri([u-a*.45,2.28,.17],[u-.173,1.4,.17],[u-.03,2.28,.17],glass);
     k.tri([u+.1,.51,.17],[u+a*.49,.53,.17],[u+a*.42,1.91,.17],glass);
    }
   }
   k.group(s,.04,.12,0,s*(broken?1.84:1.23),0,()=>{
    k.box(-s*.5,1.3,0,1,2.6,.12,trim);
    if(lod<2){
     k.box(-s*.5,1.55,0,.82,1.76,.155,glass);
     k.box(-s*.88,1.19,0,.065,.54,.205,gold);
    }
   });
  }
  k.box(0,2.72,.16,2.04,.12,.14,cream);
 });
}
function scar(k,x,y,z,lod){
 if(lod===2)return;
 const path=[[0,0],[-.22,-.43],[.06,-.57],[-.32,-1.14],[-.23,-1.26],[-.52,-1.84]];
 for(let i=1;i<path.length;i++){
  const at=([u,v])=>[x+u,y+v,z];
  k.beam(at(path[i-1]),at(path[i]),.105-i*.009,.046,brown);
 }
}
function streaks(k,x,y,z,n,lod,seed){
 if(lod===2)return;
 const rand=rng(seed);
 for(let i=0;i<n;i++){
  const h=.18+rand()**3*1.46;
  k.box(x+rand()*1.6,y-h/2,z,.075+rand()*.19,h,.023,i%3?brown:'#905835');
 }
}
function corrosion(k,x,y,z,lod,seed){
 const rand=rng(seed);
 for(let i=0;i<(lod===2?2:lod?5:9);i++){
  const width=.2+rand()*.91;
  k.box(x+(rand()-.5)*1.45,y+.015+i*.003,z+(rand()-.5)*2.24,
   width,.038,.48+rand()*1.51,rand()>.59?'#9d633c':'#745338',0,0,rand()*.31-.16);
 }
}

// Partial roof failure is structural. The dead bays have no front wall or
// ceiling, only a charred end wall, the floor slab and broken trusses.
function gutted(k,lod,w,d,h){
 k.box(0,.13,0,w,.25,d,iron);
 k.box(0,h*.46,-d/2+.26,w,h*.92,.5,'#5e493e');
 k.box(0,h*.36,-d/2+.54,w*.86,h*.72,.13,soot);
 for(const s of pair){
  k.box(s*(w/2-.25),h*.44,-d*.18,.5,h*.88,d*.64,brown);
  k.box(s*(w/2-.27),h*.21,d*.24,.54,h*.42,d*.22,'#674637');
  k.box(s*(w/2-.27),h*.11,d*.425,.54,h*.22,d*.15,brick);
  k.box(s*(w/2-.38),h*.52,-d*.39,.46,h,.56,iron);
 }
 k.box(.2,1.49,-1,w*.76,.34,d*.64,'#393638',0,.14,0,-.06);
 for(const s of pair)k.beam([s*w*.49,h*.84,-d*.46],[s*w*.16,h*.23,d*.15],.42,.38,soot);
 for(let i=-2;i<=2;i++){
  const x=i*w*.178;
  k.beam([x,h*.94,-d*.47],[x,.29,d*(i%2?.22:.38)],.23,.27,i%2?steel:brown);
  if(!lod)k.box(x,1.03,d*.39,w*.13,.31,d*.18,iron,0,-.29,0,i*.18);
 }
 for(let i=0;i<3;i++)k.box(-w*.5+w*.13*(i+.5),1-i*.24,d*.48,w*.13,2-i*.48,.37,brown);
}

function outlet(k,lod,v){
 const near=!lod,far=lod===2,dead=v===3;
 const accent=[teal,red,'#3e687b',teal][v],cover=[teal,brick,steel,'#5d6257'][v];
 const h=[6.6,7.1,6.3,6.6][v];
 for(let i=-1;i<=1;i++){
  const x=7.3*i;
  if(dead&&i>=0){
   if(i===0)k.group(3.65,0,0,0,0,0,()=>gutted(k,lod,14.58,18,h));
   continue;
  }
  k.box(x,h*.5,0,7.29,h,18,i===0?plaster:brick);
  k.box(x,h,0,7.3,.38,18.3,cream);
  k.box(x,h+.14,0,7.28,.22,17.85,dead?iron:'#876855');
  if(i===-1)corrosion(k,x,h+.25,-4+2*v,lod,654+v);
  k.box(x,3.85,9,7.29,.51,.49,cream);
  k.box(x,5.3,9,6.96,1.58,.19,accent);
  entry(k,x,9.01,6.57,lod,accent,dead||v===i+1);
  k.box(x,3.53,10.23,7.27,.24,2.62,accent,0,.21);
  k.box(x,3.25,11.49,7.29,.36,.19,cream);
  for(const s of pair)k.box(x+s*3.45,1.64,11.3,.39,3.28,.37,plaster);
  if(!far){
   k.box(x,5.32,9.18,4.77,.78,.11,cream);
   k.box(x,5.32,9.26,3.09,.21,.12,dead?iron:accent);
   k.box(x,h+.38,-8.96,7.28,.45,.32,brown);
   for(const s of pair){
    k.box(x+s*2.96,5.15,9.15,.24,2.25,.38,cream);
    k.box(x+s*3.45,.49,11.3,.51,.98,.51,brown);
    if(near)k.box(x+s*3.45,3,11.3,.6,.3,.61,cream);
   }
   streaks(k,x-3.2,h-.19,9.12,5,lod,1157+i+v*17);
   k.box(x+.5,h+.26,-2,1.19,.18,11.8,'#614f40',0,0,.04);
   if(near)for(let j=-3;j<=3;j++){
    k.box(x+j*.93,3.68,10.23,.08,.047,2.63,gold,0,.21);
    k.box(x+j*.93,3.25,11.61,.34,.36,.1,accent);
   }
  }
 }
 // Stepped corner facades and hips around the center skylight.
 if(!dead){
  k.box(0,h+.59,8.23,8.7,1.39,2.07,v===1?brick:plaster);
  k.box(0,h+1.31,8.23,8.99,.28,2.36,cream,near?.13:0);
  k.box(0,h+1.13,-.5,6.89,1.72,13.74,iron);
  for(const s of pair){
   k.box(s*1.95,h+2,-.5,4.04,.32,13.98,cover,0,0,0,-.29*s);
   k.box(s*1.95,h+2.19,-.5,2.91,.08,11.96,v===2?iron:mint,0,0,0,-.29*s);
   if(!far)for(let j=-3;j<=3;j++){
    k.box(s*1.95,h+2.23,j*1.78-.5,4.1,.12,.14,steel,0,0,0,-.29*s);
   }
  }
  k.box(0,h+2.65,-.5,.32,.27,14.22,cream);
  if(!far){
   scar(k,2.05,h+1.16,9.29,lod);
   k.box(6.43,h+.47,-5,5,.48,6,cover,0,0,.16);
  }
 }
}

function outletWing(k,lod,v){
 if(v){gutted(k,lod,21.4,16,7.65);return}
 k.box(0,3.36,0,21.4,6.72,16,brick);
 for(const s of pair){
  entry(k,s*5.31,8.06,9,lod,bronze,true);
  k.box(0,6.84,s*4.16,21.98,.56,9.15,teal,0,.27*s);
  k.box(0,5.62,s*8.41,21.9,.42,.52,cream);
  if(lod<2)for(let i=-5;i<=5;i++)k.box(i*2,7.14,s*4.16,.114,.125,9.16,mint,0,.27*s);
 }
 k.box(0,8,0,21.95,.48,.57,cream);
 k.box(0,3.83,8.75,21.5,.6,2.3,cream);
}
function outletGate(k,lod){
 // The court can be seen through the open barrel-vaulted entrance.
 for(const s of pair){
  k.box(8.69*s,4.57,0,4.48,9.14,18,brick);
  k.box(8.69*s,8.48,0,4.7,1.1,18.35,cream);
  k.box(8.69*s,9.28,0,4.54,.65,18.26,teal);
  k.box(8.69*s,2.25,9.54,3.77,4.5,1.18,plaster);
  k.box(8.69*s,4.57,9.37,4.29,.53,1.88,cream);
  k.box(8.69*s,1.97,10.11,2.07,3.94,.2,dark);
  for(let i=-1;i<=1;i++){
   k.box(8.69*s+i*1.05,6.28,9,.68,2.14,.4,glass);
   if(!lod)k.box(8.69*s+i*1.05,6.61,9.25,.58,1.26,.09,mint);
  }
  if(lod<2)streaks(k,s*8.69-.72,4.24,10.15,5,lod,675+s);
 }
 const point=(a,z)=>[6.53*Math.sin(a),8.42+5.6*Math.cos(a),z];
 for(let i=-6;i<6;i++){
  const a=i*Math.PI/12,b=a+Math.PI/12;
  for(let j=-2;j<=2;j++){
   const z=j*3.57;
   if((j===-1&&i>=1&&i<=3)||(j===0&&i===1))continue;
   k.quad(point(a,z-1.785),point(a,z+1.785),point(b,z+1.785),point(b,z-1.785),i%2?teal:'#57948b');
  }
  for(const z of [-8.93,0,8.93])k.beam(point(a,z),point(b,z),.28,.32,z>0?cream:steel);
  if(lod<2||i%2===0)k.beam(point(a,-9),point(a,9),.168,.18,iron);
 }
 for(const s of pair){
  k.box(6.42*s,9.81,8.33,.49,5.22,.56,iron);
  k.box(6.4*s,4.09,9.16,.75,8.16,.87,cream);
  k.box(6.4*s,1.13,9.16,.98,2.26,1,bronze);
 }
 k.box(0,8.3,8.75,13.71,.69,1.29,cream);
 fascia(k,'OUTLETS',0,11,9.77,3.41,red,lod);
}

function highwayShop(k,lod,v){
 const trim=v?red:teal;
 k.box(0,2.48,0,17.8,4.96,9.2,v?cream:plaster);
 k.box(0,.44,0,17.99,.87,9.34,brick);
 k.box(0,4.9,0,18.45,.86,9.63,trim,lod?0:.16);
 k.box(0,5.36,0,18.29,.2,9.64,cream);
 k.box(0,5.46,0,17.44,.15,8.88,'#796c5c');
 corrosion(k,5.42,5.535,1.33,lod,348);
 k.box(0,4.82,0,18.51,.22,9.71,gold);
 for(const side of pair){
  entry(k,side*4.15,4.73,7.7,lod,trim,side<0);
  k.box(8.59*side,2.14,4.69,.53,4.1,.55,brick);
  streaks(k,side*7.71-.58,4.48,4.69,6,lod,99+side);
  if(lod<2){
   for(const z of [-2,1.2])k.box(8.93*side,2.33,z,.17,1.52,2.04,glass);
   k.box(8.23*side,5.57,0,.28,.23,9.1,iron);
  }
 }
 for(let i=-7;i<=7;i++){
  if(!v&&i===5)continue;
  k.box(i*1.2,3.76,5.29,1.2,.2,1.68,i%2===0?trim:cream,0,!v&&i===6?.7:.31);
  k.box(i*1.2,!v&&i===6?3.11:3.45,!v&&i===6?5.89:6.04,1.19,.25,.13,i%2===0?trim:cream);
 }
 k.box(0,5.87,2.32,4.35,1,1,iron);
 fascia(k,v?'FUEL':'MART',0,6.57,2.72,1.93,trim,lod);
 if(lod<2){
  k.box(-5.74,5.59,-.76,3.83,.2,4.75,iron,0,0,.14);
  k.box(-5.74,5.68,-.79,2.96,.16,4.59,steel,0,0,.22);
  k.box(.11,5.51,-1.48,7.5,.1,.35,brown,0,0,.06);
  for(let i=1;i<=6;i++)k.box(i*1.15,5.59,-.11,.09,.18,8.53,brown);
  scar(k,2.4,4.5,4.63,lod);
 }
}
function fuelRoof(k,lod){
 // The stripped pump canopy still stands on its piers. Its eastern end
 // is missing a deck panel and exposes the load-bearing iron lattice.
 for(const side of pair){
  k.box(5.9*side,.15,0,2.76,.3,7.38,'#ab9e83',lod?0:.125);
  for(const z of [-2.63,2.63]){
   k.cyl(5.9*side,2.54,z,.37,5.08,cream,8);
   k.cyl(5.9*side,1,z,.42,1.94,red,8);
   k.cyl(5.9*side,2,z,.43,.24,gold,8);
   k.box(5.9*side,4.69,z,1.56,.56,1.03,iron);
  }
  k.box(0,5,2.63*side,20.5,.27,.31,iron);
  for(const [x,w] of (side>0?[[-2.08,16.49],[9.49,1.59]]:[[0,20.65]])){
   k.box(x,5.4,5.22*side,w,1.18,.28,red,lod?0:.12);
   k.box(x,5.45,5.22*side,w,.38,.34,gold);
   k.box(x,5.76,5.22*side,w,.16,.34,cream);
  }
  k.box(side*10.23,5.4,0,.36,1.18,10.59,red);
  k.box(side*10.23,5.45,0,.38,.38,10.61,gold);
 }
 for(let i=-3;i<=3;i++){
  const x=i*2.88;
  k.box(x-1.41,5.25,0,.17,.29,10.49,iron);
  if(i===2||i===3){
   k.beam([x-1.41,5.31,-4.97],[x+1.41,5.31,4.97],.15,.16,steel);
   if(i===3)k.box(x,5.46,-3.69,2.8,.21,2.79,brown,0,.24);
  }else{
   k.box(x,5.37,0,2.83,.43,10.31,i===-3?'#c4b29a':'#d4c6a9');
   if(lod<2)k.box(x-1.37,5.59,0,.1,.125,10.23,steel);
  }
 }
 k.box(7.33,5.05,5.23,2.32,.78,.3,brick,0,0,0,-.34);
 corrosion(k,3,5.585,2,lod,869);
 corrosion(k,-7.25,5.585,-2.77,lod,88);
}
function restHall(k,lod){
 k.box(0,1.92,0,19,3.84,8,brick);
 for(const s of pair){
  k.box(s*5,1.67,4.04,6.88,3.29,.2,plaster);
  k.box(s*4,1.44,4.17,2.35,2.88,.18,dark);
  k.group(s*5.14,1.43,4.3,0,s*1.67,0,()=>k.box(-s*.65,0,0,1.3,2.82,.12,teal));
  k.box(s*7,2.54,4.21,2.08,.62,.21,glass);
  for(const x of [1.5,8.69]){
   k.box(s*x,1.98,5.38,.54,3.96,.54,brown);
   k.box(s*x,.6,5.38,.84,1.2,.84,brick);
  }
  streaks(k,s*6.7,2.22,4.154,5,lod,88+s);
  k.box(0,5.1,s*2.96,20.4,.54,6.64,teal,0,s*.37);
  k.box(0,3.94,s*5.99,20.51,.32,.44,cream);
  if(lod<2)for(let i=-6;i<=6;i++)
   k.box(i*1.55,5.37,s*2.96,.13,.14,6.5,i>3?brown:mint,0,s*.37);
 }
 k.box(0,4.71,0,18.9,2.11,3.51,brown);
 k.group(6.94,5.38,2.96,.37,0,0,()=>corrosion(k,0,0,0,lod,919));
 k.box(0,6.29,0,20.6,.45,.52,cream);
 fascia(k,'REST',0,5.55,5.47,1.69,teal,lod);
}
function restPorch(k,lod){
 for(const s of pair){
  for(const x of [-4.28,0,4.28]){
   k.box(x,1.69,s*2.79,.35,3.38,.38,brown);
   k.box(x,.54,s*2.79,.66,1.08,.68,brick);
   k.beam([x,3.12,s*3.62],[x,4.66,0],.24,.27,bronze);
  }
  k.box(0,3.22,s*2.79,9.76,.31,.46,brick);
  for(let i=-2;i<=2;i++)if(!(s>0&&i>=1))
   k.box(i*2,4.11,s*1.93,1.97,.27,4.33,teal,0,s*.4);
 }
 k.box(0,4.95,0,10.2,.38,.51,cream);
}
// Broken panes in the ribbed conservatory roof expose the old food court.
function outletDome(k,lod){
 const sides=16,slice=Math.PI*2/sides;
 k.cyl(0,.31,0,12,.62,brick,sides);
 k.cyl(0,.69,0,11,.2,cream,sides);
 k.cyl(0,7.25,0,11.52,.72,teal,sides);
 k.cyl(0,7.76,0,11.68,.34,gold,sides);
 k.cyl(0,7.97,0,11.17,.15,iron,sides);
 const point=(a,i)=>[Math.sin(a)*[11.4,9.65,6.2,2.5][i],[7.8,11,13.9,15.4][i],Math.cos(a)*[11.4,9.65,6.2,2.5][i]];
 for(let j=0;j<sides;j++){
  const a=j*slice;
  k.group(0,0,0,0,a,0,()=>{
   k.box(0,3.92,10.72,.64,7.12,.69,cream);
   k.box(0,1.47,10.72,.91,1.62,1,brick);
   k.box(0,6.64,10.72,.98,.61,.84,gold);
  });
  k.group(0,0,0,0,a+slice/2,0,()=>{
   if(j%4!==0){
    k.box(0,3.9,10,4.08,6.38,.27,j===2?iron:glass);
    k.box(0,5.32,10.18,4.1,.18,.3,mint);
    if(lod!==2){
     k.box(0,5.98,10.15,3.92,1.03,.14,teal);
     k.box(0,4,10.31,.12,6.22,.26,cream);
    }
   }
  });
  for(let i=0;i<3;i++){
   k.beam(point(a,i),point(a,i+1),.27,.33,cream);
   if(j===2||j===3&&i>0||j===10&&i===0)continue;
   k.quad(point(a,i),point(a+slice,i),point(a+slice,i+1),point(a,i+1),[teal,'#4b928c',mint][(j+i)%3]);
   if(lod!==2)k.beam(point(a,i),point(a+slice,i),.14,.15,steel);
  }
 }
 k.cyl(0,15.44,0,3,.65,brick,12);
 k.cyl(0,16.65,0,2.21,2.1,glass,12);
 k.cyl(0,18.61,0,3,2.26,teal,12,0,0,0,.44);
 k.ball(0,20,0,.57,.66,.57,gold,7);
}
function outletAnchor(k,lod,v){
 // Two-storey department stores with stepped clock gables and roof lanterns.
 const accent=v?red:teal;
 k.box(0,5.5,0,33,11,22,v?plaster:brick);
 k.box(0,10.93,0,33.8,.77,22.69,cream);
 k.box(0,11.43,0,32.85,.41,21.96,'#695647');
 for(const s of pair){
  for(const i of [1,2]){
   const x=s*(i*6.3+1.36);
   entry(k,x,11.06,5.81,lod,accent,v?i===1:s>0);
   k.box(x,7.8,11.05,5.59,4.07,.17,glass);
   k.box(x,5.7,11.25,5.95,.4,.49,cream);
   k.box(x,3.94,12.24,6.36,.32,2.9,accent,0,.34);
   if(lod<2){
    for(const dx of [-1,1])k.box(x+dx,7.8,11.2,.18,4.09,.19,cream);
    streaks(k,x-2,10.6,11.18,4,lod,i*117+v);
   }
  }
  k.box(s*9.8,12.02,-.2,8.91,.77,14.32,iron);
  for(let i=-1;i<=1;i++){
   const a=i*.43;
   k.box(s*9.8+3.08*i,12.68-.68*i*i,-.2,3.46,.28,14.53,i===s&&v?iron:mint,0,0,0,-a);
  }
  if(lod<2)for(let i=-3;i<=3;i++)k.box(s*9.8,12.87,2.1*i-.2,3.55,.12,.19,steel);
 }
 k.box(0,7.47,9,9,14.94,7,v?brick:plaster);
 entry(k,0,12.56,7.74,lod,teal,true);
 k.box(0,4.04,13.43,9.76,.45,2.85,cream);
 k.box(0,13.85,9,9.4,.62,7.42,cream);
 k.box(0,7.7,12.56,6.1,5.8,.41,accent);
 if(v){
  for(let i=-2;i<=2;i++){
   k.box(i*1.62,12.72,12.27,1.15,10.12-Math.abs(i)*1.91,1.41,i%2?cream:plaster);
   k.box(i*1.62,13.17,12.99,.25,7.4-Math.abs(i)*1.45,.18,red);
  }
  fascia(k,'LOFT',0,8.6,13.55,3.64,teal,lod);
 }else{
  k.cyl(0,8,12.84,2.57,.4,gold,16,half);
  k.cyl(0,8,13.06,2.28,.14,cream,16,half);
  k.beam([0,8,13.21],[1.35,9.26,13.21],.27,.19,iron);
  k.beam([0,8,13.21],[-1.33,7.8,13.21],.31,.19,iron);
  k.cyl(0,16.26,9,6.88,3.37,accent,4,0,Math.PI/4,0,1.74);
  k.cyl(0,18.18,9,1.89,.46,gold,8);
 }
 corrosion(k,-3,11.65,0,lod,6728);
}
function outletTree(k,lod,v){
 const tones=[['#788034','#a5ac4d'],['#927134','#bc9942'],['#4d723d','#789d4c']][v];
 k.cyl(0,1.6,0,.27,3.2,brown,6);
 k.ball(0,3.7,0,2.1,2.2,2,tones[0],7);
 k.ball(-.44,4.53,.07,1.77,1.77,1.82,tones[1],7);
}
export const retailModels={outletDome,outletAnchor,outletTree,outlet,outletGate,outletWing,highwayShop,fuelRoof,restHall,restPorch};

export function paintRetail(g,kind){
 if(kind==='mall')return paintMall(g);
 const [w,d]=sizes[kind],rand=rng(w*d);
 const ppm=Math.hypot(g.getTransform().a,g.getTransform().c);
 const stone='#c9b68f',curb='#dbccac',tar='#73716b',grass='#879145',stripe='#dacda3bb';
 function slab(x,z,w,d,c,r=0){
  g.fillStyle=c;
  if(r){
   g.beginPath();g.roundRect(x-w/2,z-d/2,w,d,r);g.fill();
  }else g.fillRect(x-w/2,z-d/2,w,d);
 }
 function disc(x,z,r,c){
  g.fillStyle=c;g.beginPath();g.arc(x,z,r,0,Math.PI*2);g.fill();
 }
 function median(x,z,w,d){
  slab(x,z,w,d,curb,1.6);slab(x,z,w-.46,d-.46,grass,1.4);
  const grow=rng(Math.round(123*x+41*z));
  for(let i=0;i<Math.round(w*d/3);i++){
   const a=x+(grow()-.5)*(w-1.54),b=z+(grow()-.5)*(d-1.54);
   disc(a,b,.15+grow()*.55,i%3?'#b4bd5759':'#424c3580');
  }
 }
 function bays(x,z,n){
  for(let i=0;i<=n;i++)slab(x+(i-n/2)*2.84,z,.14,5.25,stripe);
  slab(x,z-2.61,2.84*n,.15,stripe);
 }
 function crossing(x,z){
  for(let i=-3;i<=3;i++)slab(x,z+i*1.23,4.52,.66,stripe);
 }
 g.save();
 slab(0,0,w,d,'#a29a6d',6);
 slab(0,0,w-1.5,d-1.5,curb,5);
 slab(0,0,w-2,d-2,tar,5);
 for(const side of pair){
  const x=w*.334*side;
  slab(x,d/2,7.8,9,curb,.65);
  slab(x,d/2,7.25,9,tar);
  slab(x,d/2,.18,7,'#e9b456');
 }
 const fuel=kind==='fuel',rest=kind==='rest';
 slab(0,rest?-10:fuel?-12:-7,rest?46:23,rest?14:13,stone,1.8);
 if(fuel){
  for(const s of pair){
   bays(16.9*s,-11,3);
   slab(5.9*s,4,3,9,'#534d46',1.36);
   slab(5.9*s,4,2.9,8.2,'#ad9a7c',1.32);
  }
 }else if(rest){
  for(const s of pair){
   bays(13.8*s,2,7);
   median(3.18*s,2,2.75,6.3);
  }
  crossing(0,2);
 }else bays(0,3.5,5);
 median(0,d/2-2,w*.36,2.46);
 // Cracks, faded patches, and moss follow the same seed at every detail level.
 g.lineCap='round';g.lineJoin='round';
 for(let i=0;i<20;i++){
  let x=(rand()-.5)*(w-10),z=(rand()-.5)*(d-10);
  const green=i%4===0;
  g.beginPath();g.moveTo(x,z);
  for(let j=0;j<5;j++){
   x+=rand()*3-1.45;z+=rand()*2-.75;g.lineTo(x,z);
  }
  g.strokeStyle=green?'#63623591':'#35363295';g.lineWidth=green?.39:.13;g.stroke();
  if(green){
   g.lineWidth=.106;g.strokeStyle='#9ba035bf';g.stroke();
   disc(x,z,.37,'#858637a6');
  }
  disc(x,z,.2+rand()**2*2.12,i%2?'#40362719':'#ddc49426');
 }
 for(const side of pair){
  for(let i=0;i<w*.73;i++){
   const x=(rand()-.5)*(w-14),z=side*(d/2-.78+rand()*1.22);
   if(side>0&&Math.abs(Math.abs(x)-w*.334)<4.5)continue;
   disc(x,z,.08+rand()*.78,i%3?'#7f853f9c':'#52514073');
  }
 }
 if(ppm>1.6)for(let i=0;i<340;i++){
  const x=(rand()-.5)*(w-6),z=(rand()-.5)*(d-6);
  slab(x,z,.09+rand()*.54,.08+rand()*.14,i%3?'#322e2c2b':'#d1cfb138');
 }
 g.restore();
}
