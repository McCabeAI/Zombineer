// A shoreline address faces +Z. The drive arrives at (0,-75), behind the
// motor court. Only the piling-supported pier crosses the waterline at Z=0.
import {aged,breach,ruin} from './decay.js';

const {PI,cos,sin,abs}=Math, sides=[-1,1];
const cream='#ffedc5', stone='#ae947b', gold='#eeae41', slate='#3c4b58',
 oak='#85482c', metal='#34404b', shadow='#4a3532', glass='#27516a', sky='#64acb6';
// Lakeside chateau, stepped glass house, tiled villa, timber lodge.
const styles=[
 ['#e9c38f','#2f727b','#4f9496',cream],
 ['#f6e3bf','#355368','#66858d','#eec68a'],
 ['#f5b96d','#b7452a','#da6135','#ffdfa0'],
 ['#ad6239','#344b61','#577184','#6e3826']
];
export const estateShadows={
 lakeManor:[20,11],lakeGarage:[8,5],lakePier:[3,14],lakePool:[11,5],
 lakePavilion:[5,5],lakeCypress:[1.6,1.6],lakeCourt:[8,15]
};

function layout(v){
 const style=v%4;
 const hand=style===1||style===2?-1:1;
 const pool=hand*[13,17,15,11][style];
 const garage=hand*[28,32,25,30][style];
 return {hand,pool,garage,sport:style===0||style===2};
}

export function estatePlan(v){
 const items=[],{hand,pool,garage,sport}=layout(v);
 function add(type,x,z,variant=v,yaw=0,scale=1){
  items.push({type,x,z,variant,yaw,scale,cull:type==='lakeManor'?28:20});
 }
 add('lakeManor',0,-42);
 add('lakeGarage',garage,-55,v,-hand*PI/2);
 add('lakePool',pool,-19);
 add('lakePavilion',-16*hand,-21);
 add('lakePier',0,7.5);
 if(sport)add('lakeCourt',-35*hand,-43);
 // The paired trees along the entry and pool are rooted landscape features.
 for(const s of sides){
  for(const z of [-73,-67])add('lakeCypress',s*6,z,0,0,z===-73?1:.85);
  add('lakeCypress',hand*(s<0?6:abs(pool)+10),-27,1,0,1.15);
  add('lakeCypress',-16*hand+7*s,-16,1,0,.84);
 }
 const clear=(x,z,r=0)=>{
  if(abs(x)<4+r&&z>=-80-r&&z<=-6+r)return true;
  if(abs(x)<10+r&&z>-78-r&&z<-51+r)return true;
  if(x*hand>0-r&&x*hand<abs(garage)+7+r&&z>-64-r&&z<-49+r)return true;
  if(abs(x)<27+r&&z>-54-r&&z<-12+r)return true;
  if(sport&&abs(x+hand*26)<18+r&&z>-60-r&&z<-26+r)return true;
  return items.some(p=>{
   const [a,b]=estateShadows[p.type],u=x-p.x,t=z-p.z;
   return abs(u*cos(p.yaw)-t*sin(p.yaw))<a*p.scale+1+r&&
          abs(u*sin(p.yaw)+t*cos(p.yaw))<b*p.scale+1+r;
  });
 };
 return {w:130,d:190,items,clear};
}

