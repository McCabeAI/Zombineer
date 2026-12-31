import {rng} from './valley.js';
import {streets} from './streets.js';
const {sin,cos,hypot,abs,round,floor,min,max,atan2,PI}=Math;

// Test the whole rotated building footprint against adjacent lots and
// the paved surface, even when a road curves back towards the rear wall.
export function box(x,z,yaw,w,d){
 return {x,z,w,d,c:cos(yaw),s:sin(yaw),rad:hypot(w,d)};
}
export function intersects(a,b,pad=0){
 const dx=b.x-a.x,dz=b.z-a.z;
 if(abs(dx)>a.rad+b.rad+pad||abs(dz)>a.rad+b.rad+pad)return false;
 const co=abs(a.c*b.c+a.s*b.s),si=abs(a.c*b.s-a.s*b.c);
 return abs(a.c*dx-a.s*dz)<a.w+b.w*co+b.d*si+pad &&
   abs(a.s*dx+a.c*dz)<a.d+b.w*si+b.d*co+pad &&
   abs(b.c*dx-b.s*dz)<b.w+a.w*co+a.d*si+pad &&
   abs(b.s*dx+b.c*dz)<b.d+a.w*si+a.d*co+pad;
}
const dims={residence:[3.68,3.79],highrise:[4.88,4.94],townhouse:[3.06,3.64],storefront:[4.24,4.04]};
// Reach sets the distance over which the street frontage thins out.
const profiles={
 city:{seed:47712,reach:199,shopOrder:[]},
 mill:{seed:4277,reach:114,shopOrder:[1,0,2]},
 ford:{seed:78136,reach:114,shopOrder:[2,1,0]},
 larch:{seed:1914,reach:96,shopOrder:[1,0,2]},
 heath:{seed:7181,reach:107,shopOrder:[0,2,1],northSouth:true},
 bell:{seed:4129,reach:99,shopOrder:[2,0,1]}
};
const cache=new Map();
const key=(x,z)=>2048*floor(x/20)+floor(z/20);
function index(){
 const cells=new Map();
 return {
  near:(x,z)=>cells.get(key(x,z))||[],
  put(b){
   const reach=b.rad+11;
   for(let i=floor((b.x-reach)/20);i<=floor((b.x+reach)/20);i++)
    for(let j=floor((b.z-reach)/20);j<=floor((b.z+reach)/20);j++){
     const id=i*2048+j;
     if(!cells.has(id))cells.set(id,[]);
     cells.get(id).push(b);
    }
  }
 };
}

function measure(road){
 const path=road.path,dist=[0];
 for(let i=1;i<path.length;i++){
  const [x,z]=path[i-1],[u,v]=path[i];
  dist.push(dist[i-1]+hypot(u-x,v-z));
 }
 function at(n){
  n=max(0,min(dist.at(-1),n));
  let i=1;
  while(dist[i]<n)i++;
  const t=(n-dist[i-1])/(dist[i]-dist[i-1]);
  return path[i-1].map((v,k)=>v+(path[i][k]-v)*t);
 }
 function sample(n){
  const [x,z]=at(n),[u,v]=at(n-3),[a,b]=at(n+3);
  const angle=atan2(b-v,a-u);
  return {x,z,angle,dx:-sin(angle),dz:cos(angle)};
 }
 return {...road,length:dist.at(-1),sample};
}

