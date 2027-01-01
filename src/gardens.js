// Local coordinates in metres. The irrigated ground and the boundary
// used to exclude wild vegetation share a single irregular outline.
import {swatch} from './landscape.js';
import {curve} from './streets.js';
import {rng} from './valley.js';
import {tree} from './grove.js';
import {bandstand} from './green.js';

const {PI,sin,cos,abs,hypot}=Math, tau=PI*2;
const shell=a=>1+.028*sin(5*a+.3)+.024*cos(7*a-.4)+.012*sin(13*a)+.009*cos(17*a);
const length=(u,v)=>(abs(u)**3.5+abs(v)**3.5)**(1/3.5);
export function lawn(x,z,pad=0){
 const a=x/199,b=(z+66)/199;
 return length(a,b)<shell(Math.atan2(b,a))+pad/199;
}
const border=Array.from({length:160},(_,i)=>{
 const t=i*tau/160,x=cos(t),z=sin(t),r=199*shell(t)/length(x,z);
 return [x*r,z*r-66];
});
const loop=curve([[0,-129],[-27,-131],[-56,-153],[-65,-189],[-45,-216],
 [-17,-227],[0,-226],[34,-219],[49,-202],[60,-176],[50,-148],[26,-133],[0,-129]]);
const avenues=[loop,[[0,-226],[0,-129],[1,-105]],
 curve([[-56,-153],[-74,-156],[-93,-158],[-113,-158]]),
 curve([[60,-176],[73,-174],[88,-165]]),
 [[26,-133],[43,-111]],
 [[-27,-131],[-32,-111]],[[49,-202],[74,-184]],
 curve([[-45,-216],[-68,-210],[-81,-188],[-93,-158]])];
const paths=avenues.flatMap(a=>a.slice(1).map((p,i)=>[...a[i],...p,2.05]));
const pond=curve([[-1,-196],[14,-202],[28,-194],[32,-183],[42,-173],[41,-161],
 [30,-153],[14,-154],[-1,-164],[-19,-162],[-36,-169],[-46,-184],[-43,-196],[-32,-206],[-15,-204],[-1,-196]]);
const parterre=[[90,-150],[129,-150],[91,-136],[128,-136]];
const roseBeds=[[-139,-156],[-90,-150],[-58,-137],[-82,-226],[62,-220],[20,-120],[-21,-119]];
const inBed=(x,z,[a,b])=>abs(x-a)<8&&abs(z-b)<6;
function planted(x,z,r){
 if((x/50)**2+((z+181)/33)**2<1.12||abs(x)<6&&z< -112)return true;
 if(parterre.some(p=>inBed(x,z,p))||roseBeds.some(p=>inBed(x,z,p)))return true;
 if(x>77&&x<143&&z> -170&&z< -120)return true;
 if(x< -72&&x> -155&&z< -134&&z> -220)return true;
 return paths.some(([a,b,c,d,w])=>{
  const u=c-a,v=d-b,t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)));
  return hypot(x-a-t*u,z-b-t*v)<w+r;
 });
}