export function paintEstate(g,v){
 const {hand,pool,garage,sport}=layout(v);
 const sand='#d3b88b', border='#ac875f';
 function path(w,color,...pts){
  g.beginPath();for(const p of pts)g.lineTo(...p);
  g.lineWidth=w;g.strokeStyle=color;g.stroke();
 }
 function pad(x,z,w,d,rad,color){
  g.beginPath();g.roundRect(x-w/2,z-d/2,w,d,rad);
  g.fillStyle=color;g.fill();
 }
 g.save();g.lineJoin='round';g.lineCap='round';
 // A circular turnaround surrounds a sunken planting bed.
 for(const [edge,color] of [[.65,border],[0,sand]]){
  path(5.5+edge,color,[0,-75],[0,-51]);
  path(5.5+edge,color,[0,-59],[hand*10,-59],[hand*17,-55],[garage,-55]);
  pad(0,-60,18+edge,14+edge,7,color);
  pad(0,-42,39+edge,22+edge,4,color);
  pad(pool,-19,24+edge,12+edge,2.4,color);
  path(3+edge,color,[0,-38],[0,-8]);
  path(3+edge,color,[pool,-23],[pool,-32],[-16*hand,-32],[-16*hand,-21],[0,-18]);
  if(sport)path(2+edge,color,[-16*hand,-37],[-34*hand,-37]);
 }
 pad(0,-60,7,4,2,cream);pad(0,-60,6.3,3.3,1.65,'#607332');
 for(let i=-2;i<=2;i++)pad(i*1.12,-60,1.1,1.1,.55,'#a6b948');
 // Low stone-edged clipped hedges, interrupted at the access paths.
 for(const s of sides){
  path(.85,'#5b7030',[pool+11.8*s,-14],[pool+11.8*s,-25],[pool+3*s,-25]);
  path(.8,'#687d39',[s*3,-11],[s*3,-13]);
 }
 g.restore();
}

// Sloping roof with chamfered ends. Each side runs around the same ring
// so both faces of a rotated wing retain their eaves, seams and ridge caps.
function hip(k,l,y,w,d,h,p,cut=.59){
 const [,roof,tile]=p;
 k.box(0,y,0,w,.38,d,p[3],l?0:.15);
 const edge=(u,t)=>[[u,t],[u,-t],[-u,-t],[-u,t]];
 const base=edge(w/2,d/2),top=edge(w/2-d*cut/2,.26);
 for(let i=0;i<4;i++){
  const j=(i+1)%4;
  const at=(a,t)=>[base[a][0]*(1-t)+top[a][0]*t,y+.19+h*t,base[a][1]*(1-t)+top[a][1]*t];
  const n=l===2?1:l===1?3:6;
  for(let t=0;t<n;t++){
   const a=t/n,b=(t+1)/n;
   k.quad(at(i,a),at(j,a),at(j,b),at(i,b),t%2||i%2?roof:tile);
  }
  if(l<2)k.rod(at(i,0),at(i,1),.11,tile,6);
 }
 k.box(0,y+.22+h,0,w-d*cut+.28,.29,.57,tile,l?0:.12);
}

