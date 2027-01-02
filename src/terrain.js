import {paintWrecks} from './wreck-marks.js';
import {paintPark} from './campground.js';
import {scenery} from './scenery.js';
import {paintScars} from './decay.js';
import {sheet,swatch} from './landscape.js';
import {biome,reliefCanvas} from './relief.js';
import {paintPortCrossings} from './dockside.js';
import {riverBridges} from './river-bridges.js';
import {south as southern,tracks,crossing,channel,bank,coast,lakes,lakeEdge,spans,groundRoads,extent,settlements,sites} from './region.js';
import {rng,TAU,tradeTracks} from './valley.js';
import {streetSteps} from './urban.js';
import {paintBackroads} from './backroads.js';
import {byways,paintLandmarks} from './landmarks.js';
import {canopySteps} from './canopy.js';
const {sin,cos,max,min,abs,floor,ceil}=Math;
const {west,east,north,south}=extent;
const overlap=(x,z,X,Z,box,r)=>min(x,X)<box.x1+r&&max(x,X)>box.x0-r&&min(z,Z)<box.z1+r&&max(z,Z)>box.z0-r;
const caches=new Map();
// Close up, a bridge carries its own road, so none is painted on the bed below.
const decks=[...riverBridges,...spans.map(p=>({...p,length:p.count*8}))];
function offDecks(g,box){
 g.beginPath();g.rect(box.x0-20,box.z0-20,box.x1-box.x0+40,box.z1-box.z0+40);
 for(const {x,z,yaw,length} of decks){
  g.save();g.translate(x,z);g.rotate(-yaw);g.rect(4-length/2,-5,length-8,10);g.restore();
 }
 g.clip('evenodd');
}
const scars=scenery.filter(p=>!p.site&&p.variant>=16&&['cottage','highrise','residence','townhouse','barn','market','storefront'].includes(p.type));
function pattern(g,key,color){
 if(!caches.has(key))caches.set(key,swatch(...color));
 const p=g.createPattern(caches.get(key),'repeat');p.setTransform(new DOMMatrix().scale(.032));return p;
}
const colors={grassland:['#96b549','#e0dc71','#426829',true],forest:['#728f41','#d8cb5f','#35512b',true],
 desert:['#e1ad64','#ffe2a3','#a5714a'],mountain:['#948972','#dccaae','#534a44'],valley:['#96b549','#e0dc71','#426829',true]};
