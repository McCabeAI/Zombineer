// The long galleries step back from the entrance, with round stair towers
// guarding the corners of two projecting wings. Dimensions are metres.
const {PI,sin,cos}=Math;
const stone='#e5b67f',cream='#fff0cd',shade='#ac7653',gold='#ffc451',brass='#bc792d',
 glass='#173c4d',sky='#579db2',slate='#163d50',jade='#14747a',tile='#21868a';

function windowBay(k,l,x,y,z,w,h){
 k.box(x,y,z,w,h,.32,glass);
 k.box(x,y+h*.23,z+.17,w*.79,h*.36,.07,sky);
 if(l<2){
  k.box(x,y,z+.22,.12,h,.1,cream);
  k.box(x,y-.04,z+.22,w,.14,.1,cream);
  k.box(x,y-h/2,z+.17,w+.44,.23,.55,cream);
  k.box(x,y+h/2,z+.17,w+.46,.31,.54,cream);
  if(!l)for(const side of [-1,1])k.box(x+side*w*.5,y,z+.14,.14,h,.17,cream);
 }
}

// Flared eaves, a steep lower pitch and a shallow crown with a gilt ridge.
function pavilion(k,l,w,d,y,rise){
 k.box(0,y/2,0,w,y,d,stone,l<2?.32:0);
 k.box(0,.7,0,w+.45,1.4,d+.45,shade);
 k.box(0,1.45,0,w+.63,.42,d+.63,cream);
 k.box(0,6,0,w+.55,.42,d+.55,cream);
 k.box(0,y-.55,0,w+.52,.74,d+.52,cream);
 k.box(0,y,0,w+1.42,.54,d+1.42,slate);
 const levels=[[0,-.84],[rise*.18,.42],[rise*.78,1.99],[rise,3.18]];
 for(let i=1;i<levels.length;i++){
  const edge=([h,b])=>[[-w/2+b,y+h,d/2-b],[w/2-b,y+h,d/2-b],[w/2-b,y+h,-d/2+b],[-w/2+b,y+h,-d/2+b]];
  const lower=edge(levels[i-1]),upper=edge(levels[i]);
  for(let j=0;j<4;j++){
   const next=(j+1)%4;
   k.quad(lower[j],lower[next],upper[next],upper[j],i===1?slate:i===2?jade:tile);
   k.beam(lower[j],upper[j],.32,.32,gold);
   if(l<2&&i===2)k.beam(lower[j],lower[next],.21,.21,brass);
  }
 }
 const top=y+rise;
 k.box(0,top,0,w-6.12,.33,d-6.12,gold);
 k.box(0,top+.21,0,w-6.9,.27,d-6.9,slate);
 if(l<2){
  for(const sign of [-1,1])for(const x of [-w/2+.48,w/2-.48]){
   k.box(x,y*.5,sign*d/2,.97,y-.56,.52,cream);
   if(!l)for(let h=2.4;h<y-1;h+=1.32)k.box(x,h,sign*d/2,1.15,.59,.71,cream);
  }
  for(let x=0;x<w/2-3.7;x+=2.4){
   for(const j of x?[-1,1]:[1])k.beam([x*j,y+rise*.18,d/2-.42],[x*j,y+rise*.78,d/2-1.99],.12,.14,slate);
  }
 }
}