function windows(k,l,x,z,y,w,h,n,trim,broken=false){
 const step=w/n;
 for(let j=0;j<n;j++){
  const u=x-w/2+step*(j+.5),b=step*.65;
  k.box(u,y,z,b+.29,h+.26,.23,trim);
  k.box(u,y,z+.133,b,h,.1,glass);
  if(l===2)continue;
  k.box(u,y+h*.28,z+.2,b,.17*h,.053,sky);
  k.box(u,y,z+.23,.074,h,.1,trim);
  k.box(u,y-h*.5,z+.16,b+.4,.15,.48,trim);
  if(broken&&j===1)breach(k,l,u,y,z+.3,b*.9,h*.93);
  if(!l)k.box(u,y+h*.17,z+.23,b,.07,.1,trim);
 }
}
function steps(k,z,w){
 for(let i=0;i<4;i++)k.box(0,.1+i*.09,z-i*.32,w-i*.32,.2+i*.18,.5,cream);
}
function rail(k,l,x,y,z,w){
 k.box(x,y+1,z,w,.13,.13,gold);
 const n=Math.ceil(w/(l===2?3:l?1.4:.58));
 for(let i=0;i<=n;i++)k.box(x-w/2+i*w/n,y+.48,z,.105,.98,.105,metal);
}
function turret(k,l,x,z,r,h,p){
 const n=l===2?8:12;
 k.cyl(x,h/2,z,r,h,p[0],n);
 for(const y of [.48,h*.5,h-.22])k.cyl(x,y,z,r+.19,.33,p[3],n);
 for(let j=0;j<8;j++){
  const a=j*PI/4;
  k.group(x+sin(a)*r,0,z+cos(a)*r,0,a,0,()=>{
   for(const y of [h*.27,h*.75]){
    k.box(0,y,0,1.14,2.12,.16,glass);
    if(l<2)k.box(0,y-.98,.07,1.34,.2,.36,p[3]);
   }
  });
 }
 k.cyl(x,h+.36,z,r+.55,.74,p[2],n,0,0,0,r+.11);
 k.cyl(x,h+2.8,z,r+.11,4.22,p[1],n,0,0,0,.48);
 k.cyl(x,h+5,z,.5,.41,gold,n);
 k.ball(x,h+5.62,z,.47,.57,.47,gold,8);
}
function chateau(k,l,p,damage){
 const [wall,roof,,trim]=p;
 k.box(0,4.5,0,29,9,11,wall,l?0:.32);
 hip(k,l,9.04,30,12,4.2,p);
 for(const side of sides){
  k.group(0,0,0,0,side<0?PI:0,0,()=>{
   for(const y of [2.4,6.52])windows(k,l,0,5.5,y,24,2.55,9,trim,damage);
   k.box(0,4.45,5.6,26,.29,.38,trim);
   // Dormers built into the slates.
   for(let x=-8;x<=8;x+=4){
    k.box(x,10.36,4.17,2.04,2,2.1,wall);
    k.box(x,10.43,5.25,1.27,1.5,.1,glass);
    k.box(x,11.44,4.2,2.4,.33,2.72,trim);
    if(l<2)k.box(x,11.8,4.04,1.7,.45,1.92,roof);
   }
   k.box(0,4,6.14,6.95,7.96,1.45,glass);
   for(const x of [-3,-1.1,1.1,3])k.cyl(x,4.35,7.7,.32,8.6,trim,8);
   k.box(0,8.57,7.15,8.28,.51,3.32,trim);
   k.box(0,4.37,7.3,7.7,.35,3.38,trim);
   rail(k,l,0,4.55,8.84,6.33);
   steps(k,9.45,7.55);
  });
  k.box(side*14.76,3.85,-1.82,7.2,7.7,10.8,wall);
  k.group(side*14.76,0,-1.82,0,side*PI/2,0,()=>{
   hip(k,l,7.82,11.6,8,3.1,p);
   for(const y of [2.13,5.73])windows(k,l,0,3.6,y,10,2.22,3,trim);
  });
  turret(k,l,side*14.76,4.66,3.1,10.4,p);
  k.box(side*8.36,11.49,-1.6,1.5,4.5,1.71,wall);
  k.box(side*8.36,13.8,-1.6,1.85,.43,2.04,trim);
 }
 if(damage)breach(k,l,5,11.78,2.58,5.2,3,-.94,true);
}

function modern(k,l,p,damage){
 const [,roof,,trim]=p;
 // Long floating decks wrap the central stone stairwell.
 for(const [x,y,z,w,d] of [[0,.15,0,36,12],[-3,3.99,1,30,11],[1,7.83,.02,17,8]]){
  k.box(x,y+1.8,z,w,3.6,d,glass);
  k.box(x,y+.18,z,w+2,.4,d+2.6,cream,l?0:.17);
  k.box(x,y+3.4,z,w+.55,.28,d+.64,trim);
  k.box(x,y+3.66,z,w+1.14,.35,d+1.3,cream,l?0:.16);
  k.box(x,y+3.88,z,w-.85,.12,d-.95,roof);
  for(const s of sides){
   const count=Math.ceil(w/(l===2?5:2.9));
   for(let j=0;j<=count;j++){
    const u=x+w*(j/count-.5);
    k.box(u,y+1.83,z+s*d/2,.23,3.24,.24,trim);
    if(l<2&&j<count)k.box(u+w/count/2,y+2.88,z+s*(d/2+.08),w/count-.25,.45,.09,sky);
   }
   for(let j=-2;j<=2;j++)k.box(x+s*w*.5,y+1.83,z+j*d*.25,.19,3.22,.2,trim);
  }
  rail(k,l,x,y+.37,z+d/2+1.22,w+1.5);
 }
 k.box(-6.5,6.27,0,4,12.54,14,stone,l?0:.22);
 for(let i=0;i<8;i++)k.box(-6.5,1.4+i*1.48,7.02,4.04,.18,.18,cream);
 for(let i=0;i<7;i++)k.box(6+.55*i,6,6.8,.28,4,1.44,oak);
 for(const s of sides)k.cyl(-16.8,2,s*5.93,.26,4,metal,8);
 steps(k,8.32,6);
 if(damage)breach(k,l,-12,8.13,2.3,5.6,3.8,-PI/2,true);
}

