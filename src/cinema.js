// A pair of round stair towers wraps the ticket lobby. The two signs
// tip back separately so they stay legible from the valley camera.
const {PI,cos,sin,hypot,atan2}=Math;
const cream='#ffeabc',ivory='#fff6d1',brass='#f4ad32',gold='#ffda70',
 red='#cd2938',wine='#852036',plum='#522037',ink='#242d41',
 glass='#286378',steel='#507484',stone='#ceaa85',sides=[-1,1];

function marquee(k,lod){
 const lettering=[
  [[1.48,1.86],[-1.38,1.86],[-1.38,-1.86],[1.48,-1.86]],
  [[0,1.86],[0,-1.86]],
  [[-1.4,-1.86],[-1.4,1.86],[1.4,-1.86],[1.4,1.86]],
  [[1.36,1.86],[-1.39,1.86],[-1.39,-1.86],[1.36,-1.86]],
  [[-1.65,-1.86],[-1.65,1.86],[0,-.1],[1.65,1.86],[1.65,-1.86]],
  [[-1.47,-1.86],[-.36,1.86],[.36,1.86],[1.47,-1.86]]
 ];
 const glyphX=[-12.6,-8.47,-4.24,.99,6.53,12.24];
 function stroke(x,a,b,c,d){
  k.box(x+(a+c)/2,(b+d)/2,.85,hypot(a-c,b-d)+.74,.91,.34,ivory,0,0,0,atan2(d-b,c-a));
 }
 k.group(0,10.5,19.16,-.59,0,0,()=>{
  k.box(0,0,0,35.8,7.6,1.1,brass,lod===2?0:.47);
  k.box(0,0,.51,35.12,6.74,.32,red,lod===2?0:.14);
  for(const [i,path] of lettering.entries()){
   for(let j=1;j<path.length;j++)stroke(glyphX[i],...path[j-1],...path[j]);
  }
  stroke(glyphX[3],-1.39,0,.75,0);
  stroke(glyphX[5],-.88,-.52,.88,-.52);
  for(const s of sides){
   k.box(s*16.04,0,.77,.64,.64,.24,gold,0,0,0,PI/4);
   if(lod===2)continue;
   for(let i=-14;i<=14;i++)
    k.cyl(i*1.18,s*2.94,.77,.19,.21,ivory,6,PI/2);
  }
 });
}

function reel(k,lod){
 const n=lod===2?16:32;
 k.group(0,23.2,12.25,-.62,0,0,()=>{
  k.cyl(0,0,0,6.8,1.18,wine,n,PI/2);
  k.cyl(0,0,.62,6.34,.46,brass,n,PI/2);
  k.cyl(0,0,.87,5.74,.32,gold,n,PI/2);
  for(let i=0;i<5;i++){
   const a=i*2*PI/5,x=sin(a)*3.46,y=cos(a)*3.46;
   k.cyl(x,y,1.07,1.64,.17,ink,lod===2?8:14,PI/2);
   if(lod!==2)k.ring(x,y,1.15,1.69,.12,brass,14,4);
  }
  k.cyl(0,0,1.24,1.17,.5,plum,8,PI/2);
  k.cyl(0,0,1.61,.73,.3,ivory,6,PI/2);
 });
}

export function cinema(k,lod=0){
 const n=[22,16,12][lod];
 // Barrel roof with narrow brass ribs over the single large auditorium.
 k.box(0,.33,-3,58,.66,39,stone);
 k.box(0,7,-5,53,13.54,34,cream,lod===2?0:1.4);
 k.box(0,12.77,-5,54.54,1.36,34.8,wine);
 k.box(0,13.7,-5,55,.56,35.23,brass);
 const point=(x,i)=>[x,13.9+4.03*sin(i*PI/10),-5-16.7*cos(i*PI/10)];
 for(let i=0;i<10;i++){
  k.quad(point(-26,i),point(-26,i+1),point(26,i+1),point(26,i),i%2?red:'#bc2635');
  for(const s of sides){
   const x=s*26;
   k.tri([x,13.85,-5],point(x,s>0?i:i+1),point(x,s>0?i+1:i),wine);
  }
  if(lod!==2)for(const x of [-25,-16,-8,0,8,16,25])
   k.beam(point(x,i),point(x,i+1),.27,.26,brass);
 }
 k.box(0,6.97,11.6,51,13.45,7.2,red);
 for(const s of sides){
  const x=s*23.8;
  for(const [r,y,h,c] of [[6.18,1.04,2.07,plum],[5.97,7.85,11.63,cream],
   [6.17,13.92,1.32,red],[6.25,14.79,.56,brass],[5.15,15.37,.7,wine],
   [4.12,16.11,.88,red],[3.96,16.71,.44,gold]])
   k.cyl(x,y,9.64,r,h,c,n);
  for(const a of [-.65,0,.65]){
   k.group(x,0,9.64,0,a,0,()=>{
    k.box(0,8.31,5.84,1.94,9.29,.5,wine);
    k.box(0,8.31,6.13,.71,8.58,.32,gold);
    if(lod!==2)for(const dir of sides)k.box(.81*dir,8.31,6.1,.13,9.22,.13,brass);
   });
  }
  for(const z of [-18,-10,-2]){
   k.box(s*26.52,6.67,z,.53,11.67,2.3,red);
   if(lod!==2)k.box(s*26.91,7.62,z,.32,9.42,.93,gold);
  }
  k.box(s*16.23,6.89,15.24,3.24,13.62,2.44,wine);
  k.box(s*16.23,7.28,16.42,.88,14.1,.62,gold);
  for(let i=0;i<3;i++){
   const u=s*(8.42+2.92*i),h=21.3-i*2.34;
   k.box(u,h-4.2,9,3.47,8.4,5.23,red);
   k.box(u,h-4.2,11.69,1.02,8.4,.39,gold);
   k.box(u,h,9.1,3.56,.63,5.98,brass);
  }
 }
 k.box(0,15.5,7.27,15.42,8.4,7.31,wine);
 k.box(0,14.55,12.12,29.4,.84,2.63,brass);
 k.box(0,6.86,17.2,36.35,1.03,8.51,plum,lod===2?0:.43);
 k.box(0,6.37,17.4,35.56,.3,8.44,gold);
 marquee(k,lod);
 reel(k,lod);
 // Recessed glass doors and a central circular box office.
 k.box(0,3.46,15.42,27.52,5.81,.56,ink);
 for(const s of sides){
  for(let j=0;j<4;j++){
   const x=s*(3.94+2.81*j);
   k.box(x,3.22,15.81,2.54,4.7,.16,glass);
   k.box(x,4.71,15.94,2.54,.18,.23,brass);
   if(lod!==2){
    k.box(x,4.08,15.94,2.46,.8,.08,steel);
    k.box(x+s*(j%2?-1:1),2.52,16.05,.13,.84,.31,gold);
   }
  }
 }
 for(const [r,y,h,c] of [[2.4,1.45,1.37,red],[2.51,2.28,.26,brass],[2.32,3.76,2.72,glass],
  [2.56,5.21,.38,gold],[2.46,5.67,.56,wine]])k.cyl(0,y,16.75,r,h,c,n);
 for(let i=0;i<4;i++){
  const z=22.96-i*1.32,y=(i+1)*.19;
  k.box(0,y/2,z,31.7-1.33*i,y,1.4,cream);
  k.box(0,y/2+.024,z,10,y+.04,1.41,red);
  for(const s of sides)k.box(4.8*s,y+.08,z,.22,.07,1.39,gold);
 }
 k.box(0,.38,16.48,27.7,.76,3.9,stone);
}