function water(g,box,s,fill){
 const {x0,x1,z0,z1}=box;
 function edge(width,base,inner,shallows=false){
  g.lineWidth=width*2;g.strokeStyle=base;g.stroke();
  // Beaches extend onto dry land. Keep shallow water on the wet side
  // of the same line used to place trees and rocks.
  if(shallows){
   g.fillStyle=fill;g.fill();
   g.save();g.clip();g.lineWidth=width*1.39;g.strokeStyle=inner;g.stroke();g.restore();
  }else{
   g.lineWidth=width*1.39;g.strokeStyle=inner;g.stroke();
   g.fillStyle=fill;g.fill();
  }
  g.lineWidth=max(.07,min(width*.4,.85/s));g.strokeStyle='#c9f4dbbb';g.stroke();
 }
 const f=1/s,step=max(.35,2.1*f);
 const from=max(north-50,floor(z0/step)*step-2*step),to=min(south+50,z1+3*step);
 if(x1>47200){
   g.beginPath();g.moveTo(east+500,from);
   for(let z=from;z<=to;z+=step)g.lineTo(coast(z),z);
   g.lineTo(east+500,to);g.closePath();edge(max(12,3.2*f),'#f4d998','#66beac',true);
 }
 const visible=[];
 for(const l of lakes){
   if(!overlap(l.x-l.w*1.34,l.z-l.h*1.34,l.x+l.w*1.34,l.z+l.h*1.34,box,52))continue;
   visible.push(l);
   g.beginPath();const n=max(310,min(4096,ceil(s*1200)));
   for(let i=0;i<n;i++)g.lineTo(...lakeEdge(l,i*TAU/n));
   g.closePath();edge(max(3.5,2.6*f),'#d4c97a','#75cba6',true);
 }
 if(x1< -3000||x0>max(z0< -27700?16000:4300,(z1-5000)*.78+2700+max(0,z1-40000)*.6))return;
 const start=from,end=min(to,76200);
 if(end<=start)return;
 // A river entering a lake cuts through the beach. Clip the two banks
 // outside open water, then join the water surfaces with an unbroken fill.
 if(visible.length){
  g.save();g.beginPath();g.rect(x0-5,z0-5,x1-x0+10,z1-z0+10);
  for(const l of visible){
   const n=max(310,min(4096,ceil(s*1200)));
   g.moveTo(...lakeEdge(l,0));
   for(let i=1;i<n;i++)g.lineTo(...lakeEdge(l,i*TAU/n));
   g.closePath();
  }
  g.clip('evenodd');
 }
 const n=ceil((end-start)/step);
 g.beginPath();
 for(const dir of [1,-1])for(let i=0;i<=n;i++){
   const z=start+(end-start)*(dir>0?i:n-i)/n;
   g.lineTo(channel(z)+dir*(max(bank(z),1.65*f)+.086*sin(z*3.21)+.042*sin(z*23)),z);
 }
 g.closePath();edge(max(.37,1.4*f),'#ab9357','#6bc2a1');
 if(visible.length){g.restore();g.fillStyle=fill;g.fill()}
 if(s>4){
  g.lineWidth=.06;g.strokeStyle='#caffff87';g.beginPath();
  for(let j=floor(start);j<end;j++){
   for(let i=0;i<4;i++){
    const z=j+i*.244,x=channel(z)+.75*bank(z)*sin(j+13*i);
    g.moveTo(x,z);g.lineTo(x+.17+i*.12,z-.04);
   }
  }
  g.stroke();
 }
}
function line(g,w,c){g.lineWidth=w;g.strokeStyle=c;g.stroke()}
function highways(g,box,s){
 const f=1/s;
 g.save();g.lineCap='round';g.lineJoin='round';
 if(s>=.6)offDecks(g,box);
 for(let i=tracks.length-1;i>=0;i--){
  const road=tracks[i],trunk=i===0,trail=i===5||i===6;
  if(road===southern.crest&&s>=.13)continue; // elevated deck and apron already rendered
  g.beginPath();let valid=false,pen=false;
  for(let j=1;j<road.length;j++){
   const [x,z]=road[j-1],[u,v]=road[j];
   if(!overlap(x,z,u,v,box,9+f*5)){pen=false;continue}
   if(!pen)g.moveTo(x,z);
   g.lineTo(u,v);pen=valid=true;
  }
  if(!valid)continue;
  const w=trunk?7.12:trail?2.48:5.72;
  if(s<.6){
   const thickness=max(w,(trunk?4.3:1.75)*f);
   line(g,thickness+max(1.55*f,1),trunk?'#423e2d':'#4c4933b8');
   line(g,thickness,trunk?'#ffd364':'#fce7ac');
   if(trunk)line(g,.88*f,'#fff3ba');
  }else{
   line(g,w+1.05,'#b3a065');line(g,w+.26,'#756747');
   line(g,w,trail?'#d7a66a':'#797e76');
   if(!trail){
    g.setLineDash([3.1,3.9]);line(g,.16,'#efd17f');g.setLineDash([]);
   }
  }
 }
 g.restore();
}
// All the streets of a town on one small picture, for a view that moves too
// fast to paint them one by one.
const SHEET=1.5,towns=new Map(),half=city=>city?[280,236]:[184,168];
function* townSteps(p){
 const city=p.kind==='city',[a,b]=half(city),c=sheet(2*a*SHEET,2*b*SHEET),g=c.getContext('2d',{willReadFrequently:true});
 g.setTransform(SHEET,0,0,SHEET,a*SHEET,b*SHEET);
 for(const _ of streetSteps(g,city,p.id)){g.getImageData(0,0,1,1);yield}
 g.getImageData(0,0,1,1);towns.set(p.id,c);if(towns.size>3)towns.delete(towns.keys().next().value);return c;
}
// Makes that picture for a town in a view. False once there is nothing to do.
let town=null;
export function townAhead(box,until){
 if(!town){
  const p=settlements.find(p=>p.kind!=='village'&&!towns.has(p.id)&&overlap(p.x-90,p.z-90,p.x+90,p.z+90,box,0));
  if(!p)return false;town=townSteps(p);
 }
 while(performance.now()<until)if(town.next().done){town=null;break}
 return true;
}
function* lanes(g,box,s,dirt,quick){
 if(s<.055)return;
 g.lineCap='round';
 for(const [x,z,u,v,r] of groundRoads){
  if(!overlap(x,z,u,v,box,5))continue;
  g.beginPath();g.moveTo(x,z);g.lineTo(u,v);
  line(g,max(.83/s,2*r+.14),'#987c5096');line(g,max(.69/s,2*r),dirt);
 }
 for(const p of settlements){
  const city=p.kind==='city',a=city?266:p.kind==='town'?170:89,b=city?222:p.kind==='town'?154:89;
  if(!overlap(p.x-a,p.z-b,p.x+a,p.z+b,box,5))continue;
  yield;g.save();
  if(p.kind==='village'){
   g.translate(p.x,p.z);g.rotate(-(p.yaw||0));g.translate(-91,60);
   tradeTracks(g,'#784b27');
  }else{
   g.translate(p.x,p.z);const t=quick&&abs(g.getTransform().a)<SHEET*1.7&&towns.get(p.id);
   if(t){const [a,b]=half(city);g.drawImage(t,-a,-b,2*a,2*b)}else yield* streetSteps(g,city,p.id);
  }
  g.restore();
 }
}
export function painter(g){
 const patterns=new Map();
 function pat(k,c){if(!patterns.has(k))patterns.set(k,pattern(g,k,c));return patterns.get(k)}
 const steps=function*(box,s,overview=false,rush=Infinity){
  const {x0,x1,z0,z1}=box, w=x1-x0,h=z1-z0;
  g.save();
  g.fillStyle='#244449';g.fillRect(x0-1,z0-1,w+2,h+2);
  g.beginPath();g.rect(west,north,east-west,south-north);g.clip();
  if(overview||s<2){
   const relief=reliefCanvas(),rx=relief.width/(east-west),rz=relief.height/(south-north);
   const x=max(west,x0-320),z=max(north,z0-380),dx=min(east,x1+320)-x,dz=min(south,z1+380)-z;
   if(dx>0&&dz>0)g.drawImage(relief,(x-west)*rx,(z-north)*rz,dx*rx,dz*rz,x,z,dx,dz);
  }
  yield;
  if(s>.115){
   let k=biome((x0+x1)/2,(z0+z1)/2);
   if(k==='valley')k='grassland';
   g.globalAlpha=min(1,(s-.115)*1.5);
   g.fillStyle=pat(k,colors[k]);g.fillRect(x0,z0,w,h);g.globalAlpha=1;
  }
  if(overview){g.globalAlpha=+overview;yield* canopySteps(g,x0,x1,z0,z1,s,rush);g.globalAlpha=1}
  yield;
  let blue;
  if(s>.54)blue=pat('water',['#339fb1','#81f5e6','#17678c']);
  else{
   blue=g.createLinearGradient(37500,0,68000,0);
   for(const [stop,c] of [[0,'#369da9'],[.38,'#48b0b1'],[.67,'#22879d'],[1,'#195e86']])blue.addColorStop(stop,c);
  }
  g.lineJoin='round';water(g,box,s,blue);
  yield;
  paintBackroads(g,box,s,byways.roads);
  yield;
  paintLandmarks(g,box,s);
  yield;
  highways(g,box,s);
  paintPortCrossings(g,box,s,...crossing.at(-1));
  yield;
  const quick=rush<Infinity;
  if(s>.055)yield* lanes(g,box,s,s>=1?pat('dirt',['#dbab6c','#ffe1a8','#90603b']):'#dfba77',quick);
  yield;
  paintPark(g,box,s);
  yield;
  // Cracks and skid marks are not missed while everything moves.
  if(!quick){paintScars(g,scars,box,s);yield;paintWrecks(g,box,s)}
  g.restore();
 };
 const draw=(...view)=>{for(const _ of steps(...view));};
 // The same a little at a time. It stops between layers, never inside one.
 draw.steps=steps;return draw;
}
