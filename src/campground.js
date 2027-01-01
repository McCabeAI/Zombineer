// The park was here before the settlement. Keep the entrance on the existing
// bridge road. Its drive, footpaths and individual pitches share one ground plan.
import {byLink,sites} from './region.js';
import {rng,TAU} from './valley.js';
const {sin,cos,hypot,atan2,abs}=Math;
export const parkPlaces=[];
function place(type,x,z,yaw=0,variant=0,scale=1){
 parkPlaces.push({site:'park',type,x,z,yaw,variant,scale});
}
place('lodge',-45,-4,-.11);
place('fireLookout',-41,-30,.38);

// Round the bends without cutting across a clearing. Sample the same line
// for the painted surface and the gaps left by the forest generator.
function curve(points){
 const path=[points[0]];
 for(let i=1;i<points.length;i++){
  const a=points[i-2]??points[0],b=points[i-1],c=points[i],d=points[i+1]??c;
  const n=Math.ceil(hypot(b[0]-c[0],b[1]-c[1])/1.6);
  for(let j=1;j<n;j++){
   const t=j/n,u=1-t;
   path.push(b.map((v,k)=>u*u*(1+2*t)*v+t*t*(1+2*u)*c[k]+.5*u*t*(u*(c[k]-a[k])+t*(b[k]-d[k]))));
  }
  path.push(c);
 }
 return path;
}
export const parkPaths=[],parkLinks=[];
function path(kind,width,...points){
 const line=curve(points);
 parkPaths.push({kind,width,line});
 for(let i=1;i<line.length;i++)parkLinks.push([...line[i-1],...line[i],width/2]);
}
path('drive',2.65,[-58,26],[-66,25],[-76,20],[-86,13],[-92,5],[-92,-6],[-87,-14],
 [-80,-20],[-70,-22],[-63,-19],[-59,-12],[-58,-2],[-56,6],[-48,14]);
path('walk',2.5,[-43,10],[-44,7],[-45.7,2.25]);
// One long walk to the ridge, with a shortcut back down the slope.
path('trail',1.26,[-80,-20],[-83,-27],[-81,-35],[-74,-39],[-71,-46],[-63,-51],
 [-54,-51],[-49,-56],[-38,-57],[-30,-49],[-31,-43],[-36,-39],[-35,-32],
 [-36,-25.5],[-39.4,-25.6],[-44,-24.5],[-47,-25],[-53,-20],[-59,-12]);
path('walk',1.39,[-39.4,-25.6],[-39.25,-27.23]);
path('trail',1.1,[-74,-39],[-67,-36],[-63,-31],[-56,-32],[-50,-28],[-47,-25]);
path('trail',1.38,[-39.4,-25.6],[-39,-20],[-33.3,-14],[-32,-7],[-27,-2],[-28,5],[-36,9]);
// The riverside picnic walk returns to the entrance, across the drive from the pitches.
path('trail',1.42,[-23,10],[-21,15],[-22,21],[-15,26],[-12,34],[-18,41],
 [-25,42],[-32,38],[-41,39],[-50,34],[-58,26]);
path('trail',1.1,[-43,10],[-40,18],[-34,22],[-29,21],[-22,21]);
path('trail',1.08,[-34,22],[-36,28],[-32,38]);

export const pads=[];
const rails=[];
function fence(x,z,u,v){
 const length=hypot(u-x,v-z),n=Math.round(length/1.6);
 place('fence',(x+u)/2,(z+v)/2,-atan2(v-z,u-x),n,length/(n*1.6));
 rails.push([x,z,u,v,.23]);
}
function split(...points){
 for(let i=1;i<points.length;i++)fence(...points[i-1],...points[i]);
}
// The first pair is the site centre, the second its turnoff on the loop.
// Each vehicle bay has a worn entrance and a low back rail, open on both sides.
for(const [x,z,u,v,side,finish] of [
 [-68,16,-66,25,-1,0],[-87,22,-86,13,1,2],[-100,5,-92,5,-1,1],
 [-82,-5,-92,-6,1,0],[-95,-19,-87,-14,-1,2],[-70,-13,-70,-22,-1,1],
 [-65,3,-56,6,1,0]
]){
 const angle=atan2(v-z,u-x),c=cos(angle),s=sin(angle);
 const at=(a,b)=>[x+a*c-b*s,z+a*s+b*c];
 pads.push({x,z,angle,side});
 path('bay',2.34,[u,v],at(3.3,-side*.65),at(-.55,-side*.89));
 fence(...at(-4.35,-3.45),...at(-4.35,3.45));
 fence(...at(-4.35,-3.45),...at(-1,-3.45));
 place('picnicTable',...at(-.75,side*1.97),-angle+side*.19,finish);
}
for(const [x,z,yaw,v] of [[-25,16,.28,0],[-30,17,-.18,1],[-22,26,-.45,2],[-17,32,.59,0],[-35,3,.32,0]]){
 place('picnicTable',x,z,yaw,v);
}
split([-64,28.3],[-69,28.8],[-79,25],[-82,24]);
split([-93,24],[-98,18],[-105,14],[-108,4],[-107,-6],[-103,-15]);
split([-100,-24],[-92,-29],[-86,-29]);
split([-80,-28],[-71,-29],[-61,-25],[-57,-19]);
split([-55,-11],[-55,-3],[-54,3],[-51,7]);
split([-50,8],[-47.5,7]);
split([-40.5,6.4],[-34,5.5]);
split([-38,13],[-32,13],[-26,14]);
split([-47,18],[-45,24],[-41,26]);