function villa(k,l,p,damage){
 const [wall,,,trim]=p;
 k.box(-.5,3.74,-1,32,7.48,10,wall);
 hip(k,l,7.6,34,11.7,2.85,p);
 for(const s of sides){
  k.group(s*13.6,0,1.2,0,0,0,()=>{
   k.box(0,3.26,0,7.7,6.52,14.6,wall);
   k.group(0,0,0,0,PI/2,0,()=>hip(k,l,6.6,15.5,8.66,2.24,p));
   for(const y of [1.95,5.04])windows(k,l,0,7.3,y,7.52,1.78,3,trim,damage);
  });
  k.group(s*17.45,0,1.2,0,s*PI/2,0,()=>{
   for(const y of [1.95,5.04])windows(k,l,0,0,y,12,1.78,4,trim);
  });
  k.group(0,0,-1,0,s<0?PI:0,0,()=>{
   for(const y of [2.41,5.74])windows(k,l,0,5,y,19.2,1.96,7,trim,damage);
  });
 }
 // Twin loggias and a glazed belvedere above the tile roof.
 for(const y of [.28,3.92,7.37]){
  k.box(0,y,5.86,20,.42,3.95,trim);
  if(y<7)for(let i=-3;i<=3;i++)k.cyl(i*3.04,y+1.79,7.44,.26,3.5,trim,8);
 }
 rail(k,l,0,4.16,7.72,18.6);
 k.group(0,0,5.86,0,0,0,()=>hip(k,l,7.63,20,4.31,1.28,p));
 k.box(6,6,-.5,5.5,12,5.66,wall);
 for(const s of sides)k.group(6,0,-.5,0,s<0?PI:0,0,()=>windows(k,l,0,2.84,10.74,4.86,1.86,2,trim));
 k.group(6,0,-.5,0,0,0,()=>hip(k,l,12,6.65,6.63,2.22,p,.92));
 steps(k,9.3,7.3);
 if(damage)breach(k,l,-6,9.54,1.6,5.9,3.57,-1.1,true);
}

function lodge(k,l,p,damage){
 const [wall,roof,tile,trim]=p;
 k.box(0,3.54,0,35,7.08,11,wall);
 hip(k,l,7,36,12,4.62,p,.16);
 for(const side of sides){
  k.group(0,0,0,0,side<0?PI:0,0,()=>{
   k.box(0,3.64,5.6,33,.32,.34,trim);
   for(const s of sides)for(const y of [1.98,5.34])windows(k,l,s*10.7,5.5,y,11.6,2.46,4,trim,damage);
  });
  k.group(side*17.5,0,0,0,side*PI/2,0,()=>{
   for(const y of [1.98,5.34])windows(k,l,0,0,y,9,2.46,3,trim);
  });
  k.box(side*13.4,6,0,2.5,12,4,stone);
  k.box(side*13.4,12,0,2.9,.56,4.36,trim);
 }
 k.box(0,4.14,0,12,8.28,16,glass);
 for(const s of sides){
  k.tri([-6*s,8.28,8*s],[6*s,8.28,8*s],[0,14,8*s],glass);
  k.box(0,4.14,8*s,12,.32,.27,trim);
  k.box(0,8.15,8*s,12,.42,.34,trim);
  for(let i=-2;i<=2;i++){
   const h=13.94-abs(i)*2.45;
   k.box(i*2.6,h/2,8.1*s,.31,h,.28,trim);
  }
  k.box(s*3.34,10.75,0,9.7,.48,18.26,roof,0,0,0,-s*.76);
  k.beam([0,14.1,s*9.1],[6.7,7.73,s*9.1],.51,.42,cream);
  k.beam([0,14.1,s*9.1],[-6.7,7.73,s*9.1],.51,.42,cream);
  if(l<2)for(let i=-3;i<=3;i++)k.box(s*3.34,11.1,i*2.44,9.71,.15,.13,tile,0,0,0,-s*.76);
 }
 steps(k,9.54,7);
 if(damage)k.group(3.3,11.14,3,0,0,-.76,()=>breach(k,l,0,0,0,4.7,3.8,-PI/2,true));
}