function spring(k,l){
 const n=l===2?16:32;
 for(const [y,r,h,c] of [[.18,4.2,.36,'#c59e74'],[.48,3.94,.32,'#fff0bf'],[.66,3.57,.09,'#35c9ce'],
 [1.27,.67,1.3,'#f8d599'],[2,2.16,.38,'#ffeab4'],[2.22,1.94,.1,'#46d6de'],
 [2.75,.51,1.08,'#d29840'],[3.41,1.16,.34,'#fff1b9'],[3.63,.97,.12,'#36b2bc']])k.cyl(0,y,0,r,h,c,n);
 k.ball(0,4,0,.41,.44,.41,'#f5b740');
 for(let i=0;i<8;i++){
  const a=i*PI/4,point=(r,h)=>[r*sin(a),h,r*cos(a)];
  for(const [u,v,y,z] of [[.92,1.34,3.68,2.26],[1.95,2.81,2.24,.7]]){
   const mid=point((u+v)*.55,y-.22);
   k.rod(point(u,y),mid,.115,'#d7fcf9',5);
   k.rod(mid,point(v,z),.1,'#89e4f5',5);
   if(l<2)k.ball(...point(v,z),.33,.06,.32,'#edffff');
  }
 }
}
function gardenBridge(k,l){
 const brass='#c78129',cream='#ffedc2',n=l===2?12:24;
 const rise=t=>3.55*(1-t*t)+.22;
 for(let i=0;i<n;i++){
  const t=2*i/n-1,u=t+2/n;
  const p=(x,h,r)=>[x,rise(r)+h,18*r];
  k.beam(p(0,0,t),p(0,0,u),5.7,.49,'#d9aa76');
  for(const s of [-1,1]){
   const x=s*2.66;
   k.beam(p(x,-.23,t),p(x,-.23,u),.58,.82,cream);
   k.beam(p(x,1.57,t),p(x,1.57,u),.31,.28,brass);
   if(l!==2)k.beam(p(x,.61,t),p(x,.61,u),.16,.17,cream);
   const post=r=>{
    k.cyl(...p(x,.84,r),.23,1.71,cream,7);
    if(l<2)k.ball(...p(x,1.8,r),.29,.3,.29,brass);
   };
   post(t);if(i===n-1)post(1);
  }
 }
}
function cypress(k,l,v){
 k.cyl(0,1,0,.26,2,'#926039',6);
 k.ball(0,3.66,0,1.46,3.03,1.46,v?'#387c48':'#246e50',l?6:10);
 k.ball(0,5.58,0,1.12,2.57,1.12,v?'#5d9f44':'#429759',l?6:10);
}
// Alternate broad leafy canopies and pink blossom along the outer drives.
function lime(k,l,v){
 if(v<2){tree(k,l,v);return}
 k.cyl(0,1.4,0,.3,2.8,'#884938',6);
 for(let i=0;i<5;i++){
  const a=tau*i/5;
  k.ball(1.08*sin(a),3.24+.44*(i%2),1.08*cos(a),1.42,1.37,1.37,
   ['#dd6d7a','#ff95a0','#ffb1a0'][i%3],l?6:9);
 }
 k.ball(0,4.56,0,1.64,1.42,1.64,'#ffbfaf',l?7:10);
}
export const gardenModels={spring,gardenBridge,cypress,lime,rotunda:bandstand};
export const gardenSizes={spring:[4.25,4.25],gardenBridge:[3.1,18.4],cypress:[1.54,1.54],lime:[2.65,2.65],rotunda:[4.4,4.5]};
export function plantTrees(put){
 const rand=rng(24608);
 for(const side of [-1,1]){
  for(let i=0;i<6;i++)put('cypress',110+side*9,-163+7*i,i%2,1.06);
  for(const dz of [-163,-153])put('cypress',-112+side*10,dz,0,1);
  for(let i=0;i<5;i++)put('cypress',side*6,-155+9*i,i%2,1.06);
 }
 for(const i of [1,3,5,7,9,11]){
  const t=tau*i/12;
  const x=70*cos(t),z=-180+58*sin(t);
  if(!planted(x,z,3.1))put('lime',x,z,i%3,1.9);
 }
 for(const side of [-1,1]){
  for(let i=0;i<4;i++){
   put('lime',side*(14+i*10),-239+2*i,i===1?2:1,1.74);
   put('lime',side*(17+i*10),-137-3*i,i===2?2:1,1.42);
  }
  for(let i=0;i<4;i++)put('lime',side*(155+i*9),-10,1,1.46);
 }
 // Break up the edge of the lawns and avoid growing through the houses.
 for(let i=0;i<100;i++){
  const [x,z]=border[Math.floor(i*border.length/100)];
  const r=.89+.09*rand();
  if(rand()>.12)put('lime',x*r,(z+66)*r-66,i%9===0?2:i%2,1.56+.94*rand());
 }
 for(let i=0;i<620;i++){
  const x=rand()*376-188,z=rand()*364-245;
  const s=1.2+rand()*(z< -112?1.14:.54);
  if(!lawn(x,z,-6)||planted(x,z,s*2.66))continue;
  if(z> -109&&z< -38&&x> -26&&x<122)continue;
  if(z>0&&z<40&&abs(x)<24)continue;
  if(z< -110||rand()<.64)put('lime',x,z,i%8===3?2:i%2,s);
 }
}

