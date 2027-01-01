// The faceted bays carry the same rhythm through the arches, roof seams
// and gallery columns. Broad golden ribs keep the dome legible at distance.
const {PI,sin,cos}=Math;
const ivory='#fff1ca',stone='#ce976b',sand='#edc892',gold='#ffc452',brass='#bd7525',
 teal='#176278',mint='#37a79d',blue='#23879a',glass='#244558',amber='#ffc371',
 wine='#971e38',red='#dd3644';

function fanlight(k,l,w,h){
 const a=w*.4,y=h-a-.65;
 k.box(0,(y+1)/2,.09,a*2,y-1,.16,glass);
 k.box(0,(y+1.3)/2,.2,a*1.75,y-1.25,.12,amber);
 const n=l===2?5:9;
 const arc=(i,r)=>[r*cos(i*PI/n),y+r*sin(i*PI/n),.26];
 for(let i=0;i<n;i++){
  k.tri([0,y,.26],arc(i,a),arc(i+1,a),i%2?amber:ivory);
  k.quad(arc(i,a),arc(i,a+.19),arc(i+1,a+.19),arc(i+1,a),brass);
 }
 k.box(0,y,.32,a*2,.2,.18,glass);
 k.box(0,y*.5+.5,.34,.18,y-1,.15,glass);
 if(l<2){
  k.box(0,y*.55,.37,a*2,.18,.14,brass);
  k.box(0,1,.25,a*2+.28,.23,.56,ivory);
  for(const s of [-1,1]){
   k.box(s*a*.69,(y+1)/2,.33,.14,y-1,.13,ivory);
   k.box(s*a*.83,y-.67,.36,.55,1.35,.15,wine,0,0,0,-s*.16);
  }
 }
}

function rotunda(k,l,x,z,r,h,n,rise){
 const step=2*PI/n,front=r*cos(step/2),pitch=2*r*sin(step/2);
 const main=x===0;
 k.cyl(x,1+h*.5,z,r,h,sand,n,0,step/2);
 for(const [y,width,d,c] of [[.525,1.05,1.04,stone],[1.1,.27,1.04,ivory],
  [h+.94,.51,1.03,ivory],[h+1.38,.37,1.055,gold],[h+1.73,.42,1.046,teal]])
  k.cyl(x,y,z,r*d,width,c,n,0,step/2);
 for(let i=0;i<n;i++){
  const a=i*step;
  if((main&&Math.abs(sin(a))>.78&&cos(a)>-.22)||
     (!main&&x*sin(a)<-14)||cos(a)<-.77)continue;
  k.group(x+front*sin(a),1,z+front*cos(a),0,a,0,()=>{
   fanlight(k,l,pitch,h);
   const u=pitch/2;
   k.cyl(u,h*.5,.15,.4,h,ivory,l===2?6:10);
   if(l<2)for(const y of [.32,h-.42]){
    k.box(u,y,.16,1.18,.58,1.24,ivory);
    k.cyl(u,y+(y<1?.45:-.45),.15,.53,.26,gold,8);
   }
  });
 }
 const y=h+1.92;
 // A lantern caps the roof where the meridians meet.
 const levels=l===2?4:7;
 function at(i,j){
  const a=step*(i+.5),t=1.4*j/levels,rad=r*1.04*cos(t);
  return [x+sin(a)*rad,y+rise*sin(t),z+cos(a)*rad];
 }
 for(let i=0;i<n;i++){
  for(let j=0;j<levels;j++){
   const a=at(i,j),b=at(i+1,j),c=at(i+1,j+1),d=at(i,j+1);
   k.quad(a,b,c,d,(i%2?blue:mint));
   if(l<2||i%2===0)k.beam(a,d,main?.34:.24,main?.32:.24,gold);
   if(l===0&&(j===2||j===4))k.beam(a,b,.16,.15,teal);
  }
  if(!l)k.ball(...at(i,0),.32,.32,.32,gold);
 }
 const cap=r*.184,top=y+rise;
 k.cyl(x,top,z,cap,.92,gold,n);
 k.cyl(x,top+1.23,z,cap*.8,1.74,glass,n);
 k.cyl(x,top+2.62,z,cap*1.1,1.26,teal,n,0,0,0,cap*.32);
 k.ball(x,top+3.47,z,cap*.4,cap*.5,cap*.4,gold);
 if(l<2)for(let i=0;i<n;i+=2)
  k.cyl(x+cap*.82*sin(i*step),top+1.22,z+cap*.82*cos(i*step),.15,1.85,ivory,6);
}

export function ballroom(k,l=0){
 k.box(0,4.7,-1,54,9.4,16,sand);
 k.box(0,9.56,-1,54,.68,17,teal);
 for(const s of [-1,1]){
  k.group(s*16.7,0,7,0,0,0,()=>fanlight(k,l,4.4,8.6));
  rotunda(k,l,s*26.5,1.5,10.75,8,12,4.95);
 }
 rotunda(k,l,0,-3.2,16.8,12,20,10.6);
 // Twin stairs fan out from the covered carriage entrance.
 k.box(0,.72,14.4,20.4,1.44,6.95,stone);
 k.box(0,1.5,14.4,20.5,.21,7.1,ivory);
 for(let i=0;i<8;i++){
  const h=(8-i)*.19,w=19.9+i*.86,z=17.99+i*.8;
  k.box(0,h/2,z,w,h,.84,ivory);
  k.box(0,h+.055,z,6,.11,.84,i%2?red:wine);
  for(const s of [-1,1]){
   k.box(s*3,h+.08,z,.21,.11,.84,gold);
   k.box(s*w*.5,(h+.82)*.5,z,.88,h+.82,.91,sand);
  }
 }
 for(const s of [-1,1]){
  k.beam([s*9.91,2.51,17.6],[s*13.2,1.04,24],.95,.26,ivory);
  k.ball(13*s,1.62,23.62,.55,.55,.55,gold);
  for(const x of [5.75,8.58]){
   k.cyl(x*s,5.29,16.56,.59,7.32,ivory,10);
   for(const y of [1.93,8.41])k.cyl(x*s,y,16.56,.92,.64,gold,10);
  }
 }
 k.box(0,4.69,13.17,10.4,6.28,.98,glass);
 for(let i=-3;i<=3;i++){
  k.box(i*1.46,4.72,13.73,.16,6.32,.24,gold);
  if(i<3)k.box(i*1.46+.73,6.72,13.73,1.27,1.62,.16,amber);
 }
 k.box(0,8.98,14.32,20.5,.91,7.43,gold,l?0:.42);
 k.box(0,9.57,14.32,20.17,.72,7.12,teal,l?0:.34);
 k.cyl(0,10.17,18.02,2.61,.63,gold,20,PI/2);
 k.cyl(0,10.17,18.38,2.18,.22,wine,20,PI/2);
 // A pair of gilded eighth notes over the portico.
 for(const x of [-.64,.78]){
  k.ball(x-.28,9.49,18.55,.53,.4,.21,gold);
  k.box(x,10.47,18.59,.23,1.94,.2,gold);
 }
 k.box(.07,11.31,18.59,1.67,.4,.22,gold);
}
