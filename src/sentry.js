const stone='#e7c99b',cream='#fff1c4',sand='#bf9371',roof='#428986',petrol='#23565e';
const iron='#293946',steel='#637a82',black='#14202d',brass='#eaa136',gold='#ffda77';
const sides=[-1,1],{PI,cos,sin}=Math;

// Static scenery. The six dark mouths and the raised optic read separately
// from the camera above, even when the whole tower is only a few pixels wide.
function battery(k,lod){
 const n=lod===2?8:14;
 k.cyl(0,9.96,0,2.69,.96,iron,n);
 k.cyl(0,10.39,0,2.79,.32,brass,n);
 k.box(0,11.32,-.53,4.85,1.65,3.78,petrol,lod===2?0:.59);
 for(const s of sides){
  k.box(2.34*s,12.22,-.21,1.19,3.29,3.75,roof,lod===2?0:.58);
  k.cyl(2.92*s,12.53,-.03,1.19,.27,iron,n,0,0,PI/2);
  k.cyl(3.12*s,12.53,-.03,.82,.29,brass,n,0,0,PI/2);
  if(lod<2){
   k.cyl(3.31*s,12.53,-.03,.46,.18,steel,6,0,0,PI/2);
   k.box(s*2.33,12.3,1.67,.67,.65,.14,iron);
   k.box(s*2.33,12.3,1.75,.44,.26,.12,gold);
   for(const z of [-1.23,-.86,-.49])k.box(s*2.34,13.87,z,.49,.05,.18,petrol);
  }
 }
 k.group(0,12.55,0,.085,0,0,()=>{
  const sleeve=(z,r,length,c)=>k.cyl(0,0,z,r,length,c,n,PI/2);
  sleeve(-.49,1.94,4.28,petrol);
  sleeve(-2.26,2.01,.4,brass);
  sleeve(1.53,1.87,.53,brass);
  sleeve(1.83,1.6,.43,iron);
  for(let i=0;i<6;i++){
   const a=i*PI/3,x=.93*cos(a),y=.93*sin(a);
   k.cyl(x,y,4.39,.38,5,steel,lod===2?5:9,PI/2);
   if(lod<2)k.cyl(x,y,6.92,.43,.39,iron,9,PI/2);
   k.cyl(x,y,lod===2?6.91:7.13,.29,.07,black,lod===2?5:9,PI/2);
   if(!lod)k.cyl(1.68*cos(a),1.68*sin(a),1.84,.11,.13,gold,6,PI/2);
  }
  sleeve(3,1.44,.62,iron);
  sleeve(6.11,1.5,.73,iron);
  sleeve(6.19,1.53,.28,brass);
  if(!lod)sleeve(3.14,1.48,.12,brass);
 });
 k.box(0,14.64,-.71,2.91,1.74,2.25,roof,lod===2?0:.55);
 k.box(0,14.71,.39,2.47,1.1,.36,iron,lod===2?0:.17);
 k.cyl(-.56,14.72,.62,.5,.29,brass,n,PI/2);
 k.cyl(-.56,14.72,.8,.36,.15,'#f15337',n,PI/2);
 if(lod<2){
  k.ball(-.65,14.84,.9,.135,.135,.076,cream);
  k.cyl(.63,14.72,.6,.3,.11,'#76d3ce',8,PI/2);
  k.box(0,15.45,-.61,1.73,.18,1.88,petrol);
 }
}

function sentry(k,lod){
 const n=lod===2?8:16;
 k.cyl(0,.57,0,4,1.14,sand,n);
 k.cyl(0,4.62,0,3.61,7.74,stone,n,0,0,0,2.81);
 k.cyl(0,7.45,0,3.43,.85,petrol,n);
 k.cyl(0,8.27,0,3.16,1.03,iron,n);
 k.cyl(0,9.13,0,3.93,.94,roof,n,0,0,0,3.6);
 k.cyl(0,8.75,0,3.99,.28,brass,n);
 if(lod<2){
  k.cyl(0,1.18,0,3.78,.3,cream,n);
  k.cyl(0,6.9,0,3.3,.32,cream,n);
  for(let i=0;i<8;i++)k.group(0,0,0,0,i*PI/4,0,()=>{
   k.box(0,4,3.26,.71,5.58,.33,cream,0,-.105);
   k.box(0,8.19,3.15,.28,.98,.28,steel);
   if(!lod){
    k.box(0,4,3.46,.36,4.7,.11,sand,0,-.105);
    k.cyl(0,9.62,3.19,.16,.16,gold,6);
   }
  });
 }
 battery(k,lod);
}

