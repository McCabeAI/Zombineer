// Local north is -Z. The river flows toward the viewer through the two runners.
const {PI,sin,cos}=Math;
const enamel='#f6e6be',white='#fff8df',teal='#137679',shade='#194455',
 dark='#293849',gold='#f6b337',orange='#ed6026',stone='#b4a587';

function footing(k,l){
 k.cyl(0,.32,0,2.4,.64,stone,10,0,0,0,2.17);
 k.cyl(0,.83,0,1.93,.42,shade,10);
 k.cyl(0,1.66,0,1.54,1.34,teal,10,0,0,0,1.37);
 k.cyl(0,2.28,0,1.45,.24,gold,10);
 if(l<2){
  for(let i=0;i<8;i++)k.cyl(1.69*cos(i*PI/4),1.11,1.69*sin(i*PI/4),.11,.18,gold,6);
  k.box(0,1.6,1.48,.88,1.28,.16,dark);
  k.box(0,1.56,1.58,.73,1.12,.1,enamel);
 }
}

function solarMast(k,l){
 footing(k,l);
 k.cyl(0,7.18,0,1.09,10,white,10,0,0,0,.75);
 k.cyl(0,6.55,0,1.22,.63,teal,10);
 k.cyl(0,6.88,0,1.14,.22,gold,10);
 k.cyl(0,10.94,0,1.05,.58,teal,10);
 k.cyl(0,11.37,0,1.18,.27,gold,10);
 k.cyl(0,12.04,0,1.37,1.11,shade,10);
 k.rod([-4.74,12.55,0],[4.74,12.55,0],.57,teal);
 for(const s of [-1,1]){
  k.beam([s*.74,6.63,0],[s*4.42,12.52,0],.51,.51,gold);
  k.beam([s*.87,6.7,0],[s*2.76,9.71,0],.67,.67,teal);
  k.cyl(s*4.74,12.55,0,.7,.32,gold,8,0,0,PI/2);
 }
 // A stepped crown of ten silver-edged collectors on a common tilting frame.
 k.group(0,13.42,0,.55,0,0,()=>{
  for(const s of [-1,1]){
   k.box(s*2.51,-.44,0,.37,.55,9,shade);
   k.box(0,-.35,s*1.7,12.8,.39,.34,shade);
  }
  for(let row=-1;row<=1;row++)for(let col=-1.5;col<=1.5;col++){
   if(Math.abs(col)>1&&row===1)continue;
   const x=3.39*col,z=3.25*row;
   k.box(x,0,z,3.32,.36,3.2,'#b5cfda');
   k.box(x,.205,z,3.1,.08,2.97,col*row>0?'#204686':'#27569d');
   k.box(x,.252,z,.069,.022,2.99,'#8ab9d7');
   k.box(x,.253,z,3.12,.025,.066,'#8ab9d7');
   if(l<2)for(const s of [-1,1]){
    k.box(x+s*.78,.25,z,.032,.02,2.98,'#729fd0');
    k.box(x,.25,z+s*.75,3.12,.02,.034,'#729fd0');
   }
  }
  for(const s of [-1,1])k.box(s*1.7,0,4.91,1.1,.39,.24,gold);
 });
}

// Each cross-section sweeps back and narrows towards the painted tip.
function blade(k){
 const profile=[[.82,.35,0],[2.63,.75,-.14],[7.38,.46,.28],[8.04,.43,.36],[8.74,.39,.45],[10,.18,.66]];
 const ring=([y,r,x])=>[[x-r,y,.29*r],[x+r,y,.12*r],[x+r,y,-.27*r],[x-r,y,-.32*r]];
 let a=ring(profile[0]);
 for(let j=1;j<profile.length;j++){
  const b=ring(profile[j]),paint=j===3||j===5?orange:white;
  for(let i=0;i<4;i++){
   const n=(i+1)%4;
   k.quad(a[i],a[n],b[n],b[i],paint);
  }
  a=b;
 }
 k.quad(...a,orange);
}
function windFrame(k,l){
 footing(k,l);
 k.cyl(0,11.48,0,1.22,18.33,white,12,0,0,0,.63);
 for(const h of [4.4,18.9])k.cyl(0,h,0,h<5?1.21:.76,.3,teal,12);
 k.cyl(0,20.41,0,1.06,.92,shade,10);
 k.box(0,22,-.34,2.63,2.65,5.16,teal,l<2?.91:0);
 k.box(0,22.66,-.61,2.72,1.51,4.5,enamel,l<2?.69:0);
 k.cyl(0,23.55,-1.76,.25,.4,orange,7);
 if(l<2)for(let x=-.85;x<1;x+=.42)k.box(x,23.42,-.4,.17,.08,1.1,shade);
 k.cyl(0,22,2.21,.86,1.14,shade,10,PI/2);
}
function windRotor(k,l,v=0){
 for(let i=0;i<3;i++)k.group(0,0,0,0,0,.38+v*.71+i*2*PI/3,()=>{
  blade(k);
  k.cyl(0,1.26,0,.52,.37,gold,8);
 });
 k.cyl(0,0,.03,1.28,.87,orange,12,PI/2);
 k.ball(0,0,.38,1.14,1.14,1.12,white,10);
 k.cyl(0,0,1.43,.39,.21,gold,8,PI/2);
}

