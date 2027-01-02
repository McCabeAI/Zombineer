import {townhouse,highrise} from './urban-art.js';
import {car,lamp,bench,litter} from './urban-props.js';
import {storefront} from './downtown.js';
import {residence} from './neighborhood.js';
import {green} from './green.js';
import {district} from './districts.js';
import {rng} from './valley.js';

export const urbanModels={townhouse,highrise,car,lamp,bench,litter,residence,green,storefront};
export function urbanPlaces(id){return district(id).items}
const {abs,PI,cos,sin}=Math;

// Stops between layers, so that a large city can be painted over a few frames.
export function* streetSteps(g,city,id){
 const {roads,common,lots,crossings}=district(id);
 const t=g.getTransform(),ppm=abs(t.a);
 const xMin=-t.e/t.a,xMax=xMin+g.canvas.width/t.a;
 const zMin=-t.f/t.d,zMax=zMin+g.canvas.height/t.d;
 const visible=(x,z,r)=>x+r>xMin&&x-r<xMax&&z+r>zMin&&z-r<zMax;
 function rect(x,z,w,h,c,r=0){
  g.fillStyle=c;
  if(!r)g.fillRect(x,z,w,h);
  else {g.beginPath();g.roundRect(x,z,w,h,r);g.fill()}
 }
 function line(w,c){g.strokeStyle=c;g.lineWidth=w;g.stroke()}
 function oval(x,z,w,h,c){
  g.fillStyle=c;g.beginPath();g.ellipse(x,z,w,h,0,0,PI*2);g.fill();
 }
 g.save();g.lineCap='round';g.lineJoin='round';
 // Pavement is confined to the commercial blocks and fades out between them.
 for(const {x,z,w,d,yaw,type} of lots){
  if(type==='residence'||!visible(x,z,14))continue;
  const base=type==='highrise';
  if(base||Math.hypot(x,z)<(city?93:39)){
   g.save();g.translate(x,z);g.rotate(-yaw);
   rect(-w-1.44,-d-2.2,w*2+2.88,d*2+3.42,base?'#979184':'#b3a78a',1.4);
   g.restore();
  }
 }
 yield;
 // Each private yard ends in the surrounding vegetation. Front steps
 // and driveways run to the same curb used for setting out the house.
 for(const lot of lots){
  const {x,z,yaw,w,d,type,variant,foot,seed}=lot;
  if(!visible(x,z,15))continue;
  const rand=rng(seed);
  g.save();g.translate(x,z);g.rotate(-yaw);
  if(type==='residence'){
   oval(0,0,w+2.1,d+2.3,['#87a15773','#a8b26666','#82954f63'][seed%3]);
   const drive=variant===2;
   rect(drive?-3.19:-.52,d-2,drive?3.4:1.05,foot-d+2.52,drive?'#c2b69c':'#decaa4',.12);
   if(drive)rect(-.4,d-.6,3,.89,'#decaa4');
   if(variant===1)for(const i of [-1,1])rect(1.58*i-.44,d-1,.88,foot-d+1.23,'#dbc5a1');
   if(seed%3!==0){
    const sign=drive?1:seed%2?1:-1;
    for(let i=0;i<6;i++){
     const size=.29+rand()*.21;
     oval((w+.44)*sign,-d+1.3*i,size+.13,size+.15,'#556332');
     oval((w+.51)*sign-.1,-d+1.3*i-.11,size,size,'#79933e');
    }
   }
  }else{
   rect(-w-.34,-d-.54,w*2+.68,foot+d+.76,type==='highrise'?'#9c9c8c':'#b8ad91',.7);
   rect(-w-.3,d-.88,2*w+.6,foot-d+1.63,'#d9ceaf',.2);
  }
  g.restore();
 }
 yield;
 const {x:cx,z:cz,w:rw,d:rd}=common;
 if(visible(cx,cz,25)){
  g.save();g.translate(cx,cz);
  oval(0,0,rw+.6,rd+.7,'#827a59');
  oval(0,0,rw+.25,rd+.42,'#e4ce9c');
  oval(0,0,rw-1,rd-1,city?'#8b9f68':'#a1b761');
  rect(-rw-7,-.87,2*rw+14,1.74,'#ddc79d',.45);
  rect(-1,-rd-8,2,rd*2+17,'#e4d3ac',.35);
  oval(0,0,6.69,6.69,'#a38860');
  oval(0,0,6.46,6.46,'#ebd6a8');
  for(let i=0;i<28;i++){
    const a=i*PI/14;
    g.beginPath();g.moveTo(4.6*cos(a),4.6*sin(a));g.lineTo(6.5*cos(a),6.5*sin(a));
    line(.073,'#bf986e');
  }
  g.restore();
 }
 const paths=roads.filter(road=>road.path.some(([x,z])=>visible(x,z,15)));
 function trace({path}){
  g.lineCap='round';
  g.beginPath();g.moveTo(...path[0]);
  for(let i=1;i<path.length;i++)g.lineTo(...path[i]);
 }
 // Narrow the main streets into the regional roads. Sidewalks finish
 // independently of the driving surface, leaving the route open.
 yield;
 const exits=[];
 for(const {kind,path,r,walk} of paths)if(kind==='main'){
  for(const [x,z] of [path[0],path.at(-1)]){
   if(id==='mill'&&x<0)continue;
   if(!visible(x,z,30))continue;
   const eastWest=abs(x)>abs(z);
   const angle=eastWest?(x>0?0:PI):(z>0?PI/2:-PI/2);
   exits.push({x,z,r,walk,angle,to:city&&eastWest?3.56:2.86});
  }
 }
 // Paint the entire pavement network before any asphalt. This keeps the
 // shoulders and walks continuous at junctions without a rectangular base.
 for(const road of paths){
  trace(road);
  line((road.r+road.walk)*2+.46,'#796e4dbf');
  line((road.r+road.walk)*2,road.kind==='lane'?'#c7b993':'#dbcfac');
  if(ppm>4){
   g.setLineDash([.042,1.62]);line((road.r+road.walk)*2-.08,'#7c735a30');g.setLineDash([]);
  }
 }
 yield;
 for(const road of paths){
  trace(road);line(road.r*2+.39,'#545444');
 }
 for(const road of paths){
  trace(road);line(road.r*2,city?'#697176':'#82817a');
 }
 yield;
 for(const road of paths){
  if(road.kind==='lane')continue;
  trace(road);g.setLineDash(road.kind==='main'?[3.2,3.6]:[1.66,3.4]);
  line(road.kind==='main'?.18:.124,road.kind==='main'?'#ffd97b':'#f8edc480');
  g.setLineDash([]);
  if(ppm<2)continue;
  for(let pos=2.1;pos<road.length;pos+=3.74){
   const {x,z,angle}=road.sample(pos);
   if(!visible(x,z,10))continue;
   g.save();g.translate(x,z);g.rotate(angle);
   for(const side of [-1,1])rect(-1.86,side*(road.r-.38),3.72,.108,'#e9e6ceaa');
   if(ppm>3.5){
    const r=rng(Math.floor(pos*503));
    for(let j=0;j<12;j++)rect(r()*3-1.5,(r()-.5)*road.r*1.9,.06+r()*.11,.08+r()*.2,j%2?'#383b362a':'#d7ce9f26');
    if(r()<.21)rect(-.23,road.r*.32,1.04,.65,'#4b4a4280',.1);
   }
   g.restore();
  }
 }
 yield;
 for(const {x,z,r,walk,angle,to} of exits){
  g.save();g.translate(x,z);g.rotate(angle);
  function taper(a,b,len,col){
   g.beginPath();g.moveTo(-1,-a);g.lineTo(len,-b);g.lineTo(len,b);
   g.lineTo(-1,a);g.closePath();g.fillStyle=col;g.fill();
  }
  taper(r+walk,to+.46,15,'#b5a889');
  taper(r+.13,to+.16,19,'#525347');
  taper(r,to,19,city?'#697176':'#82817a');
  for(let i=1;i<19;i+=6.8)rect(i,-.09,3.15,.18,'#f5d17f');
  g.restore();
 }
 for(const {x,z,angle,road,other} of crossings){
  if(!visible(x,z,12))continue;
  oval(x,z,Math.min(road.r,other.r)+.35,Math.min(road.r,other.r)+.35,city?'#697176':'#82817a');
  if(ppm<1.2)continue;
  if(road.kind==='lane'&&other.kind==='lane')continue;
  const major=road.kind==='lane'?other:road,minor=major===road?other:road;
  let near=major===road?angle:null,best=Infinity;
  if(near===null)for(let i=1;i<major.path.length;i++){
   const [a,b]=major.path[i-1],[u,v]=major.path[i];
   const d=(x-u)**2+(z-v)**2;
   if(d<best){best=d;near=Math.atan2(v-b,u-a)}
  }
  g.save();g.translate(x,z);g.rotate(near);
  for(const side of [-1,1]){
   const a=minor.r+2.7;
   for(let j=.69-major.r;j<major.r-.39;j+=.69)
    rect(side*a-.73,j,1.47,.34,'#fff1c8bd');
   rect(side*(a+1.24),side===1?.22:.45-major.r,.16,major.r-.77,'#f9e9c7bd');
  }
  g.restore();
 }
 g.restore();
}