let turf;
export function paintGardens(g){
 const path=pts=>{g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)g.lineTo(...pts[i])};
 const line=(w,color)=>{g.lineWidth=w;g.strokeStyle=color;g.stroke()};
 const oval=(x,z,w,d,c)=>{g.beginPath();g.ellipse(x,z,w,d,0,0,tau);g.fillStyle=c;g.fill()};
 const grass=g.createPattern(turf??=swatch('#64ae48','#c6ea7b','#316a43',true),'repeat');
 grass.setTransform(new DOMMatrix().scale(.036));
 g.save();
 path(border);g.closePath();
 for(const [w,c] of [[29,'#98a24f38'],[17,'#98b64c70'],[9,'#8cb54ec0'],[4,'#81ae48']])line(w,c);
 g.fillStyle=grass;g.fill();g.clip();
 g.rotate(-.32);
 for(let i=-320;i<340;i+=16){
  g.fillStyle='#e0fc8126';g.fillRect(i,-365,8,610);
 }
 g.restore();
 // Light stone walks encircle the pond, lined by narrow planted borders.
 for(const [w,c] of [[5,'#447540'],[4.4,'#c89959'],[3.55,'#f4d8a0']])
  for(const a of avenues){path(a);line(w,c)}
 oval(0,-226,13,11,'#dfb879');oval(0,-226,11.8,10.2,'#ffe1a5');
 for(const [x,z] of [[0,-129],[-56,-153],[49,-202],[60,-176]]){
  oval(x,z,5.4,5.4,'#dfb879');oval(x,z,4.5,4.5,'#ffe1a5');
 }
 path(pond);g.closePath();
 for(const [w,c] of [[5.8,'#4c8937'],[3.9,'#ffdf9b'],[2.3,'#85e2cd']])line(w,c);
 const blue=g.createLinearGradient(0,-205,0,-155);
 blue.addColorStop(0,'#19799d');blue.addColorStop(1,'#47cfc6');
 g.fillStyle=blue;g.fill();g.save();g.clip();
 const rand=rng(2239);
 for(let i=0;i<105;i++){
  const x=rand()*95-48,z=rand()*55-207;
  path([[x,z],[x+rand()*3+.5,z-.12]]);line(.24,'#c7fff980');
 }
 g.restore();
 for(const [x,z] of parterre){
  g.save();g.translate(x,z);g.rotate(.09);
  for(const [w,c] of [[14,'#286b37'],[11.5,'#5d993b'],[9,'#e87979'],[6.6,'#ffd69b'],[4.5,'#4e933a']]){
   g.beginPath();g.roundRect(-w/2,-w*.414,w,w*.828,w*.17);g.fillStyle=c;g.fill();
  }
  g.restore();
 }
 for(const [x,z] of roseBeds){
  oval(x,z,7.4,3.8,'#32753a');oval(x,z,6.9,3.12,'#fbd994');
  for(let i=0;i<36;i++){
   const a=i*tau/36;
   oval(x+5.91*cos(a),z+2.33*sin(a),.9,.73,i%2?'#c53853':'#ff746c');
   oval(x+5.91*cos(a)-.18,z+2.33*sin(a)-.12,.37,.34,i%2?'#f99080':'#ffd7af');
  }
  oval(x,z,4.23,1.6,'#72ab45');
 }
}