function runner(k,l){
 k.cyl(0,0,0,1.46,8.66,shade,12,0,0,PI/2);
 for(let i=0;i<12;i++)k.group(0,0,0,PI*i/6,0,0,()=>{
  for(const s of [-1,1]){
   k.box(s*4.17,3.38,0,.46,.4,1.91,gold);
   if(i%2===0)k.box(s*4.17,2.09,0,.36,2.61,.35,orange);
  }
  k.box(0,3.57,0,.41,.29,1.99,shade);
  k.box(0,2.65,.02,8.18,1.58,.3,teal,0,.27);
  k.box(0,3.38,.21,8.34,.22,.48,i%3?enamel:orange);
  if(l<2)for(const s of [-1,1])k.box(s*3.71,3.38,.48,.24,.19,.13,shade);
 });
}
function generator(k,l){
 k.box(22,-.38,0,18,2.24,18,stone);
 k.box(22,.83,0,17.8,.23,17.8,enamel);
 k.box(23,4.21,-.44,14,6.64,13.8,enamel,l<2?.51:0);
 k.box(23,1.67,-.44,14.22,1.54,14,shade);
 k.box(23,7.32,-.44,15,.66,14.69,gold);
 // Rolled metal roof with raised seams and a central skylight.
 k.box(23,8.17,-.44,15.31,1.68,14.95,teal,l<2?.81:0);
 for(let i=-2;i<=2;i++)k.box(23+i*3,8.83,-.44,.19,.47,14.44,shade);
 k.box(23,9.43,-.44,11.61,1.35,4.11,shade);
 k.box(23,10.23,-.44,12.13,.46,4.59,teal,l<2?.2:0);
 for(let i=-2;i<=2;i++)k.box(23+2.16*i,9.55,1.65,1.9,.77,.12,'#8cd6da');
 k.box(24,2.86,6.57,3.63,4.15,.42,dark);
 k.box(24,2.78,6.88,3.15,3.78,.34,teal);
 k.box(24,2.78,7.08,.14,3.77,.1,shade);
 k.box(24,5.07,7.26,4.45,.46,2.42,orange);
 for(let i=0;i<3;i++)k.box(24,.19+.15*i,9.46-.46*i,4,.35+.3*i,1.04,stone);
 for(const x of [18,20.36,27.91]){
  k.box(x,4.48,6.51,2.14,3.45,.3,shade);
  k.box(x,4.48,6.68,1.79,3.05,.14,'#629fae');
  k.box(x,4.4,6.79,1.86,.16,.14,enamel);
 }
 for(const z of [-4,-2]){
  k.box(30.43,2.35,z,.92,2.95,1.65,teal);
  for(let i=0;i<3;i++)k.cyl(30.45,4+i*.41,z,.34,.27,gold,8);
 }
 k.cyl(14.49,2.96,0,1.78,4.34,teal,12,0,0,PI/2);
 k.cyl(14.93,2.96,0,1.94,.46,gold,12,0,0,PI/2);
 for(const x of [14.11,15.17]){
  k.rod([x,1.12,0],[x,1.12,6],.48,shade);
  k.rod([x,1.12,6],[x,3.52,6],.48,shade);
  k.rod([x,3.52,6],[16.6,3.52,6],.48,shade);
  for(const h of [1.12,3.52])k.ball(x,h,6,.5,.51,.5,shade);
  k.cyl(x,2.35,6,.59,.38,gold,8);
 }
}
function streamFrame(k,l){
 generator(k,l);
 for(const x of [-14.75,-10.5,0,10.5]){
  k.box(x,-.05,0,x<-12?4.5:1.43,3.93,15,stone);
  k.box(x,1.8,0,x<-12?4.8:1.6,.42,15.67,enamel);
  k.box(x,2.69,0,1.58,1.73,3.34,shade);
  k.cyl(x,2.98,0,1.17,1.73,teal,10,0,0,PI/2);
  k.cyl(x,3.97,0,.72,.44,orange,8);
 }
 k.rod([-16.1,2.98,0],[15.4,2.98,0],.68,dark);
 k.box(-.54,2,-6.36,29.5,.47,2.47,shade);
 for(const z of [-7.42,-5.32]){
  k.box(-.54,3.35,z,29.5,.16,.17,gold);
  for(let x=-15;x<=14;x+=2.8)k.box(x,2.78,z,.13,1.19,.13,teal);
 }
 // Small eddies leave the open races downstream.
 for(const s of [-1,1])for(let j=0;j<10;j++){
  const x=s*(1.45+.84*j),z=3.1+sin(j*7.1);
  k.ball(x,-.48,z,.7,.14+.12*cos(j),1.1,'#a4e8d8',6);
  if(l<2)k.ball(x+.13,-.44,z+.56,.49,.24+.14*sin(j),.68,'#e1fff5',6);
  k.box(x,-.46,z+2.36,.24,.048,2.15+sin(j),'#9cebdd',0,0,.06*s);
 }
}
function streamRotor(k,l){
 // Both runners share a shaft. Their lower paddles move downstream.
 for(const s of [-1,1])k.group(s*5.24,0,0,s*.17,0,0,()=>runner(k,l));
}

// WebGL splits the spinning assemblies off. Canvas bakes them at rest.
export const turbineParts={windTurbine:windFrame,streamTurbine:streamFrame,windRotor,streamRotor};
export const turbineAxes={
 windTurbine:{part:'windRotor',pivot:[0,22,2.89],rz:-.43},
 streamTurbine:{part:'streamRotor',pivot:[0,2.98,0],rx:-.34}
};
function assembled(type){
 const {part,pivot}=turbineAxes[type];
 return (k,l,v)=>{
  turbineParts[type](k,l);
  k.group(...pivot,0,0,0,()=>turbineParts[part](k,l,v));
 };
}
export const renewModels={solarMast,windTurbine:assembled('windTurbine'),streamTurbine:assembled('streamTurbine')};
export const renewShadows={solarMast:[2.7,2.7],windTurbine:[2.9,2.9],streamTurbine:[11,3]};
