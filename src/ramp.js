import {BLADE} from './blade.js';
import {LOOSE_DENSITY as loose,inGround} from './soil.js';
import {laneClear,level as even,missing,turning} from './dozer-plan.js';

// A ramp pushed up out of a mound of loose dirt. The player draws it from the
// low end to the high end. The dirt lies in line behind the low end, so every
// pass runs the same way: down through the mound, across to the ramp, up it.
export const WIDE=1.6,LANDING=.9,EASY=.27,STEEP=.33,GENTLE=.16,PROUD=.05;
const area=.0625,lean=.7;
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));

// Distances along and across a ramp, from the middle of its low end.
export const along=(r,p)=>(p.x-r.x)*Math.sin(r.yaw)+(p.z-r.z)*Math.cos(r.yaw);
export const across=(r,p)=>(p.x-r.x)*Math.cos(r.yaw)-(p.z-r.z)*Math.sin(r.yaw);
export const place=(r,s,l=0)=>({x:r.x+s*Math.sin(r.yaw)+l*Math.cos(r.yaw),z:r.z+s*Math.cos(r.yaw)-l*Math.sin(r.yaw)});
// The finished height at a distance up the ramp.
export const grade=(r,s)=>s<0?0:Math.min(r.level,s*r.level/r.run);

// What was drawn, as a ramp a loaded machine can climb.
export function rampFrom(a,b,level){
 const d=Math.hypot(b.x-a.x,b.z-a.z);
 return {x:a.x,z:a.z,yaw:d>.2?Math.atan2(b.x-a.x,b.z-a.z):-Math.PI/2,level,
  run:Math.max(level/STEEP,Math.min(level/GENTLE,d>.2?d-LANDING:level/EASY))};
}
// The spots that have to reach their height. The sides slope off by themselves.
export function rampPoints(r){
 const out=[],n=r.run+LANDING+2;
 for(let j=Math.ceil((r.z-n)*4);j<=(r.z+n)*4;j++)for(let i=Math.ceil((r.x-n)*4);i<=(r.x+n)*4;i++){
  const p={x:i/4,z:j/4},s=along(r,p);
  if(s>=0&&s<=r.run+LANDING&&Math.abs(across(r,p))<=WIDE)out.push({...p,top:grade(r,s)});
 }
 return out;
}
// Everything the dirt will cover, sloping sides and all.
export const spread=(r,s,l)=>{
 const end=r.run+LANDING,c=Math.max(0,Math.min(end,s)),off=Math.hypot(Math.max(0,Math.abs(l)-WIDE),Math.max(0,s-end));
 return s<0?0:Math.max(0,grade(r,c)-lean*off);
};
export function rampKg(soil,r){
 let kg=0;const n=r.run+LANDING+3;
 for(let j=Math.ceil((r.z-n)*4);j<=(r.z+n)*4;j++)for(let i=Math.ceil((r.x-n)*4);i<=(r.x+n)*4;i++){
  const p={x:i/4,z:j/4},h=spread(r,along(r,p),across(r,p));
  kg+=Math.max(0,h-Math.max(0,soil.height(p.x,p.z)))*area*loose;
 }
 return kg;
}

// The lip slumps a little after the blade has gone, so the top is laid on a
// few inches proud.
const guided=(r,f)=>({...f,edge:(x,z)=>{const s=along(r,{x,z});return grade(r,s)+PROUD*Math.max(0,Math.min(1,s/r.run*2-1))},along:(x,z)=>x*Math.sin(f.yaw)+z*Math.cos(f.yaw)});
// The next pass, worked out from where the dirt is now.
export function rampPass(soil,plan,at,site,avoid=[]){
 const r=plan.ramp,found=[],end=r.run+LANDING;
 const need=plan.points.map(p=>({s:along(r,p),l:across(r,p),kg:Math.max(0,p.top-soil.height(p.x,p.z)-.03)*area*loose}));
 const want=need.reduce((n,p)=>n+p.kg,0);if(want<1)return null;
 // Aim at the low end from straight behind, or a little from either side.
 for(const turn of [0,.08,-.08,.16,-.16,.24,-.24])for(let o=-.9;o<=.91;o+=.3){
  const yaw=r.yaw+turn,sin=Math.sin(yaw),cos=Math.cos(yaw),hub=place(r,turn?.8:0,o),O=hub.x*cos-hub.z*sin,S=hub.x*sin+hub.z*cos;
  let have=0,begin=null;
  for(let d=.2;d<11;d+=.25){
   let row=0;
   for(let l=-1.6;l<=1.61;l+=.4)row+=soil.looseHeight(hub.x-d*sin+l*cos,hub.z-d*cos-l*sin);
   row*=.25*.4*loose;if(row<3)continue;
   have+=row;begin=-d;
  }
  if(begin===null||have<50)continue;
  const stop=(end+.35)/Math.cos(turn),b=begin-.35,sx=hub.x+(b-BLADE.face)*sin,sz=hub.z+(b-BLADE.face)*cos;
  found.push({yaw,o:O,turn,have,want,begin:S+b,end:S+stop,m0:S,start:{x:sx,z:sz},length:stop-b,
   score:Math.min(have,plan.bite)*Math.exp(-Math.max(0,have-plan.bite)/6000)*(1-.9*Math.abs(turn))*(1-.15*Math.abs(o))});
 }
 found.sort((a,b)=>b.score-a.score);
 for(const f of found){
  if(avoid.some(a=>Math.hypot(a.start.x-f.start.x,a.start.z-f.start.z)<.3&&Math.cos(a.yaw-f.yaw)>.998))continue;
  if(!turning(f.start,site.blocks)||!laneClear(f.start.x,f.start.z,f.yaw,f.length,site)||!even(soil,f.start,f.yaw,.3))continue;
  return guided(r,f);
 }
 return null;
}

