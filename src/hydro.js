// The fixed high camera looks downstream across a continuous textured river.
// The crest hides the change of level behind the gates.
import {gravel} from './geology.js';
import {rng} from './valley.js';
const cream='#f2d798',ochre='#e69829',stone='#bbad92',cap='#e5d9b9',concrete='#978d7d',
 teal='#237988',steel='#365365',dark='#263545',rust='#a94328',foam='#dafbf0',brass='#f4b633';
const {PI,sin,cos}=Math;
const lane=[[134,51],[97,51],[77,56],[61,52],[56,46]];
const apron=[[134,-32],[116,-32],[113,-6],[96,12],[97,51]];
function path(g,points,w,color){
 g.beginPath();for(const p of points)g.lineTo(...p);
 g.strokeStyle=color;g.lineWidth=w;g.stroke();
}
function bed(g,points,c){
 g.fillStyle=c;g.beginPath();for(const p of points)g.lineTo(...p);
 g.closePath();g.fill();
}
export function paintDam(g){
 g.lineJoin='round';g.lineCap='round';
 const r=rng(4853);
 bed(g,[[32,0],[72,-1],[94,12],[100,50],[76,74],[44,74],[32,56]],'#928777');
 bed(g,[[61,16],[86,16],[90,40],[80,46],[62,44]],'#645e55');
 bed(g,[[-122,-9],[-106,-20],[-95,-12],[-94,9],[-111,15],[-122,7]],'#a0947c');
 for(const p of [lane,apron,[[96,12],[74,12],[66,24]]]){
  path(g,p,7.7,'#afa088');path(g,p,5.9,'#63696a');
  g.setLineDash([2,2.8]);path(g,p,.16,cream);g.setLineDash([]);
 }
 g.fillStyle='#34343b77';g.beginPath();g.ellipse(74,31,10,11,.35,0,PI*2);g.fill();
 // Tailwater and outlet race. No spray below the dormant machine hall.
 for(let j=0;j<14;j++){
  const x=14+r()*14,z=45+r()*8;
  path(g,[[x,z],[x-1,z+2+r()*3]],.16,'#69e2cf80');
 }
 for(let i=0;i<90;i++){
  const u=r()*49-26,v=14+r()*27;
  path(g,[[u,v],[u+1+r()*5,v-.18]],.07+r()*.32,'#acf5e487');
 }
}
export function damPlan(){
 const items=[];
 const put=(type,x,z,variant=0,yaw=0,scale=1,extra={})=>items.push({type,x,z,variant,scale,yaw,...extra});
 for(const side of [-1,1]){
  const cliff=side===1?[[72,-73,.42],[74,-63,.73],[66,-50,.91],[78,-41,1.1],
   [61,-29,1.03],[67,-17,.76],[77,-12,.6],[86,-26,.53]]:
   [[72,-67,.59],[66,-54,.73],[78,-43,.89],[66,-34,1.21],[80,-32,.93],
   [69,-19,1.29],[60,-15,.87],[85,-12,.55],[52,9,.91],[67,11,.58],[38,23,.5],[44,14,.71]];
  cliff.forEach(([x,z,scale],i)=>put('rockBank',side*x,z,i%3,i*.83,scale));
  put('crestRamp',side*84,-6,side===1?1:0,0,1,{cull:35});
 }
 for(let i=-3;i<=3;i++)put('sluice',16*i,-6,i+3);
 for(let i=0;i<3;i++)put('penstock',23+i*12,9,i);
 put('valveHouse',-48,-4);
 put('turbineHall',38,34);
 put('controlRoom',52,60);
 for(let i=0;i<3;i++)put('substation',74,21+9*i,i);
 put('feeder',78,63);put('feeder',104,69,1);
 return {w:268,d:198,items,clear:(x,z,r)=>
  (Math.abs(x)<96+r&&z> -92-r&&z<27+r)||
  (Math.abs(x)<125+r&&z> -23-r&&z<20+r)||
  (x>10-r&&x<119+r&&z> -39-r&&z<83+r)||
  (x>90-r&&(Math.abs(z-51)<6+r||Math.abs(z+32)<6+r))};
}
function rockBank(k,l,v){
 const r=rng(330+v);
 for(let i=0;i<15;i++){
  const x=11*cos(i*1.32)*(.5+r()*.7),z=10*sin(i*1.32);
  const size=2+r()*3;
  const stone=['#948874','#aea387','#857c76'][i%3];
  k.group(x,0,z,0,i,0,()=>{
   k.cyl(0,size*.68,0,size*1.2,size*1.4,stone,6,0,i,.14,.54*size);
   // A foot under each rock, down into the water.
   k.cyl(0,-.6,0,size*1.2,1.6,stone,6,0,i);
  });
 }
 k.group(0,0,0,0,v,0,()=>gravel(k,l,v,undefined,8.5));
}
function crestRoad(k,x,y,w,angle,l){
 k.group(x,y,0,0,0,angle,()=>{
  k.box(0,0,0,w,.79,7.2,cap);
  k.box(0,.419,0,w,.08,5.85,'#565c5d');
  for(let x=-w/2+2;x<w/2;x+=4)k.box(x,.47,0,1.8,.04,.15,cream);
  for(const q of [-1,1]){
   k.box(0,.94,3.34*q,w,1.04,.42,stone);
   k.box(0,1.49,3.34*q,w,.17,.48,ochre);
   if(l<2)for(let x=-w/2+1;x<w/2;x+=3)k.box(x,.92,3.34*q,.19,1.24,.53,dark);
  }
 });
}
function crestRamp(k,l,v){
 const q=v?1:-1,angle=-q*Math.atan2(16.4,56);
 for(let i=0;i<7;i++){
  const h=(6-i)*16.4/7,x=q*(-24+i*8);
  k.box(x,h/2+.05,0,8.05,h+.12,6.8,i%2?concrete:stone);
 }
 for(const s of [-1,1]){
  const a=[-q*28,0,s*3.4],b=[q*28,0,s*3.4],c=[-q*28,16.1,s*3.4];
  if(s*q>0)k.tri(a,b,c,stone);else k.tri(c,b,a,stone);
 }
 crestRoad(k,0,7.79,Math.hypot(16.4,56),angle,l);
 // The asphalt runs on to the road below, and a post ends each parapet.
 k.beam([q*27.2,.23,0],[q*29.2,-.04,0],.1,5.85,'#565c5d');
 for(const s of [-1,1]){
  k.box(q*28,.85,3.34*s,.95,1.7,.72,stone);
  k.box(q*28,1.78,3.34*s,1.12,.2,.88,ochre);
 }
}
function sluice(k,l,v){
 const spill=v>0&&v<=3,flow=v===2||v===3;
 k.box(0,5.75,0,16.05,16.5,7,v%2?stone:'#c9bda7');
 k.box(0,1.8,4.5,16,8.6,3,concrete);
 k.box(0,14.64,0,16,2.2,7.28,cap);
 for(const s of [-1,1]){
  k.box(s*7.52,7.45,6.25,.94,14.9,8.3,concrete,0,-.28);
  k.box(s*7.52,8.28,8.78,1.02,16.6,.85,cap,0,-.52);
  k.box(s*7.52,-1,7,.94,2.4,8,concrete);
 }
 if(spill){
  k.box(0,9,3.74,13.1,8.2,.94,dark);
  k.box(0,flow?12:9.3,4.37,11.84,flow?2.9:7.93,.42,teal);
  for(let j=-2;j<=2;j++)k.box(j*2.4,flow?12:9.3,4.74,.3,flow?2.94:7.97,.41,steel);
  k.box(0,13.45,4.88,13,.56,.65,ochre);
  if(flow){
   const a=v===2?10.35:9.96;
   k.quad([-5.86,a,4.35],[-5.86,-.46,18.3],[5.86,-.46,18.3],[5.86,a,4.35],'#51bdd2');
   const r=rng(752+v);
   for(let i=0;i<24;i++){
    const x=-5.6+r()*11.2;
    k.rod([x,a+.1,4.4],[x,-.46,18.3],.05+r()*.22,i%3?'#a4efe9':foam,5);
    k.ball(x,-.14+r()*.66,18.2+r()*3,1.28,.63+r()*.61,1.56,foam,7);
    if(i%3===0)k.ball(x+.15,-.36,23+r()*4,.45,.37,.75,'#a6ebdf',7);
   }
  }
  for(const q of [-1,1]){
   k.box(q*6,18.1,0,1.3,6.9,6.8,'#45606a');
   k.box(q*6,21.5,0,1.72,.7,7.58,ochre);
  }
  k.box(0,22,0,14.67,1.14,5.4,ochre,l===2?0:.3);
  k.box(0,22.8,0,8.9,1.48,3.5,steel,l===2?0:.4);
  k.cyl(0,22.5,2.85,1.12,.65,rust,12,PI/2);
  k.cyl(0,22.5,3.24,.43,.33,brass,10,PI/2);
 }else{
  k.box(0,10,3.67,13,.62,.57,'#867a68');
  for(let j=-3;j<4;j++)k.box(j*1.76,13.5,3.87,.95,.84,.28,steel);
 }
 crestRoad(k,0,16,16,0,l);
}
function penstock(k,l,v){
 const main=v===1?'#378b92':'#2d7586';
 const a=[0,10,-14.5],b=[0,10,-8.8],c=[0,4,8],d=[0,4,16.4];
 for(const [from,to] of [[a,b],[b,c],[c,d]])k.rod(from,to,2.63,main,16);
 for(const p of [b,c])k.ball(...p,2.62,2.62,2.62,main,14);
 for(let j=0;j<5;j++){
  const t=j/4,y=10-6*t,z=-8.8+16.8*t;
  k.cyl(0,y,z,2.99,.73,j%2?brass:steel,16,PI/2+.343);
  if(l<2)for(let i=0;i<12;i++){
   const f=i*PI/6;
   k.ball(2.94*cos(f),y+2.8*sin(f),z+.98*sin(f),.18,.17,.18,cream,5);
  }
 }
 k.box(0,.25,6,6.45,5.5,3.65,concrete);
}
function valveHouse(k,l){
 k.box(0,7.75,5.4,11,20.5,5.5,stone);
 k.box(0,13.4,8.2,8.4,5.6,.24,steel);
 for(let n=-2;n<=2;n++)k.box(n*1.69,13.4,8.43,.18,5.66,.27,cream);
 k.box(0,18.65,5,12.7,1.54,7.67,rust,.46);
 k.cyl(0,20,5,1.55,1.44,steel);
}
function turbineHall(k,l){
 // Apron extends out over the tailrace. One empty span exposes the trusswork.
 k.box(0,-.25,0,41,4.5,23,concrete);
 k.box(0,5.5,0,38,9.65,20,'#b15939');
 k.box(0,2.21,0,39,.68,21,cap);
 k.box(0,10,0,39,.64,21,cream);
 for(let j=0;j<6;j++){
  const x=(j-2.5)*6.15;
  k.box(x,6.22,10.13,4.62,6.25,.36,j===4?dark:steel);
  k.box(x,6.3,10.36,.24,6.25,.14,cap);
  for(let i=0;i<3;i++)k.box(x,4.26+2*i,10.38,4.73,.15,.18,cap);
  k.box(x+2.91,6,10.43,.68,8,.67,'#d8955c');
 }
 for(const j of [-1,1]){
  k.box(19.03*j,5.68,0,.19,6.52,10,dark);
  for(let z=-4;z<=4;z+=4)k.box(19.19*j,5.9,z,.35,7,.52,ochre);
 }
 const point=(x,i,r=10.5)=>[x,10+Math.sin(i*PI/10)*r*.52,Math.cos(i*PI/10)*r];
 for(let j=0;j<7;j++){
  const x=-19.6+5.6*j;
  for(let i=0;i<10;i++){
   if(!(j===5&&i>0&&i<7||j===4&&i>2&&i<5)){
    const a=point(x,i),b=point(x+5.6,i),c=point(x+5.6,i+1),d=point(x,i+1);
    k.quad(a,b,c,d,j===5?'#6e6460':j%2?'#357c80':'#438e90');
    k.quad(d,c,b,a,dark);
   }
   k.beam(point(x,i),point(x,i+1),.31,.38,j===5?dark:cream);
   if(!j||j===6){
    const e=x+(j?5.6:0);
    const a=point(e,i),b=point(e,i+1),c=[e,10,0];
    if(j)k.tri(a,b,c,cap);else k.tri(b,a,c,cap);
    k.beam(a,b,.39,.43,brass);
   }
  }
  if(j>3)k.beam([x,10.7,10],[x,11.7,-10],.3,.44,dark);
 }
 k.box(0,10.38,0,37,.48,19,dark);
 k.box(-6,15.45,0,23,1.98,5,steel);
 k.box(-6,16.62,0,24,.5,5.63,teal,.15);
 for(let i=0;i<8;i++)k.box(-16+2.9*i,15.6,2.56,2.4,.93,.12,'#91c2ba');
}
function controlRoom(k,l){
 k.box(0,3.2,0,15.3,6.4,10.6,stone);
 k.box(0,5,0,15.5,1.6,10.72,steel);
 for(let i=-3;i<=3;i++)k.box(i*2.33,5,5.42,.24,1.7,.23,cap);
 k.box(0,6.55,0,16.4,.75,11.75,cream,.21);
 k.box(0,7.14,0,14.7,.58,10.31,teal,.18);
 k.box(-3,1.7,5.38,3.54,3.4,.12,dark);
 k.box(-4.9,1.7,6.15,1.61,3.35,.17,rust,0,0,1.2);
 k.box(-3,3.54,5.83,4.65,.26,1.76,ochre);
 k.cyl(4,8.1,0,1.5,1.4,steel,12);
 k.cyl(4,8.93,0,1.74,.31,brass,12);
}
function substation(k,l,v){
 const damaged=v===1;
 k.box(0,.28,0,16,.55,7.5,stone);
 for(let j=-1;j<=1;j++){
  const x=j*5;
  k.box(x,1.7,0,3.15,2.8,3.95,damaged?dark:steel,l?.04:.16);
  for(let i=-2;i<=2;i++)k.box(x+i*.59,1.73,.12,.26,2.64,4.37,damaged?'#402e2a':'#6c8b8c');
  for(const s of [-1,1]){
   const h=damaged&&j!==1?.37:1;
   k.cyl(x+s,3.12+h,0,.31,h*2,dark,8);
   for(let i=1;i<=4;i++)k.cyl(x+s,3.12+i*h*.41,0,.57,.25,damaged?concrete:cream,8);
  }
 }
 if(!damaged)k.box(0,5.19,0,13,.21,.24,brass);
}
function feeder(k,l,v){
 k.group(0,0,0,0,0,v?-.32:0,()=>{
  for(const s of [-1,1]){
   const a=[s*2.3,0,0],b=[s*1.25,13,0];
   k.beam(a,b,.46,.53,steel);k.beam(a,[-s*1.25,13,0],.24,.34,steel);
   k.box(0,9+2*s,0,11,.52,.63,steel);
   for(const i of [-1,1]){
    k.cyl(i*4.85,9.98+2*s,0,.41,1.68,cream,9);
    for(let j=0;j<3;j++)k.cyl(i*4.85,9.67+2*s+j*.39,0,.57,.19,teal,8);
   }
  }
 });
}
export const damModels={rockBank,crestRamp,sluice,penstock,turbineHall,controlRoom,valveHouse,substation,feeder};
export const damShadows={rockBank:[18,12],turbineHall:[25,15],controlRoom:[11,8],substation:[9,5],feeder:[4,3],sluice:[11,7]};