// Each street supplies its own frontage. Lots stop individually with distance
// from the centre, so neither the blocks nor the treeline end at a city box.
export function district(id){
 if(cache.has(id))return cache.get(id);
 const {seed,reach,shopOrder,northSouth}=profiles[id];
 const city=id==='city',rand=rng(seed);
 const pick=a=>a[floor(rand()*a.length)];
 const [gx,gz]=streets[id].green;
 const roads=streets[id].roads.map(measure);
 const pavement=index(),taken=index(),lots=[],items=[],segments=[],crossings=[];
 const add=(type,x,z,variant=0,yaw=0,scale=1)=>items.push({type,x,z,variant,yaw,scale});
 for(const road of roads){
  const {path,r,kind}=road;
  road.walk=kind==='main'?(city?2.34:1.86):kind==='avenue'?1.5:.94;
  for(let i=1;i<path.length;i++){
   const [x,z]=path[i-1],[u,v]=path[i];
   const b=box((x+u)/2,(z+v)/2,-atan2(v-z,u-x),hypot(u-x,v-z)/2+.36,r+road.walk);
   b.road=road;
   pavement.put(b);segments.push(b);
  }
 }
 const free=(b,pad)=>!pavement.near(b.x,b.z).some(q=>intersects(q,b,.08))&&
    !taken.near(b.x,b.z).some(q=>intersects(q,b,pad));
 function clearForNature(x,z,r){
  const b=box(x,z,0,r,r);
  return free(b,.34);
 }
 const common=box(gx,gz,0,city?12:10.6,city?10:8.5);
 taken.put(common);add('green',gx,gz,city?1:0);
 // Keep the full cross paths painted by paintStreets clear in the new
 // commons, without resampling the established towns' lots and trees.
 if(id==='larch'||id==='heath'||id==='bell'){
  taken.put(box(gx,gz,0,common.w+7,.87));
  taken.put(box(gx,gz+.5,0,1,common.d+8.5));
 }
 for(const side of [-1,1]){
  add('bench',gx+side*6,gz+1.6,0,-side*PI/2);
  add('lamp',gx+side*3.6,gz+5);
  add('tree',gx+side*7.1,gz-3.6,side<0?1:2,0,.8);
  add('bush',gx+side*7,gz+3.5,0,0,.91);
 }
 // The central street gets first choice of lots. Commercial buildings
 // give way to attached homes, porches and finally gaps between houses.
 let clock=false,shops=0;
 for(const road of roads){
  if(road.connector)continue;
  for(const side of [-1,1]){
   let n=rand()*5+4;
   while(n<road.length-2){
    const {x:u,z:v,dx,dz,angle}=road.sample(n);
    const main=road.kind==='main',lane=road.kind==='lane';
    const x0=u+side*dx*(road.r+6),z0=v+side*dz*(road.r+6);
    const dist=hypot(x0*.94,(z0+4)*1.2);
    const downtown=northSouth?hypot(1.67*x0,z0):hypot(x0,1.67*z0);
    const edge=dist/reach+.055*sin(u/19+v/37)+.076*cos(v/27);
    const choice=rand();
    let type,variant;
    if(city&&dist+rand()*21+(z0>9?14:0)<86){
     type='highrise';
     variant=dist<43&&z0<5?pick([1,1,4,0]):dist<62?pick([0,3,4,0]):3;
     if(!clock&&z0<0&&abs(x0)<31)variant=2;
    }else if(main&&shops<shopOrder.length&&downtown<52&&abs(northSouth?dz:dx)<.71&&side<0&&(id!=='mill'||x0>-28)){
     type='storefront';variant=shopOrder[shops];
    }else if((city&&dist<101)||choice<(city?max(.02,1.6-dist/100):downtown<46?.98:main?.38:lane?.12:.23)){
     type='townhouse';
     const commercial=city?dist<93:downtown<50;
     variant=pick(commercial?[1,3,1,0,3,4]:[0,2,4]);
    }else{
     type='residence';variant=pick([0,1,2,3]);
    }
    const home=type==='residence',high=type==='highrise';
    const scale=high?(dist<40?1.08:dist<59?.95:.79):home?.93+rand()*.1:1;
    const [w,d]=dims[type].map(v=>v*scale);
    const spacing=home?1.5+rand()*3:.48+rand()*.78;
    const gap=max(0,edge-.61);
    const setback=home?1.3+rand()*2.54+gap*4:.46+rand()*.64;
    const away=road.r+road.walk+d+setback;
    const x=u+side*dx*away,z=v+side*dz*away;
    // Fixed small angle increments allow browsers to reuse projected meshes.
    const yaw=round((-angle+(side===1?PI:0))*24/PI)*PI/24;
    const b=box(x,z,yaw,w,d);
    if(edge>1.14||rand()<gap*1.65){
      n+=4+rand()*6;continue;
    }
    if(!free(b,home?.85:.27)){n+=1.54;continue}
    if(high&&variant===2)clock=true;
    else if(high){
     // Vary the skyline without repeating a row of identical roof silhouettes.
     const near=lots.filter(l=>l.type==='highrise').sort((a,b)=>
       (a.x-x)**2+(a.z-z)**2-(b.x-x)**2-(b.z-z)**2);
     const styles=dist<45&&z<0?[1,4,0,3]:[3,0,4];
     const distinct=styles.filter(t=>!near.slice(0,2).some(l=>l.variant===t));
     if(near[0]?.variant===variant||near[1]?.variant===variant)
       variant=distinct[0]??styles[0];
    }
    if(type==='storefront')shops++;
    taken.put(b);
    const lot={...b,yaw,type,variant,scale,setback,foot:away-road.r-road.walk,seed:floor(rand()*1e6)};
    lots.push(lot);add(type,x,z,variant,yaw,scale);
    n+=2*w+spacing;
   }
  }
 }
 // Reserve furniture after the buildings. Leave space for paths to doors
 // and for sidewalks at every junction, including the angled ones.
 for(const road of roads){
  for(let n=0;n<road.length;n+=1.45){
   const a=road.sample(n);
   const other=pavement.near(a.x,a.z).find(b=>b.road!==road&&hypot(a.x-b.x,a.z-b.z)<2.2);
   if(other&&!crossings.some(c=>hypot(c.x-a.x,c.z-a.z)<7)){
    crossings.push({...a,road,other:other.road});
   }
  }
  for(let n=6+rand()*6;n<road.length-3;n+=8+rand()*9){
   const {x,z,dx,dz,angle}=road.sample(n);
   if(crossings.some(c=>hypot(c.x-x,c.z-z)<10))continue;
   const side=rand()>.5?1:-1;
   const yaw=round(-angle*18/PI)*PI/18;
   if(road.kind!=='lane'){
    const q=side*(road.r+road.walk*.48);
    add('lamp',x+q*dx,z+q*dz,0,yaw);
    if(rand()<.46)add('litter',x-q*dx,z-q*dz,0,yaw);
   }
   if(rand()<(city?.53:.32)&&road.r>2.6){
    const q=side*(road.r-1.36);
    add('car',x+dx*q,z+dz*q,pick([0,1,2]),yaw+side*PI/2);
   }
  }
 }
 // Trees occupy vacant lots, deep backyards and gaps in the street wall.
 for(const lot of lots){
  const {w,d,x,z,c,s,type}=lot;
  const count=type==='residence'?4:city?1:2;
  for(let j=0;j<count;j++){
   const side=(rand()<.5?-1:1),back=j%2===0;
   const dx=side*(back?rand()*(w+2):w+1.6+rand()*1.4);
   const dz=back?-d-2-rand()*4:rand()*(2*d+1)-d;
   const px=x+c*dx+s*dz,pz=z-s*dx+c*dz;
   const tree=rand()<.64,scale=.55+rand()*.51;
   const b=box(px,pz,0,(tree?2.05:.94)*scale,(tree?2.05:.94)*scale);
   if(!free(b,.25))continue;
   taken.put(b);add(tree?pick(['tree','tree','tree','pine']):'bush',px,pz,tree?pick([0,0,1,2]):0,0,scale);
  }
 }
 // Short stands of trees soften the transition at the ends of lanes.
 // Soil at the verge continues into the wild terrain beyond these clusters.
 for(const {sample,length} of roads){
  for(let n=2;n<length;n+=5.2){
   const {x,z,dx,dz}=sample(n);
   if(hypot(x,z)<(city?69:36))continue;
   const sign=rand()>.5?1:-1;
   const offset=6.7+rand()*14;
   for(let j=0;j<3;j++){
    const a=x+dx*sign*offset+rand()*8-4,b=z+dz*sign*offset+rand()*8-4;
    const scale=.76+rand()*.52,w=2.19*scale;
    const spot=box(a,b,0,w,w);
    if(!free(spot,.12))continue;
    taken.put(spot);add(rand()<.27?'pine':'tree',a,b,pick([0,1,2]),0,scale);
   }
  }
 }
 const result={roads,segments,crossings,lots,items,common,clearForNature};
 cache.set(id,result);
 return result;
}