// Once the ramp has its shape, the operator cleans up. First the ridges that
// spilled round the ends of the blade are swept in to the middle and taken up
// the ramp, then the corners are folded in along the sides, and last the
// surface is graded from side to side.
export function tidyPass(soil,plan,site,done){
 const r=plan.ramp,end=r.run+LANDING,found=[];
 const line=(s,l,turn,from,to,score,extra)=>{
  const yaw=r.yaw+turn,sin=Math.sin(yaw),cos=Math.cos(yaw),hub=place(r,s,l),O=hub.x*cos-hub.z*sin,S=hub.x*sin+hub.z*cos;
  found.push({yaw,o:O,turn,begin:S+from,end:S+to,m0:S,have:score,start:{x:hub.x+(from-BLADE.face)*sin,z:hub.z+(from-BLADE.face)*cos},length:to-from,score,...extra});
 };
 if(done.sweeps<9)for(let k=-9;k<=9;k++)for(let s=-3.5;s<=.01;s+=.5)for(const l of [-2.2,-1.6,-1,-.5,0,.5,1,1.6,2.2]){
  const turn=k*.09,slant=Math.abs(turn)>.25;if(!slant&&Math.abs(turn)>.2||(slant?l*turn>0:Math.abs(l)>1))continue;
  // A slanting sweep stops before the blade's corner reaches the ramp.
  if(slant?s>-1.7*Math.sin(Math.abs(turn))-.2:s<-.01)continue;
  const sin=Math.sin(r.yaw+turn),cos=Math.cos(r.yaw+turn),hub=place(r,s,l);let kg=0,from=null;
  for(let d=.1;d<9;d+=.25){
   let row=0;for(let u=-1.6;u<=1.61;u+=.4){const p={x:hub.x-d*sin+u*cos,z:hub.z-d*cos-u*sin},h=soil.looseHeight(p.x,p.z);if(h>.03)row+=h*(slant?Math.min(1,Math.max(0,Math.abs(across(r,p))-.9)):1)}
   row*=.1*loose;if(row>4){kg+=row;from=-d}
  }
  if(from===null||kg<150)continue;
  if(done.list.some(q=>q.slant===slant&&Math.abs(q.l-l)<(slant?.55:.9)&&Math.abs(q.turn-turn)<(slant?.5:.15)&&kg<q.kg*1.4))continue;
  line(s,l,turn,from-.8,slant?.25:(end+.5)/Math.cos(turn),kg*(slant?.8:1)*(1-.3*Math.abs(turn)),{key:{slant,s,l,turn,kg},sweep:true});
 }
 found.sort((a,b)=>b.score-a.score);
 // Then fold what trails from the corners in along the sides, slanting inward
 // where something parked is in the way.
 if(!found.length)for(const turn of [0,.12,.24,.36,.48])for(const side of [1,-1])for(const l of [2.8,2.4]){
  if(done.tucks.includes(side))continue;
  const a=-side*turn,sin=Math.sin(r.yaw+a),cos=Math.cos(r.yaw+a),hub=place(r,-1,side*l);let kg=0,from=null;
  for(let d=-1;d<7;d+=.25)for(let u=-1.6;u<=1.61;u+=.4){const p={x:hub.x-d*sin+u*cos,z:hub.z-d*cos-u*sin},h=along(r,p)<0?soil.looseHeight(p.x,p.z):0;if(h>.03){kg+=h*.1*loose;from=-d}}
  if(kg>40)line(-1,side*l,a,from-.8,(r.run+1)/Math.cos(a),-turn,{tuck:side,skim:true});
 }
 // Last, skim the surface: both edges, then the middle.
 const skims=[1,-1,0];
 if(done.skims<skims.length)line(0,skims[done.skims],0,-3.5,end+.5,0,{skim:true});
 for(const f of found){
  if(!turning(f.start,site.blocks)||!laneClear(f.start.x,f.start.z,f.yaw,f.length,site)||!even(soil,f.start,f.yaw,.45))continue;
  if(f.tuck)done.tucks.push(f.tuck);else if(f.skim)done.skims++;else{done.sweeps++;done.list.push(f.key)}
  return guided(r,f);
 }
 return null;
}