const {x:ox,z:oz}=sites.seam;
// A small exposed vein in a road cut. The industrial mine is still at Iron Ridge.
const ledge=[
 ['granite',-6,-2,.94,0],['granite',-3,-3,1.55,1],['granite',.6,-1.8,1.75,0],
 ['granite',4,.5,1.38,2],['granite',6.8,1.3,.8,1],['ore',3,2.8,.81,1],
 ['ore',-.8,.95,1.05,0],['ore',-4,-.1,.64,2],['granite',.3,3.6,.55,0]
];
for(const [type,x,z,scale,variant] of ledge){
 parkPlaces.push({site:'seam',type,x:ox+x,z:oz+z,yaw:-.32,variant,scale});
}
const tables=parkPlaces.filter(p=>p.type==='picnicTable');
export function parkClearance(x,z,r){
 if(abs(x-ox)<10+r&&abs(z-oz)<8+r)return true;
 if(x>r-9||x<-110-r||z<-60-r||z>45+r)return false;
 if(abs(x+45)<9.65+r&&z>-11.6-r&&z<5.5+r)return true;
 if(abs(x+41)<5+r&&z>-35-r&&z<-22+r)return true;
 for(const p of pads){
  const a=x-p.x,b=z-p.z,c=cos(p.angle),s=sin(p.angle);
  if(abs(a*c+b*s)<4.53+r&&abs(b*c-a*s)<3.76+r)return true;
 }
 for(const p of tables)if(hypot(x-p.x,z-p.z)<2.05+r)return true;
 return byLink(x,z,rails,r+.12)||byLink(x,z,parkLinks,r+.22);
}
function patch(g,x,z,a,b,angle,color){
 g.fillStyle=color;g.beginPath();g.ellipse(x,z,a,b,angle,0,TAU);g.fill();
}
function stroke(g,color,width){
 g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
export function paintPark(g,{x0,x1,z0,z1},s){
 if(s<.28)return;
 if(x0<ox+10&&x1>ox-10&&z0<oz+8&&z1>oz-8){
  for(const [,x,z,k] of ledge)patch(g,ox+x,oz+z,3*k,2.25*k,.35,'#97755487');
 }
 if(x0>-8||x1<-112||z0>46||z1<-61)return;
 g.save();
 g.lineJoin=g.lineCap='round';
 patch(g,-45,-2,11,8.3,.09,'#a5895490');
 patch(g,-41,-30,5.65,5.65,0,'#ad8f54a8');
 for(const {x,z,angle} of pads){
  g.save();g.translate(x,z);g.rotate(angle);
  patch(g,0,0,5.65,4.73,0,'#ac935561');
  g.beginPath();g.moveTo(-4,-3.31);g.lineTo(2.4,-3.5);g.lineTo(4,-1.52);
  g.lineTo(3.68,1.97);g.lineTo(2.12,3.42);g.lineTo(-3.81,3.2);g.closePath();
  stroke(g,'#bc985997',1.12);g.fillStyle='#d5ad73';g.fill();
  patch(g,-.63,.33,3.13,2.62,-.42,'#edce918c');
  g.restore();
 }
 for(const p of tables){
  patch(g,p.x,p.z,2.35,1.65,-p.yaw,'#bf9a565a');
  patch(g,p.x,p.z,1.68,1.28,-p.yaw,'#ebc48456');
 }
 const rand=rng(3707);
 for(const {kind,width,line} of parkPaths){
  const foot=kind==='trail',drive=kind==='drive';
  g.beginPath();
  for(const [i,[x,z]] of line.entries())g[i?'lineTo':'moveTo'](x,z);
  stroke(g,foot?'#9972385f':'#9578417a',width+.39);
  stroke(g,foot?'#dfbb7f':drive?'#d4a570':'#e1b578',width);
  stroke(g,foot?'#ffe7a85c':drive?'#b09456be':'#ebc483',width*.37);
  if(s>2)for(const [j,[x,z]] of line.entries()){
   const [a,b]=line[Math.max(0,j-1)], [u,v]=line[Math.min(line.length-1,j+1)];
   const t=atan2(v-b,u-a);
   for(const side of [-1,1]){
    const d=side*width*(.48+.13*rand());
    patch(g,x-sin(t)*d,z+cos(t)*d,.35+rand()*.6,.09+rand()*.23,t,'#8b994760');
   }
   if(drive||kind==='bay')patch(g,x,z,.4+rand()*.47,.11+rand()*.18,t,'#8795426a');
   for(let i=0;i<6;i++){
    const a=rand()*TAU,d=(.28+rand()*.38)*width;
    patch(g,x+cos(a)*d,z+sin(a)*d,.03+.096*rand(),.044,a,i%2?'#885f3f52':'#ffedac94');
   }
  }
 }
 g.restore();
}
