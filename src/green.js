// A bandstand for the village green and a stepped fountain for a city plaza.
// Build open profiles one ring at a time so even the distance mesh retains
// the rolled eave, coping and separate colour bands on the water.
const {sin,cos,PI}=Math;
const cream='#ffefbd',gold='#f7ac39',brass='#b66528',jade='#197877',iron='#284a50';
const stone='#c7ac88',limestone='#f5ddae',slate='#6b6660';
const water='#38bdcd',foam='#baffee',pool='#148d9f';
const step=PI/4;
const polar=(a,r,y)=>[r*sin(a),y,r*cos(a)];
function profile(k,n,levels){
 let last;
 for(const [r,y,c,flare=0] of levels){
  const row=[];
  for(let i=0;i<n;i++){
   const a=2*PI*i/n-step/2,lobe=flare*(1-cos(a*8+PI))*.5;
   row.push(polar(a,r+lobe,y-lobe*.63));
  }
  if(last)for(let i=0;i<n;i++){
   const j=(i+1)%n,color=Array.isArray(c)?c[Math.floor(8*i/n)]:c;
   k.tri(last[i],last[j],row[j],color);
   if(r)k.tri(last[i],row[j],row[i],color);
  }
  last=row;
 }
}
function bandstand(k,lod){
 const far=lod===2,close=lod===0,n=far?16:close?64:32;
 const panels=['#27ab9c','#169593','#49b9a3','#219991','#37a39a','#169593','#35b59e','#2eaba1'];
 profile(k,8,[
   [3.88,0],[3.88,.18,slate],[3.79,.5,stone],[3.89,.62,limestone],[0,.62,'#b06c38']
 ]);
 for(let i=0;i<3;i++)k.box(0,.1+.1*i,4.12-.26*i,2.24,.2+.2*i,.48,i===2?cream:stone,close?.052:0);
 const post=3.25;
 for(let i=0;i<8;i++){
  const a=step*(i-.5),[x,,z]=polar(a,post,0);
  k.box(x,1.99,z,.24,2.76,.24,cream,0,0,a);
  if(far)continue;
  k.group(x,0,z,0,a,0,()=>{
   k.box(0,.9,0,.42,.57,.42,'#ebdaae',close?.033:0);
   k.box(0,1.2,0,.46,.1,.46,jade);
   k.box(0,3.15,0,.4,.28,.4,cream);
   for(const y of [.72,1.35,2.97])k.box(0,y,0,.31,.085,.31,gold);
   for(const side of [-1,1]){
    k.beam([0,2.56,0],[side*.77,3.28,-.32],.122,.114,cream);
    if(close)k.beam([side*.53,3.02,-.22],[side*.53,3.26,-.22],.11,.11,jade);
   }
   if(close)k.ball(0,2.9,.134,.071,.071,.049,brass);
  });
  if(i>0)k.group(0,0,0,0,i*step,0,()=>{
   const d=post*cos(step/2);
   k.box(0,.86,d,2.41,.105,.119,cream);
   k.box(0,1.52,d,2.41,.13,.17,jade);
   if(close)for(let j=-3;j<=3;j++)k.box(j*.281,1.16,d,.085,.61,.084,cream);
   else for(const side of [-1,1])k.beam([-1,1.17+side*.3,d],[1,1.17-side*.3,d],.08,.08,cream);
  });
 }
 if(!far){
  k.cyl(0,3.24,0,3.51,.16,iron,8,0,step/2);
  k.cyl(0,2.95,0,.18,.51,brass,8);
  k.ball(0,2.61,0,.38,.43,.38,cream);
 }
 profile(k,n,[
  [3.47,3.22],[3.81,3.19,jade,.17],[3.87,3.39,cream,.17],[3.89,3.5,gold,.17],
  [2.66,3.89,panels,.13],[1.19,4.7,panels,.062],[.47,4.83,panels],[0,4.86,iron]
 ]);
 if(!far)for(let i=0;i<8;i++){
   const a=(i+.5)*step;
   const seam=[[3.9,3.5],[2.66,3.91],[1.19,4.72],[.4,4.86]].map(([r,y])=>polar(a,r,y));
   for(let j=1;j<seam.length;j++)k.rod(seam[j-1],seam[j],.061,'#196766',5);
   if(close)for(let j=0;j<3;j++)k.ball(...seam[j],.092,.094,.092,gold,6);
   k.ball(...polar(a+step/2,4.01,3.245),.088,.085,.088,brass,5);
 }
 k.cyl(0,4.87,0,.55,.17,gold,8);
 k.ball(0,5.08,0,.246,.276,.246,gold,far?5:9);
}
function fountain(k,lod){
 const far=lod===2,close=lod===0,n=far?10:close?48:24;
 profile(k,n,[
  [4.18,0],[4.18,.19,slate],[3.98,.28,stone],[3.93,.66,stone],
  [4.03,.75,limestone],[3.95,.86,limestone],[3.56,.86,cream],
  [3.5,.7,pool],[2.59,.7,water],[1.13,.7,'#21aabe'],
  [.84,.93,limestone],[.6,1.68,jade],[1.92,2.12,stone],
  [2.07,2.43,limestone],[1.85,2.43,cream],[1.8,2.36,pool],[.62,2.36,water],
  [.38,3.15,jade],[1.04,3.42,stone],[1.12,3.64,limestone],
  [.94,3.64,cream],[.91,3.6,pool],[.24,3.6,water],[.14,3.82,brass],[0,3.82,gold]
 ]);
 k.ball(0,4.02,0,.32,.34,.32,gold,far?5:10);
 if(far)return;
 const ring=(x,y,z,r,t,c)=>k.ring(x,y,z,r,t,c,close?16:10,4,PI/2);
 ring(0,.715,0,1.67,.037,'#8edecf');
 for(let i=0;i<8;i++){
  const a=i*step;
  for(const [r,y,fall] of [[2.04,2.4,1.68],[1.11,3.62,1.25]]){
   const angle=r>2?a:a+step/2;
   if(r>2)k.ball(...polar(angle,2.02,2.335),.23,.19,.23,brass,close?8:5);
   const len=r>2?.69:.4;
   let p=polar(angle,r,y);
   const segments=close?6:3;
   for(let j=1;j<=segments;j++){
     const t=j/segments,b=polar(angle,r+len*t,y+.12*t-(fall+.12)*t*t);
     k.rod(p,b,.092,j===segments?foam:'#68ddd9',5);
     p=b;
   }
   k.ball(...p,.26,.164,.26,foam,6);
   if(close){
    ring(...p,.4,.035,'#9cf4e1');
    for(const side of [-1,1])k.ball(...polar(angle+side*.124,r+len+.06,y-fall+.135),.064,.076,.064,foam,5);
   }
  }
  if(close)for(let j=0;j<3;j++){
   const angle=a+j*step/3;
   k.beam(polar(angle,3.58,.861),polar(angle,3.93,.861),.038,.014,'#a48b6d');
  }
 }
}
export function green(k,lod=0,variant=0){
 if(variant===1)fountain(k,lod);
 else bandstand(k,lod);
}
