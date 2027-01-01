import {miles} from './units.js';
import {countySites,sites,landings,along,crossing,walkingDay,coast,extent} from './region.js';
import {landmarks,temporarySites} from './landmarks.js';
import {district} from './districts.js';
import {pitchAt} from './camera.js';
import {rng} from './valley.js';
const {min,max,abs,round,floor,PI}=Math;
const amber='#ffc957',paper='#fff3cc',ink='#153133';
const blocks={};
const localSites=[...landmarks,sites.seam];
const areaPins=temporarySites.filter(p=>!p.menuOnly&&p.kind!=='cabin');
const lakePins=temporarySites.filter(p=>p.kind==='cabin');
const hill=temporarySites.find(p=>p.id==='hill');
const towns=[...landings,...countySites];
const localPins=[...towns,sites.brook];
for(let p of localPins){
 const r=rng(p.x+1972),city=p.kind==='city',town=p.kind==='town';
 const a=p.kind==='village'?2:1;
 blocks[p.id]=[];
 if(city||town){
  // The symbol follows the actual street plan and the downtown height profile.
  const step=city?6.7:6.1;
  for(const lot of district(p.id).lots){
   const u=lot.x/step,v=lot.z*.81/step;
   if(blocks[p.id].some(([i,j])=>(i*5.5-u)**2+(j*4.4-v)**2<15))continue;
   const height=lot.type==='highrise'?11+(lot.variant===1?7:2)*lot.scale:
    lot.type==='townhouse'?6:lot.type==='storefront'?5:3;
   blocks[p.id].push([u/5.5,v/4.4,height,lot.variant%4]);
  }
  blocks[p.id].sort((a,b)=>a[1]-b[1]);continue;
 }
 for(let j=-a;j<=a;j++)for(let i=-a;i<=a;i++){
  if(!i||!j||i*i+j*j>(a+.85)**2||r()<.08)continue;
  blocks[p.id].push([i,j,2+floor(r()*4),floor(r()*4)]);
 }
}
// At regional scale settlements are symbols. At street scale their actual
// buildings and roads occupy the same coordinates as their pin.
function skyline(g,p,x,y,scale){
 const city=p.kind==='city';
 const palette=city?['#2d595d','#a75534','#596472','#986440']:['#9f5032','#b6633f','#6b725a','#875332'];
 g.save();g.translate(round(x),round(y));g.scale(scale,scale);
 if(p.kind==='camp'||p.kind==='mine'){
  g.fillStyle='#10262f55';g.beginPath();g.ellipse(0,3,17,7,0,0,PI*2);g.fill();
  g.lineWidth=2;g.strokeStyle='#462c1a';g.lineJoin='round';
  g.fillStyle=p.kind==='camp'?'#f9b739':'#987456';g.beginPath();
  g.moveTo(-14,3);g.lineTo(-3,-14);g.lineTo(6,-13);g.lineTo(14,3);g.closePath();g.fill();g.stroke();
  g.fillStyle='#382818';g.beginPath();g.moveTo(-5,3);g.lineTo(1,-8);g.lineTo(6,3);g.fill();
  if(p.kind==='mine'){
    g.fillStyle='#f4c380';g.fillRect(-9,-10,18,3);for(let i of [-8,5])g.fillRect(i,-7,3,11);
  }
 }else for(let [i,j,h,k] of blocks[p.id]){
   const u=i*5.5,v=j*4.4;
   g.fillStyle='#342f277a';g.fillRect(u-2,v-h*.36,6,h*.42+3);
   g.fillStyle=palette[k];g.fillRect(u-2.5,v-h,4.8,h+1);
   g.fillStyle=city?'#ffdf94':'#ffe4af';g.fillRect(u-2.5,v-h,1.3,h);
   g.fillStyle=city?'#d6e1d5':'#f08c43';g.fillRect(u-2.5,v-h-1,4.8,2.4);
 }
 g.restore();
}
function label(g,text,x,y,tint,size){
 g.save();g.textAlign='center';g.textBaseline='middle';g.font='800 '+size+'px system-ui,sans-serif';
 const w=Math.ceil(g.measureText(text).width)+18,h=size+11;
 g.beginPath();g.roundRect(x-w/2,y-h/2,w,h,6);g.fillStyle=tint;g.fill();g.lineWidth=1.2;g.strokeStyle='#ffdc8bcc';g.stroke();
 g.fillStyle=paper;g.fillText(text,x,y-.25);g.restore();return w;
}
export function annotations(g,cam,w,h){
 const s=cam.zoom,v=s*pitchAt(s),sm=w<650||h<530,small=w<490,compact=small||h<540;
 const point=(x,z)=>[w/2+(x-cam.x)*s,h/2+(z-cam.z)*v];
 let hits=[];
 if(s>=.58)return hits;
 g.save();g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
 // Keep the unexplored margins visually separate from crossable ground.
 const [west,north]=point(extent.west,extent.north),[east,south]=point(extent.east,extent.south);
 if(west>0||north>0||east<w||south<h){
   g.save();
   g.beginPath();g.rect(0,0,w,h);g.rect(west,north,east-west,south-north);g.clip('evenodd');
   g.lineWidth=1;g.strokeStyle='#8cc2ba1a';g.beginPath();
   for(let x=w/2%34;x<w;x+=34){g.moveTo(x,0);g.lineTo(x,h)}
   for(let y=h/2%34;y<h;y+=34){g.moveTo(0,y);g.lineTo(w,y)}
   g.stroke();g.strokeStyle='#efd498a0';g.lineWidth=3;
   g.strokeRect(west,north,east-west,south-north);
   if(north>158&&s<.01&&Math.abs(cam.x-4000)<50){
     g.font='bold 13px system-ui,sans-serif';g.fillStyle=paper;
     g.fillText('Tap a place or double-tap the map',w/2,north-24);
   }
   g.restore();
 }
 if(s<.048){
  for(const [title,x,z,angle] of [
   ['HIGH RIDGES',-41400,-43900,-.26],['PINE HILLS',-12500,-43300,-.25],
   ['MIRROR LAKE',-900,-26900,-.25],['RIVER VALLEY',-4100,26800,-1.28],
   ['SALT DUNES',-38700,46700,.03],['GRASSLAND',24200,16000,.12],['OCEAN',62100,20500,-PI/2]
  ]){
   let [u,b]=point(x,z);
   if(u<12||u>w-10||b<50||b>h-81)continue;
   if(title==='SALT DUNES'&&s<.01)continue;
   if(small&&['PINE HILLS','OCEAN','GRASSLAND'].includes(title))continue;
   g.save();g.translate(u,b);g.rotate(angle);g.font='800 '+(sm?10:13)+'px system-ui,sans-serif';
   g.strokeStyle='#193b3a80';g.lineWidth=3;g.strokeText(title,0,0);
   g.fillStyle='#fff6d5ed';g.fillText(title,0,0);g.restore();
  }
  for(let i=0;i<4;i++){
   const [x,y]=point(...along(crossing,walkingDay*i));
   g.fillStyle=ink;g.beginPath();g.arc(x,y,5,0,PI*2);g.fill();g.fillStyle=amber;g.beginPath();g.arc(x,y,2.8,0,PI*2);g.fill();
   if(i&&i<3&&!sm){
    g.strokeStyle=ink;g.lineWidth=1.6;g.beginPath();g.moveTo(x,y+4);g.lineTo(x,y+18);g.stroke();
    label(g,miles(walkingDay*i),x,y+27,ink,11);
   }
  }
 }
 const shown=s>=.022?localPins:s>=.007?towns:landings;
 const pins=[...shown,hill].map(p=>point(p.x,p.z));
 for(const p of shown){
  let [x,y]=point(p.x,p.z);
  if(x<0||y<0||x>w||y>h)continue;
  const city=p.kind==='city',size=small?11:sm?12:13;
  const mult=(small?.63:sm?.74:1)*min(1.7,Math.max(1,s*20));
  if(s<.138)skyline(g,p,x,y,mult);
  const offset=s>.12?max(26,min(53,88*s)):(city?41:p.kind==='town'?29:23)*mult;
  const below=['dust','ford','town'].includes(p.id)||compact&&['city','pine'].includes(p.id)||h<540&&p.id==='mill';
  const title=p.kind==='mine'?(h<350?'Mine':'Iron Mine'):p.name;
  g.font='800 '+size+'px system-ui,sans-serif';
  const r=Math.ceil(g.measureText(title).width)/2+9;
  const d=offset+10,side=r+offset+6,dir=below?1:-1;
  const options=[[0,dir*d],[0,-dir*d],[-r,dir*d],[r,dir*d],[-side,0],[side,0],[-r,-dir*d],[r,-dir*d]];
  if(h<=540&&['dust','ford'].includes(p.id))options.unshift([p.id==='dust'?-side:side,0]);
  let pos;
  for(const [dx,dy] of options){
   const cx=max(r+5,min(w-r-5,x+dx)),cy=y+dy;
   if(cy<16||cy>h-72||cy<61&&cx<(h<=540?151:180)+r||cy<55&&cx>w-(h<=540?129:307)-r)continue;
   if(w<=650&&h>540&&h<=720&&cx+r>w-76&&cy>h-230)continue;
   if(h<540&&w>750&&cx<118+r)continue;
   if(hits.some(q=>abs(q.cx-cx)<r+q.width/2+4&&abs(q.cy-cy)<29))continue;
   if(pins.some(([u,v])=>abs(cx-u)<r+5&&abs(cy-v)<21))continue;
   pos={cx,cy};break;
  }
  if(!pos){hits.push({id:p.id,x,y,cx:x,cy:y,width:0});continue}
  const {cx,cy}=pos;
  g.lineWidth=1.8;g.strokeStyle='#352716';g.beginPath();g.moveTo(x,y);g.lineTo(cx,cy);g.stroke();
  g.fillStyle=amber;g.strokeStyle='#372717';g.beginPath();g.arc(x,y,4.2,0,PI*2);g.fill();g.stroke();
  const width=label(g,title,cx,cy,p.kind==='camp'?'#174934':p.kind==='mine'?'#314651':city?'#8f392c':'#6c3928',size);
  hits.push({id:p.id,x,y,cx,cy,width});
 }
 temporaryPins(g,hits,point,s,w,h);
 // The smallest towns have tappable skylines until there is space for
 // their names. Give the original signs priority on a crowded screen.
 if(shown===landings)for(const p of countySites){
  const [x,y]=point(p.x,p.z);
  if(x<6||x>w-6||y<12||y>h-10)continue;
  if(hits.some(q=>abs(q.cx-x)<q.width/2+10&&abs(q.cy-y)<21||Math.hypot(x-q.x,y-q.y)<22))continue;
  skyline(g,p,x,y,small?.48:.63);
  hits.push({id:p.id,x,y,cx:x,cy:y,width:0});
 }
 // Keep full-region labels clear. Once the player zooms in, add
 // tap targets along the route, with a shorter label on narrow screens.
 if(s>=.011)for(const p of localSites){
  if(p.id==='seam'&&s<.045)continue;
  const [x,y]=point(p.x,p.z);
  if(x<8||x>w-8||y<32||y>h-75)continue;
  const title=({fuel:'Gas',store:'Mart',rest:'Rest Area',outpost:'Outpost'})[p.kind]||p.name;
  const size=sm?11:13;
  g.font='800 '+size+'px system-ui,sans-serif';
  const r=Math.ceil(g.measureText(title).width)/2+9;
  const cx=max(r+5,min(w-r-5,x));
  const free=(a,b,r)=>hits.every(q=>
    (abs(q.x-a)>r+10||abs(q.y-b)>19)&&(abs(q.cx-a)>r+q.width/2+4||abs(q.cy-b)>29));
  if(!free(x,y,9))continue;
  const cy=[y-27,y+27,y+51,y-51].find(b=>b>54&&b<h-76&&free(cx,b,r));
  const tint=p.kind==='base'?'#753529':p.kind==='outpost'?'#435330':'#16545a';
  if(cy){
   g.strokeStyle=ink;g.lineWidth=2;g.beginPath();g.moveTo(x,y);g.lineTo(cx,cy);g.stroke();
  }
  g.fillStyle=tint;g.strokeStyle=amber;g.lineWidth=1.8;
  g.beginPath();g.moveTo(x,y-7);g.lineTo(x+7,y);g.lineTo(x,y+7);g.lineTo(x-7,y);g.closePath();g.fill();g.stroke();
  const width=cy?label(g,title,cx,cy,tint,size):0;
  hits.push({id:p.id,x,y,cx,cy:cy??y,width});
 }
 g.restore();return hits;
}
// At the regional zoom, the two adjacent addresses are only a few pixels
// apart. Give them separate signs with independent tap targets. Show the
// waterfront addresses progressively as the shore fills the screen.
function temporaryPins(g,hits,point,s,w,h){
 const size=w<650||h<530?11:13;
 g.font='800 '+size+'px system-ui,sans-serif';
 // Within one small cove, favor the cottage the camera is centred on.
 const order=areaPins.slice();
 if(s>=.019){
  const visible=[];
  for(const p of lakePins){
   const [x,y]=point(p.x,p.z);
   if(x>=0&&y>=0&&x<=w&&y<=h)visible.push({p,d:(x-w/2)**2+(y-h/2)**2});
  }
  for(const {p} of visible.sort((a,b)=>a.d-b.d))order.push(p);
 }
 for(const p of order){
  if(p.id==='runner'&&s<.31)continue;
  const shore=['span','landing','estate','cabin'].includes(p.kind);
  if(shore&&s<.019||p.id==='lake-loop'&&s>=.019)continue;
  const [x,y]=point(p.x,p.z);
  if(x<6||x>w-6||y<12||y>h-10)continue;
  const house=p.kind==='estate'||p.kind==='cabin',title=h<350&&p.id==='midway'?'Park':p.short||p.name;
  const r=Math.ceil(g.measureText(title).width)/2+9;
  if(house&&hits.some(q=>Math.hypot(x-q.x,y-q.y)<21||
    q.width&&abs(x-q.cx)<q.width/2+7&&abs(y-q.cy)<19))continue;
  const dir=p.id==='junction'?-1:1;
  const side=p.id==='cutover'||p.id==='junction'?-1:1;
  const offsets=[[0,dir*30],[side*(r+9),0],[0,-dir*30],[side*r,dir*30],
    [-side*(r+9),0],[-side*r,dir*30],[side*r,-dir*30],[-side*r,-dir*30],[side*(r+22),-11],[-side*(r+22),-11]];
  if(p===hill&&y<73)offsets.unshift([-(r+11),0],[r+11,0],[r+64,3],[-r-64,3]);
  if(w>650&&h>540&&h<700&&s<.006){
   if(p.id==='junction')offsets.unshift([20,-40]);
   if(p.id==='midway')offsets.unshift([116,-36]);
   if(p.id==='cutover')offsets.unshift([-91,-36]);
  }
  if(h<=540&&s<=.01){
   if(p.id==='lake-loop')offsets.unshift([r+32,h<350?22:31]);
   if(p.id==='midway')offsets.unshift([h<350?82:96,-26],[84,-32]);
   if(h<350&&p.id==='cutover')offsets.unshift([-56,-11]);
   if(h<350&&p.id==='junction')offsets.unshift([4,-29]);
  }
  let sign;
  for(const [a,b] of offsets){
   const cx=max(r+5,min(w-r-5,x+a)),cy=y+b;
   if(cy<(p===hill&&cx-r>162&&cx+r<w-142?13:73)||cy>h-85||abs(cx-x)<r+5&&abs(cy-y)<19)continue;
   if(s<=.023&&cy>h-158&&h>540&&!(w<=650&&h<=720))continue;
   if(h<=540&&w>550&&cx<88+r&&s<=.023)continue;
   if(cx+r>w-76&&cy>h-(w<=650&&h>540?232:154))continue;
   if(hits.some(q=>(abs(q.cx-cx)<r+q.width/2+4&&abs(q.cy-cy)<28)||
     (abs(q.x-cx)<r+6&&abs(q.y-cy)<19)))continue;
   g.strokeStyle=ink;g.lineWidth=2;g.beginPath();g.moveTo(x,y);g.lineTo(cx,cy);g.stroke();
   const width=label(g,title,cx,cy,'#523c62',size);
   sign={cx,cy,width};
   break;
  }
  hits.push({id:p.id,x,y,...(sign??{cx:x,cy:y,width:0})});
  g.fillStyle=amber;g.strokeStyle='#412d4b';g.lineWidth=2;
  g.beginPath();g.arc(x,y,house?3.6:5.5,0,PI*2);g.fill();g.stroke();
 }
}
export function pinAt(hits,u,v){
 // Prefer the nearest pin on dense maps and extend each label's touch area.
 let nearest,score=Infinity;
 for(const {id,x,y,cx,cy,width} of hits){
   const pin=Math.hypot(x-u,y-v);
   const label=width?Math.hypot(max(0,abs(cx-u)-width/2),cy-v):Infinity;
   const d=min(pin,label);
   if(d<22&&d<score){score=d;nearest=id}
 }
 return nearest;
}
