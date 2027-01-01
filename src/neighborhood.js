import {aged,openDoor,breach,ruin} from './decay.js';
// Street housing. Front doors face local +Z. A pair of front stoops,
// a garage and a bay give the different lots distinct roof silhouettes.
const palettes=[
  ['#f6c678','#345374','#517899','#ba4531'],
  ['#f9dcaa','#a5472c','#cc623e','#2b6766'],
  ['#83ad9e','#b27129','#e2a441','#304e60'],
  ['#e3a58b','#18656c','#368989','#733f38']
];
const cream='#fff0c7',stone='#b9a58d',iron='#38414a',glass='#2b536a',sun='#f6b74a';
const sides=[-1,1],rightAngle=Math.PI/2;

export function residence(k,lod=0,variant=0){
 const stage=variant>>3;
 k=aged(k,stage);
 const v=variant%4,[wall,roof,panel,paint]=palettes[v];
 const far=lod===2,fine=lod===0,duplex=v===1,ranch=v===2,loft=v===3;
 const h=[2.98,5.52,2.85,5.24][v],rise=[1.98,1.95,1.44,2.26][v];
 const depth=5.12,front=2.1,mid=front-depth/2;
 const halfWidth=3.2;
 if(stage===3)return ruin(k,lod,v,6.35,5.1,h,mid,wall,roof);
 function houseRoof(x,y,z,w,d,r,hip,shade=roof){
  const a=w/2,b=d/2,c=a-hip,top=y+r;
  // A hip of zero gives the narrower cross gables a vertical end wall.
  for(const s of sides){
   const edge=z+b*s;
   k.quad([x-a*s,y,edge],[x+a*s,y,edge],[x+c*s,top,z],[x-c*s,top,z],shade);
   k.tri([x+a*s,y,z+b*s],[x+a*s,y,z-b*s],[x+c*s,top,z],hip?panel:wall);
   k.box(x,y-.06,edge,w,.14,.13,cream);
   if(!far){
    k.box(x+a*s,y-.06,z,.13,.14,d,cream);
    for(const end of sides){
     k.rod([x+a*s,y,z+b*end],[x+c*s,top,z],hip?.082:.125,hip?roof:cream,6);
    }
    const n=fine?6:3;
    for(let j=1;j<n;j++){
     const t=j/n,e=y+r*t+.018;
     k.box(x,e,z+s*(1-t)*b,2*(a-hip*t),.056,.09,panel);
    }
    if(fine)for(const t of [-.66,-.33,0,.33,.66]){
     k.rod([x+t*a,y+.018,edge],[x+t*c,top+.018,z],.03,shade,5);
     k.cyl(x+t*a,y-.06,edge+s*.07,.045,.038,iron,6,rightAngle);
    }
   }
  }
  k.box(x,top+.016,z,2*c+.09,.17,.25,panel,fine?.065:0);
 }
 function window(x,y,z,width=1.05,height=1.2,lit=false){
  if(stage)lit=false;
  if(stage===2&&x>0&&y<2)breach(k,lod,x,y,z+.216,width*.94,height);
  if(far){
   const l=x-width/2,r=x+width/2,t=y+height/2,b=y-height/2;
   k.quad([l,b,z+.04],[r,b,z+.04],[r,t,z+.04],[l,t,z+.04],lit?sun:glass);
   return;
  }
  k.box(x,y,z+.06,width+.23,height+.22,.14,cream);
  k.box(x,y,z+.14,width,height,.055,lit?sun:glass);
  if(!fine)return;
  k.box(x,y,z+.178,.066,height,.04,cream);
  k.box(x,y+.16,z+.178,width,.068,.04,cream);
  k.box(x,y-height/2-.09,z+.13,width+.35,.14,.31,stone);
  for(const s of sides)k.box(x+s*(width/2+.19),y,z+.06,.22,height+.12,.132,paint);
 }
 function stoop(x,width){
  if(stage)openDoor(k,lod,x,1.206,front+.087,1.07,1.89,paint,x>0?-1:1);
  else k.box(x,1.13,front+.07,1.02,1.99,.14,paint);
  k.box(x,.123,2.89,width,.246,1.54,stone,fine?.055:0);
  k.box(x,2.42,2.78,width+.14,.18,1.5,roof,fine?.06:0,.18);
  for(const s of sides)k.box(x+s*(width/2-.13),1.25,3.36,.16,2,.16,cream);
  if(far)return;
  if(!stage)k.box(x,1.64,front+.15,.62,.64,.045,'#91b4b6');
  k.box(x,2.21,3.47,width+.17,.14,.15,cream);
  k.box(x,.27,2.79,width,.1,1.35,'#e0c9a4');
  for(const s of sides){
   if(!fine)continue;
   k.box(x+s*(width/2-.13),.61,3.36,.26,.65,.26,paint,.045);
   k.box(x+s*(width/2-.13),.96,3.36,.29,.085,.29,cream);
   k.cyl(x+s*(width/2-.13),2.21,3.559,.069,.052,iron,6,rightAngle);
  }
  if(fine&&!stage){
   k.cyl(x+.35,1.11,front+.17,.075,.095,sun,7,rightAngle);
   k.box(x,.72,front+.15,.64,.53,.06,'#67413a');
   k.box(x,1.64,front+.19,.05,.64,.05,cream);
   k.box(x,.084,3.56,width*.79,.168,.33,stone);
  }
 }
 // General body, corner strips and floor bands.
 k.box(0,h/2,mid,halfWidth*2,h,depth,wall,fine?.095:0);
 k.box(0,.15,mid,6.53,.3,5.28,stone);
 if(!far){
  if(h>4)k.box(0,2.77,mid,6.53,.17,5.22,cream);
  for(const s of sides)for(const t of sides)
   k.box(3.145*s,h/2,mid+2.51*t,.19,h,.19,cream);
  if(fine)for(let y=.55;y<h-.12;y+=.29)
    k.box(0,y,mid,6.423,.032,5.15,'#a07f66');
 }
 houseRoof(0,h,mid,6.98,5.74,rise,[.36,2.04,1.67,.7][v]);
 if(stage){
   const a=Math.atan2(2.87,rise);
   // Damage on the back slope stays clear of projecting dormers.
   if(stage===2){
    breach(k,lod,v%2?-1.03:1,h+rise*.51+.049,mid-1.41,2.61,2.73,a-Math.PI,true);
    if(duplex)breach(k,lod,0,h+rise*.52+.055,mid+1.39,1.62,1.78,-a,true);
    else breach(k,lod,loft?1.41:-1.32,h+rise*.52+.055,mid+1.39,1.96,1.61,-a,true);
   }
   if(!far)for(const s of sides)k.box(3.21*s,.37,mid-.22,.039,.19,3.32,'#826758');
 }
 const chimneyX=duplex?.45:loft?1.87:-2.02;
 const chimneyH=h+rise+.34;
 k.box(chimneyX,chimneyH-.91,-1.49,.64,1.82,.71,'#a95438');
 k.box(chimneyX,chimneyH,-1.49,.81,.17,.84,stone);
 if(!far){
  k.box(chimneyX,chimneyH+.1,-1.49,.57,.076,.61,iron);
  if(fine)for(let i=1;i<6;i++)k.box(chimneyX,chimneyH-i*.215,-1.49,.66,.028,.73,'#daad8b');
 }
 // Back and side windows, including the second storey.
 for(let level=0;level<(h>4?2:1);level++){
  const y=1.5+level*2.51;
  for(const s of sides)k.group(s*halfWidth,y,mid,0,s*rightAngle,0,()=>{
   for(const x of [-1.21,1.21])window(x,0,0,.91);
  });
  k.group(0,y,mid-depth/2,0,Math.PI,0,()=>{
   for(const x of [-1.83,0,1.83])window(x,0,0,x===0?.78:1.16);
  });
 }
 if(duplex){
  for(const s of sides){
   stoop(s*1.97,1.92);
   window(s*.74,1.48,front,.83,1.22,s===1);
   for(const x of [.71,2.11])window(s*x,4.06,front,.86,1.3);
  }
  if(!far){
   k.box(0,2.74,front+.05,.16,5.39,.15,cream);
  }
  for(const s of sides){
   k.box(s*1.39,h+1.04,.96,1.16,1.02,1.27,wall);
   window(s*1.39,h+1.19,1.6,.79,.64);
   k.box(s*1.39,h+1.65,.96,1.47,.17,1.64,roof,fine?.034:0,.2);
  }
 }else if(ranch){
  stoop(.38,1.65);
  window(2.14,1.52,front,1.22,1.27);
  k.box(-1.81,1.25,2.6,2.75,2.5,1.18,wall);
  k.box(-1.81,1.13,3.25,2.45,2.26,.13,stage?'#2a2629':paint);
  if(stage)k.box(-1.81,1.984,3.301,2.44,.55,.056,paint);
  k.box(-1.81,2.56,2.8,3.12,.21,1.53,roof,fine?.063:0,.18);
  if(!far){
   for(let i=-1;i<=1;i++)k.box(-1.81+i*.724,1.81,3.33,.57,.32,.055,'#98bec2');
   if(!stage)for(const y of [.36,.72,1.08,1.44])k.box(-1.81,y,3.32,2.31,.047,.041,iron);
   for(const s of sides)k.box(-1.81+1.29*s,1.14,3.28,.13,2.28,.16,cream);
  }
 }else{
  const dir=loft?-1:1;
  stoop(-dir*1.48,2.43);
  // Projecting cross gable. The ridge runs down the centre of the wing.
  k.group(dir*1.46,0,1.92,0,-rightAngle,0,()=>{
   k.box(0,h/2,0,2.34,h,2.86,wall,fine?.08:0);
   houseRoof(0,h,0,2.96,3.28,loft?1.39:1.51,0);
  });
  for(const x of [-.59,.59])window(dir*1.46+x,1.44,3.09,.84,1.33,x>0);
  if(loft){
    window(1.48,4.13,front,1.44,1.36);
    window(-1.46,4.13,3.09,1.64,1.47);
  }
  if(!far){
   const x=dir*1.46;
   k.cyl(x,h+.48,3.42,.39,.14,cream,12,rightAngle);
   k.cyl(x,h+.48,3.5,.29,.12,glass,12,rightAngle);
   if(fine){
    k.box(x,h+.48,3.57,.063,.55,.037,cream);
    k.box(x,h+.48,3.57,.55,.063,.037,cream);
    for(const s of sides){
     k.box(x+s*1.44,h-.044,3.406,.32,.35,.21,sun,.039);
     k.cyl(x+s*1.44,h-.044,3.54,.09,.088,iron,6,rightAngle);
    }
   }
   k.box(x,.62,3.28,2.43,.25,.38,paint);
   for(let i=0;i<6;i++){
    k.ball(x-.99+i*.398,.81,3.28,.24,.18,.17,i%2?'#708935':'#879c3c',5);
    if(fine)k.ball(x-.99+i*.398,.97,3.31,.09,.09,.088,i%2?'#f56856':'#ffbf45',5);
   }
  }
 }
}