// The mound a drag started from, as its middle and how far it reaches.
function moundAt(soil,a){
 let kg=0,x=0,z=0,r=0;const found=[];
 for(let j=-14;j<=14;j++)for(let i=-14;i<=14;i++){
  const p={x:(Math.round(a.x*4)+i)/4,z:(Math.round(a.z*4)+j)/4},h=soil.looseHeight(p.x,p.z);
  if(h>.08&&Math.hypot(i,j)<=14){kg+=h;x+=h*p.x;z+=h*p.z;found.push(p)}
 }
 if(kg<4)return null;
 x/=kg;z/=kg;for(const p of found)r=Math.max(r,Math.hypot(p.x-x,p.z-z));
 return {x,z,r};
}
// Plan it. `a` is where the drag began and `b` where it ended.
export function planRamp(soil,a,b,ft,tools,site){
 const level=ft*.3048,m=moundAt(soil,a);
 let r=rampFrom(m??a,b,level);
 // Dragging out of a mound means the ramp starts where the mound stops.
 if(m){
  let s=0;for(let d=0;d<5;d+=.25)for(const l of [-1,0,1]){const p=place(r,d,l);if(soil.looseHeight(p.x,p.z)>.08)s=d+.5}
  r=rampFrom(place(r,s),b,level);r.yaw=Math.atan2(b.x-m.x,b.z-m.z);
 }
 const plan={raise:true,ramp:r,ft,level,depth:0,points:rampPoints(r),kg:0,total:0,radius:m?.r??0,bite:4500,
  center:place(r,r.run/2),to:m?{x:m.x,z:m.z}:{x:a.x,z:a.z},source:{pits:[{...m??{x:a.x,z:a.z,r:0},depth:0}],grown:4}};
 const fail=error=>({...plan,error});
 if(tools!=='all')return fail('A ramp needs the bulldozer. Choose All tools.');
 if(!m)return fail('Start on a mound of dirt and drag away from it');
 plan.total=plan.kg=missing(soil,plan);
 const top=r.run+LANDING+1.3;
 for(let s=0;s<=top;s+=.25)for(let l=-3;l<=3;l+=.25){
  const p=place(r,s,l),h=spread(r,s,l);if(h<.05)continue;
  if(!inGround(p.x,p.z))return fail('Keep the ramp on bare dirt, clear of the excavator');
  const y=soil.height(p.x,p.z);
  if(y>h+.35)return fail('There is a pile in the way. Aim somewhere flat.');
  if(y<-.2)return fail('There is a hole in the way. Fill it first.');
 }
 let have=0;
 for(let s=-9;s<0;s+=.25)for(let l=-2.5;l<=2.5;l+=.25){const p=place(r,s,l);have+=soil.looseHeight(p.x,p.z)*area*loose}
 const short=rampKg(soil,r)*1.05-have;
 if(short>0)return {...plan,error:'short',short};
 if(!rampPass(soil,plan,{},site))return fail('The bulldozer has no room to line up there');
 return {...plan,checking:true,options:[]};
}
// How high it came out, across the top of the slope.
export function crestHeight(soil,r){
 let h=0;for(const l of [-1,-.5,0,.5,1]){const p=place(r,r.run,l);h+=soil.height(p.x,p.z)/5}
 return h;
}
// Where the machine stands to start up it, and how far up it goes.
export const foot=r=>({...place(r,-BLADE.face-.7),yaw:r.yaw});
export const crest=r=>place(r,r.run+LANDING-2.3);