function stairTower(k,l){
 const n=l===2?8:12,r=5.15;
 k.cyl(0,7.5,0,r,15,stone,n,0,PI/n);
 for(const [y,size,h,color] of [[.7,5.48,1.4,shade],[1.46,5.56,.4,cream],[6,5.4,.48,cream],
  [10.38,5.41,.49,cream],[14.72,5.48,.83,cream],[15.28,5.77,.38,gold]]){
  k.cyl(0,y,0,size,h,color,n,0,PI/n);
 }
 for(let i=-n/4;i<=n/4;i++){
  const a=i*PI*2/n,f=r*cos(PI/n);
  k.group(sin(a)*f,0,cos(a)*f,0,a,0,()=>{
   for(const y of [3.85,8.22,12.5])windowBay(k,l,0,y,0,1.42,2.63);
  });
 }
 const profile=[[15.46,6.15],[16.5,4.71],[19.26,3.68],[22.65,1.23],[23.6,.55]];
 for(let i=1;i<profile.length;i++){
  const [y,a]=profile[i-1],[u,b]=profile[i];
  k.cyl(0,(y+u)/2,0,a,u-y,[null,slate,jade,tile,jade][i],n,0,PI/n,0,b);
  if(l<2)for(let j=0;j<n;j+=2){
   const t=(j+.5)*2*PI/n;
   k.beam([sin(t)*a,y,cos(t)*a],[sin(t)*b,u,cos(t)*b],.18,.18,gold);
  }
 }
 k.cyl(0,19.3,0,3.79,.26,gold,n,0,PI/n);
 k.cyl(0,24.4,0,.28,2.4,brass,8);
 k.ball(0,24.1,0,.79,.93,.79,gold);
}

function entrance(k,l){
 k.box(0,.78,12.5,16,1.56,6,shade);
 k.box(0,1.61,12.5,16.21,.28,6.19,cream);
 for(let i=0;i<8;i++){
  const y=(8-i)*.21,w=15.8+i*.64,z=15.91+i*.66;
  k.box(0,y/2,z,w,y,.68,cream);
  for(const s of [-1,1])k.box(s*(w/2-.43),y*.5+.5,z,.91,y+1,.71,stone);
 }
 for(const s of [-1,1]){
  k.beam([7.34*s,2.8,15.53],[9.84*s,1.22,20.69],1,.32,cream);
  k.ball(9.64*s,1.65,20.27,.54,.54,.54,gold);
  for(const x of [4.23,6.85]){
   k.cyl(s*x,6.67,14.22,.58,10.12,cream,10);
   for(const y of [2.09,11.27]){
    k.box(s*x,y,14.22,1.65,.81,1.65,cream);
    k.cyl(s*x,y+(y<4?.5:-.5),14.22,.81,.32,gold,10);
   }
  }
  k.box(1.47*s,4.46,10.8,2.89,5.58,.43,'#682f27');
  k.box(1.47*s,5.37,11.08,2.24,2.98,.19,'#a05536');
  k.cyl(.45*s,4.03,11.21,.18,.26,gold,10,PI/2);
 }
 k.box(0,11.95,12.67,16.77,.94,5.91,cream);
 k.box(0,12.55,12.67,17.19,.38,6.31,gold);
 k.box(0,13.04,12.67,16.82,.65,6.1,jade);
 // A sunburst fanlight above the double doors and a matching pediment.
 for(let i=0;i<10;i++){
  const arc=j=>[3.47*cos(j*PI/10),7.21+3.47*sin(j*PI/10),11.09];
  k.tri([0,7.2,11.09],arc(i),arc(i+1),i%2?glass:sky);
  k.beam([0,7.2,11.15],arc(i),.14,.14,gold);
 }
 k.box(0,7.2,11.1,7.2,.25,.21,gold);
 k.tri([-8.6,13.35,15.69],[8.6,13.35,15.69],[0,17.33,15.69],stone);
 for(const s of [-1,1]){
  const x=s*8.6;
  k.beam([x,13.35,15.76],[0,17.33,15.76],.46,.48,cream);
  const slope=[[x,13.35,15.7],[0,17.33,15.7],[0,17.33,8],[x,13.35,8]];
  k.quad(...(s>0?slope.reverse():slope),jade);
 }
 k.cyl(0,14.87,15.81,1.16,.35,gold,16,PI/2);
 k.cyl(0,14.87,16.01,.82,.24,glass,16,PI/2);
 if(l<2)k.ball(0,14.87,16.24,.45,.45,.34,gold);
}