// Continuous eight metre runs with a pilaster midway between joints.
function rampart(k,lod){
 k.box(0,1.79,0,8,3.58,.96,stone);
 k.box(0,.41,0,8,.82,1.24,sand);
 k.box(0,3.72,0,8,.38,1.24,petrol);
 k.box(0,2.04,0,1.06,4.08,1.53,cream);
 k.box(0,4.13,0,1.31,.33,1.71,roof);
 if(lod===2)return;
 k.box(0,3.42,0,8,.17,1.08,cream);
 k.box(0,.58,0,1.29,1.16,1.62,sand);
 k.box(0,3.89,0,1.17,.17,1.61,brass);
 if(!lod){
  for(const s of sides){
   k.box(0,2.64,s*.78,.64,.64,.09,petrol,0,0,0,PI/4);
   k.cyl(0,2.64,s*.86,.2,.13,brass,8,PI/2);
  }
  for(const y of [1.25,1.96,2.67])k.box(0,y,0,8,.039,.98,sand);
 }
}

function estateFence(k,lod){
 k.box(0,.16,0,8,.32,.44,sand);
 for(const y of [.53,1.93])k.box(0,y,0,8,.15,.19,iron);
 k.box(0,1.2,0,.32,2.4,.36,petrol);
 k.box(0,2.39,0,.41,.23,.43,brass);
 const count=lod===2?4:8;
 for(const s of sides)for(let i=1;i<=count;i++){
  const x=s*(i-.32)*4/count;
  k.box(x,1.22,0,lod===2?.17:.1,1.97,.11,iron);
  if(!lod)k.cyl(x,2.26,0,.106,.24,brass,4,0,0,0,0);
 }
}

function estateGate(k,lod){
 // The two gatehouses leave an eight metre opening under the brass arch.
 for(const s of sides)k.group(s*6,0,0,0,0,0,()=>{
  k.box(0,3,0,3.53,6,3.91,stone,lod===2?0:.23);
  k.box(0,.62,0,3.97,1.24,4.4,sand);
  k.box(0,4.75,0,3.66,1.57,4.1,petrol);
  k.box(0,5.86,0,3.94,.49,4.38,cream);
  k.box(0,6.2,0,4,.28,4.5,brass);
  k.cyl(0,7.35,0,2.69,2.08,roof,4,0,PI/4,0,1.12);
  k.cyl(0,8.46,0,1.24,.26,petrol,4,0,PI/4);
  k.cyl(0,8.92,0,.4,.75,brass,8);
  k.ball(0,9.42,0,.5,.54,.5,gold,8);
  if(lod<2){
   for(const a of sides){
    k.box(a*1.53,3.43,0,.34,4.96,4.24,cream);
    k.box(0,4.79,a*2.07,2.37,1.12,.12,iron);
    for(const dx of [-.78,0,.78])k.box(dx,4.81,a*2.14,.63,.84,.09,'#5a9598');
   }
   k.box(0,2.61,2.01,1.57,1.58,.16,cream);
   k.box(0,2.61,2.14,.99,.99,.22,petrol,0,0,0,PI/4);
   k.cyl(0,2.61,2.22,.37,.13,gold,8,PI/2);
   if(!lod)for(const x of sides)for(const y of sides)
    k.cyl(.61*x,2.61+.61*y,2.11,.087,.08,brass,6,PI/2);
  }
 });
 for(const s of sides){
  k.beam([0,7.83,0],[s*4.68,6.67,0],.72,1.07,petrol);
  k.beam([0,8.2,0],[s*4.68,7.04,0],.16,1.26,brass);
 }
 k.cyl(0,7.83,0,1.16,1.28,iron,12,PI/2);
 k.cyl(0,7.83,0,.92,1.39,brass,12,PI/2);
 k.box(0,7.83,0,.86,.86,1.56,petrol,0,0,0,PI/4);
}

export const sentryModels={sentry,rampart,estateFence,estateGate};
export const sentryShadows={sentry:[4.7,4.7],rampart:[4.7,1.22],estateFence:[4.23,.49],estateGate:[8.6,2.6]};
