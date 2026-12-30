import {rng,TAU} from './valley.js';

const oak='#835332', bark='#623e2a', timber='#b97840', light='#dba367', dark='#5b3b2b';
const foliage=[
 ['#759c34','#99bb3e','#aec949','#b5ce4c','#97ba45'],
 ['#538445','#6ea347','#83ae43','#9abc47','#78aa4b'],
 ['#799736','#b6bd35','#d0cc4c','#e6d456','#b5c542']
];
export function tree(k,l,v=0){
 const c=foliage[v], r=rng(53+v);
 if(l===2){
   k.cyl(0,1,0,.33,2,bark,4,0,0,0,.2);
   k.ball(0,3.42,0,2,2,2,c[2],6);return;
 }
 k.cyl(0,1.24,0,.38,2.52,bark,8,0,0,0,.23);
 for(let i=0;i<5;i++) {
  const a=i*TAU/5,x=Math.cos(a),z=Math.sin(a);
  k.rod([0,.71,0],[x*.73,.02,z*.73],.15,oak,5);
  k.rod([0,1.23,0],[x*1.13,2.91,z*1.13],.14,oak,6);
  let e=i%2*.48;
  k.ball(x*1.09,2.97+e,z*1.09,1.14,1.09+e*.26,1.17,c[i%3],l?6:10);
 }
 for(let i=0;i<4;i++){
  let a=i*1.57+v;
  k.ball(Math.cos(a)*.72,4.05+r()*.37,Math.sin(a)*.72,1.18,1.14,1.19,c[1+i%4],l?6:10);
 }
 k.ball(.16,4.82,-.1,1,1.01,1,c[3],l?6:10);
 if(!l)for(let i=0;i<24;i++){
   const a=r()*TAU,b=.28+r()*1.1,s=.09+r()*.13,d=2.15*Math.cos(b);
   k.ball(Math.sin(a)*d,3.35+2.29*Math.sin(b),Math.cos(a)*d,s,s*.86,s,c[2+(i&1)],5);
 }
}
function spruce(k,l,v){
 const p=v?['#265848','#316b50','#4b8358','#72a25d']:['#255552','#326958','#417e5b','#75a266'];
 k.cyl(0,.67,0,.29,1.34,oak,5);
 if(l===2){k.cyl(0,3.34,0,1.72,5.65,p[2],6,0,0,0,.04);return}
 for(let i=0;i<4;i++){
   const y=1.68+i*1.25,w=1.75-i*.28,h=i===3?2.48:2.7;
   k.cyl(0,y+.53,0,w,h,p[i],9,0,i,0,.09);
   k.ball(0,y+.53-h/2+.05,0,w,.37,w,p[i],8);
   if(!l)for(let j=0;j<8;j++){
    let a=j*.785+i;
    k.ball(Math.sin(a)*w*.83,y+.68-h/2,Math.cos(a)*w*.83,w*.26,.32,w*.26,p[i],7);
   }
 }
}
export const pine=(k,l)=>spruce(k,l,0);
export const fir=(k,l)=>spruce(k,l,1);
export function rock(k,l,v=0){
 const palette=v?['#aaa08b','#978a76','#c4b699']:['#a59682','#938477','#c0b59f'];
 k.ball(0,.11,0,.84,.64,.72,palette[0],l?6:8);
 if(l!==2){
   k.ball(-.51,.09,.29,.51,.39,.51,palette[1],6);
   k.ball(.47,.06,.38,.36,.3,.39,palette[2],6);
 }
}
export function pebble(k,l){rock(k,l,1)}
export function bush(k,l,v=0){
 for(let i=0;i<(l===2?1:5);i++){
   let a=i*TAU/5;
   k.ball(Math.cos(a)*.52,.43+(i%2)*.12,Math.sin(a)*.52,.62,.6,.62,foliage[v][i%4],l?5:8);
 }
 k.ball(0,.8,0,.67,.61,.67,foliage[v][3],l?6:8);
}
export function grass(k,l){
 for(let i=0;i<8;i++){
  const x=Math.cos(i*2.4),z=Math.sin(i*2.4),d=.13+i*.05;
  k.tri([x*.09-z*.1,0,z*.09+x*.1],[x*d,.52-i*.035,z*d],[x*.09+z*.1,0,z*.09-x*.1],i%2?'#91b634':'#62943a');
 }
}
export function flowers(k,l,v){
 grass(k,l);
 for(let j=0;j<(l?3:6);j++){
  let x=.45*Math.sin(4*j),z=.34*Math.cos(4*j),h=.32+.16*(j%3);
  if(!l)k.cyl(x,h*.5,z,.021,h,'#557527',4);
  k.ball(x,h,z,.134,.103,.134,v?'#ffcb27':'#fff7d5',5);
  if(!l)k.ball(x,h+.083,z,.06,.04,.06,'#ffab0d',5);
 }
}
export function reed(k,l){
 for(let j=0;j<7;j++){
  let x=Math.sin(j*5)*.4,z=Math.cos(j*5)*.32,h=.66+.24*(j%4);
  k.rod([x*.6,-.42,z*.6],[x,h,z],.044,j%2?'#738734':'#a7b347',4);
  if(j%2)k.cyl(x,h,z,.071,.31,'#8f4826',6);
 }
}
export function fence(k,l,count=3){
 const length=count*1.6;
 for(let i=0;i<=count;i++){
  const x=i*1.6-length/2;
  k.box(x,.56,0,.21,1.14,.24,timber,l?0:.024);
  if(!l)k.box(x,1.1,0,.235,.1,.26,light,.022);
  if(i<count)for(let h of [.39,.86]){
   k.box(x+.8,h,.12,1.59,.21,.13,h===.39?oak:timber);
   if(!l)k.cyl(x,h,.2,.038,.03,dark,6,1.57);
  }
 }
}
export function bridge(k,l){
 const n=24;
 for(let i=0;i<n;i++){
   const x=(i-11.5)*.59, y=.51-.009*x*x;
   k.box(x,y-.125,0,.58,.24,3.56,[light,timber,'#cc9056','#bd824e'][i%4],l?0:.036,0,0,-x*.018);
   if(l!==2)for(let j of [-1,1])k.cyl(x,y,j*1.34,.053,.042,'#533827',6);
 }
 for(const s of [-1,1]){
  for(let i=-3;i<=3;i++){
   const x=2.24*i,y=.51-.009*x*x;
   k.box(x,y-.25,1.58*s,.28,2.78,.32,bark);
   k.box(x,y+1.1,1.58*s,.36,.18,.38,'#f0ad3e',.038);
   if(i!==3){
    k.beam([x,y+.84,1.58*s],[x+2.24,1.35-.009*(x+2.24)**2,1.58*s],.15,.16,timber);
    k.beam([x,y-.29,1.58*s],[x+2.24,.22-.009*(x+2.24)**2,1.58*s],.26,.24,oak);
   }
  }
 }
}
export function tower(k,l){
 for(let i of [-1,1])for(let j of [-1,1]){
  k.beam([i*1.3,0,j*1.3],[i*.96,5.6,j*.96],.26,.26,oak);
  k.beam([i*1.23,.72,j*1.23],[-i,4,j],.16,.16,timber);
 }
 k.box(0,4.3,0,3.1,.4,3.1,timber,.1);
 k.cyl(0,6.37,0,2.38,1.17,'#c24932',4,0,.785,0,.51);
 for(let i=0;i<4;i++)k.group(0,4.7,0,0,i*1.57,0,()=>{
   k.box(0,.17,1.38,2.92,.62,.13,oak);
   k.box(0,.53,1.38,3,.12,.19,light);
 });
 k.cyl(0,7.05,0,.058,1.65,dark,6);
 k.box(.53,7.66,0,1.03,.54,.08,'#ffc230');
}
export function pipe(k,l){
 const p=[[ -.54,1,-.22],[.31,1,-.38],[1.68,.63,-.15],[2.11,.63,.22],[2.11,.94,.401]];
 for(let i=1;i<p.length;i++){
  k.rod(p[i-1],p[i],.24,'#3889ae',l?8:16);
  k.ball(...p[i],.288,.29,.288,'#edac38',l?6:10);
 }
 k.box(1.2,.2,-.22,.32,.46,.6,oak);
}