// Leaded glass over the galleries of the two wings.
function skylight(k,l){
 k.box(0,0,0,6.78,.55,10.4,brass);
 for(const s of [-1,1]){
  k.box(s*1.7,.97,0,3.72,.26,10.4,sky,0,0,0,-s*.41);
  const left=[s*3.42,.31,5.22],peak=[0,1.8,5.22];
  k.tri(...(s===1?[peak,[0,.31,5.22],left]:[peak,left,[0,.31,5.22]]),glass);
  for(let z=-5.2;z<5.3;z+=l===2?5.2:2.6)
   k.beam([s*3.42,.31,z],[0,1.8,z],.23,.23,cream);
 }
 k.box(0,1.81,0,.32,.32,10.61,gold);
}

function manor(k,l=0){
 // Galleries, end pavilions and brass-capped pairs of chimney pots.
 for(const side of [-1,1]){
  k.group(side*17,0,-3.8,0,0,0,()=>{
   pavilion(k,l,16,17,10.7,4.35);
   for(const x of [-3.7,-.35,3]){
    for(const y of [3.85,8.18])windowBay(k,l,x*side,y,8.5,2.05,2.98);
   }
  });
  k.group(side*29.58,0,-2.92,0,0,0,()=>{
   pavilion(k,l,15.2,26.5,13.45,5.41);
   k.group(0,19.12,1,0,0,0,()=>skylight(k,l));
   for(const z of [-7,0,6])k.group(7.6*side,0,z,0,side*PI/2,0,()=>{
    if(l<2)for(const y of [3.85,8.18])windowBay(k,l,0,y,0,2.23,2.91);
   });
   for(const y of [3.85,8.18])windowBay(k,l,-4.86*side,y,13.25,2.44,3.11);
  });
  k.group(side*32.64,0,10.15,0,0,0,()=>stairTower(k,l));
  for(const [x,z,y] of [[26,-9,21.86],[12.8,-7.6,18.23]]){
   k.box(side*x,y-3.2,z,2.66,6.4,1.65,shade);
   k.box(side*x,y,z,3.15,.61,2.18,cream);
   for(const j of [-.71,.71]){
    k.cyl(side*x+j,y+.92,z,.47,1.43,brass,8);
    k.cyl(side*x+j,y+1.56,z,.6,.32,gold,8);
   }
  }
 }
 pavilion(k,l,21.68,21.4,16.6,6.21);
 for(const x of [-8.61,8.61])for(const y of [3.85,8.1,12.7])windowBay(k,l,x,y,10.7,2.1,3.1);
 for(const x of [-5.5,0,5.5]){
  k.box(x,19.36,8.77,2.94,3.48,3,cream);
  windowBay(k,l,x,19.43,10.31,1.78,2.22);
  k.box(x,21.17,8.83,3.61,.34,3.87,gold);
  k.box(x,21.55,8.83,3.65,.65,3.9,jade,l===2?0:.31);
 }
 entrance(k,l);
 // Skylit belvedere above the central hall.
 k.cyl(0,24.41,0,4.37,3.27,glass,8,0,PI/8);
 for(let i=0;i<8;i++){
  const t=(i+.5)*PI/4;
  k.cyl(4.38*sin(t),24.61,4.38*cos(t),.32,3.56,cream,6);
 }
 k.cyl(0,26.19,0,4.89,.53,gold,8,0,PI/8);
 k.cyl(0,27,0,5.11,1.11,slate,8,0,PI/8,0,4);
 k.cyl(0,28.88,0,4,2.7,jade,8,0,PI/8,0,1.23);
 k.cyl(0,31.3,0,.35,2.42,brass,8);
 k.ball(0,30.77,0,1.04,.94,1.04,gold);
}

export const manorModels={manor};
export const manorShadows={manor:[39,19]};
export const manorItems=[{type:'manor',x:0,z:0,scale:1,yaw:0,variant:0,cull:48}];