function lakeManor(k,l,v){
 const p=styles[v%4];
 k=aged(k,v>>2);
 k.box(0,.16,0,36,.32,12.4,stone);
 [chateau,modern,villa,lodge][v%4](k,l,p,v>=8);
}

function lakeGarage(k,l,v){
 const p=styles[v%4];
 if(v>=8)return ruin(k,l,v,14,8,4.5,0,p[0],p[1]);
 k=aged(k,v>>2);
 k.box(0,2.12,0,14,4.24,8,p[0]);
 for(const x of [-4.46,0,4.46]){
  k.box(x,1.91,4,4.17,3.82,.18,p[3]);
  k.box(x,1.85,4.14,3.73,3.47,.16,oak);
  k.box(x,3,4.24,3.3,.59,.16,glass);
  if(l<2)for(const y of [.7,1.35,2,2.67])k.box(x,y,4.25,3.73,.095,.1,shadow);
 }
 k.group(0,0,0,0,PI,0,()=>windows(k,l,0,4,2.66,12,1.38,3,p[3]));
 for(const side of sides)k.group(0,0,0,0,side*PI/2,0,()=>windows(k,l,0,7,2.66,6,1.38,2,p[3]));
 if(v%4===1){
  k.box(0,4.3,0,15,.58,9.2,cream,l?0:.25);
  k.box(0,4.61,0,13.95,.09,8.14,p[1]);
 }
 else hip(k,l,4.34,14.94,8.95,2.51,p);
}

function lakePool(k,l,v){
 const water=v>=8?'#667767':v>=4?'#439c9e':'#1cbdc6',edge=v>=8?'#858866':'#75eddf';
 k.box(0,.15,0,20,.3,8.7,stone,l?0:.14);
 k.box(0,.36,0,19.88,.19,8.59,cream,l?0:.08);
 k.box(0,.48,0,18.73,.074,7.49,edge);
 k.box(0,.52,0,17.94,.02,6.95,water);
 const sign=v%4===1||v%4===2?1:-1,n=l===2?8:16;
 for(const [r,y,c] of [[2.6,.61,stone],[2.66,.91,cream],[2.21,1.09,edge],[1.95,1.12,water]])
  k.cyl(sign*8,y,-1.9,r,y>.92?.04:.32,c,n);
 for(let i=0;i<3;i++)k.box(-sign*(8.7-.47*i),.56,-1,.44,.04,4.52,edge);
 if(l!==2){
  for(let i=-3;i<=3;i++)k.box(1.7*i,.54,2.2*sin(i*3.68),.48+.26*cos(i),.015,.062,edge);
  for(const x of [-4,-3.1]){
   k.cyl(x,.75,3.16,.067,.59,metal,6);
   k.rod([x,1,3.16],[x,1,3.98],.067,metal,6);
   k.cyl(x,.75,3.98,.067,.59,metal,6);
  }
 }
}

function lakePavilion(k,l,v){
 const p=styles[v%4];
 k.cyl(0,.23,0,5,.46,stone,8);
 k.cyl(0,.51,0,4.87,.16,cream,8);
 for(let i=0;i<8;i++){
  const a=PI*i/4;
  k.cyl(sin(a)*4.3,2.37,cos(a)*4.3,.2,3.64,p[3],6);
 }
 k.cyl(0,4.22,0,5,.45,p[3],8);
 if(v>=8){
  for(let i=0;i<8;i++){
   const a=PI*i/4;
   k.beam([sin(a)*5,4.38,cos(a)*5],[0,6.55,0],.22,.22,shadow);
  }
 }else{
  k.cyl(0,5.55,0,5.25,2.22,p[1],8,0,0,0,.95);
  k.cyl(0,6.72,0,1.14,.28,p[2],8);
  k.ball(0,7.03,0,.32,.51,.32,gold);
 }
}

function lakeCourt(k,l,v){
 const marred=v>=8;
 k.box(0,.065,0,15,.13,29,marred?'#817e5c':'#578874');
 k.box(0,.148,0,10.96,.04,23.76,marred?'#676f61':'#427595');
 for(const s of sides){
  for(const x of [4.11,5.48])k.box(s*x,.18,0,.106,.02,23.87,cream);
  k.box(0,.18,s*11.88,11,.02,.11,cream);
  k.box(0,.18,s*6.4,8.22,.02,.11,cream);
  k.cyl(s*6.09,.77,0,.09,1.24,metal,6);
  if(l<2){
   for(let i=-3;i<=3;i++)k.cyl(i*2.34,1.73,s*14,.044,3.36,metal,6);
   k.box(0,3.41,s*14,14.1,.079,.079,metal);
  }
 }
 k.box(0,.18,0,.11,.02,12.8,cream);
 if(!marred){
  k.box(0,.72,0,12.19,.89,.04,slate);
  k.box(0,1.19,0,12.19,.094,.07,cream);
 }
}

function lakeCypress(k,l,v){
 k.cyl(0,.85,0,.24,1.7,oak,6);
 for(const [y,r,h,c] of [[2.49,1.3,1.98,'#35604a'],[4.4,1.05,2.56,v?'#4d8039':'#337155'],[6.39,.72,1.7,'#799c44']])
  k.cyl(0,y,0,r,h,c,l===2?6:10,0,0,0,r*(y>6?.11:.71));
}

function lakePier(k,l,v){
 // Gangway, swimming platform and the covered slip share driven piles.
 const covered=v%4!==3;
 const side=v%4===2?-1:1;
 const p=styles[v%4],timber=v>=8?'#8a7256':'#b67b43';
 function deck(x,z,w,d){
  k.box(x,.59,z,w,.32,d,timber);
  if(l<2)for(let i=-d/2+.18;i<d/2;i+=l?.82:.39)
   k.box(x,.765,z+i,w,.03,.039,shadow);
 }
 deck(0,0,2.4,33);
 deck(-side*4.6,14.45,7.08,4.09);
 for(const x of [4.6,7.8])for(const z of [12.75,16.15])k.cyl(-side*x,-.75,z,.15,2.5,shadow,7);
 for(let i=0;i<7;i++)for(const s of sides){
  const z=i*5.45-16.3;
  k.cyl(s*1.09,-.43,z,.15,3.15,shadow,7);
  k.cyl(s*1.09,1.18,z,.19,.12,cream,7);
 }
 if(!covered){
  deck(side*4.27,14.45,6.28,4.09);
  for(const x of [4.3,7.1])for(const z of [12.75,16.15])k.cyl(side*x,-.75,z,.15,2.5,shadow,7);
  return;
 }
 k.group(side*5.3,0,8.4,0,0,0,()=>{
  deck(0,-5.8,8.41,2.52);
  deck(side*3.65,.84,1.25,11.3);
  for(const s of sides)for(const z of [-6,-.48,5.85]){
   k.cyl(s*3.72,1.19,z,.19,6.38,oak,7);
   if(!l)k.beam([s*3.72,3.08,z],[s*2.3,4.36,z],.15,.15,p[3]);
  }
  k.group(0,0,0,0,PI/2,0,()=>{
   if(v<8)hip(k,l,4.48,14,8.92,2.13,p);
   else{
    k.box(0,4.45,0,14,.31,8.9,p[3]);
    for(let i=-2;i<=2;i++){
     for(const q of sides)k.beam([i*3,4.45,q*4.4],[i*3,6.59,0],.19,.19,shadow);
    }
    k.box(0,5.48,2.2,14,.19,4.99,p[1],0,.45);
   }
  });
 });
}

export const estateModels={lakeManor,lakeGarage,lakePier,lakePool,lakePavilion,lakeCypress,lakeCourt};
