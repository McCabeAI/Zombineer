import {ruin} from './decay.js';

const {sin,cos,PI}=Math;
const sides=[-1,1],soot='#2c2728',char='#473a34',oak='#865332',rust='#ad5939',ash='#8b7968';
const sizes=[[2.8,2.2],[4.1,3.3],[2.3,1.9],[4.2,3]];

// The firebox survives the walls. The flue has a dark open throat even at
// the furthest ground zoom, where most of the masonry is a single mesh.
function stack(k,l,x,z,h){
 k.box(x,.92,z,1.6,1.84,1.1,'#9e533b');
 k.box(x,.85,z+.57,.97,1.14,.08,'#211d1d');
 k.box(x,1.76,z,1.75,.25,1.22,'#b47a59');
 k.box(x,(h+1.8)/2,z,1,h-1.8,.92,'#984c35');
 k.box(x,h,z,1.26,.28,1.15,char);
 k.box(x,h+.14,z,.72,.046,.62,soot);
 if(l===2)return;
 for(let y=2.04,i=0;y<h-.19;y+=.31,i++){
  k.box(x,y,z,1.02,.045,.94,'#6f4538');
  k.box(x+(i%2?.23:-.14),y+.15,z+.467,.39,.23,.03,i%3?'#b76745':'#753a2e');
 }
 for(const s of sides)k.box(x+s*.64,.89,z+.56,.25,1.21,.08,'#bd724f');
}

// Unburnt wood shows through at the foot of the studs and the broken ends.
function timber(k,l,shed,w,d){
 const post=(x,z,h)=>{
  k.box(x,h/2,z,.26,h,.26,soot);
  if(l!==2){
   k.box(x,.32,z,.28,.42,.28,oak);
   k.box(x,h,z,.24,.064,.24,ash);
  }
 };
 for(const s of sides){
  const height=shed?(s>0?2.44:.81):2.62;
  post(s*w,-d,height);
  post(s*w,d,shed&&s>0?height:.76);
  k.box(s*(w*.5+.33),.36,d,w-.66,.32,.23,char);
  for(let i=0;i<(s>0&&shed?6:2);i++)
   k.box(s*w,.39+.32*i,0,.19,.301,2*d-.21,i===0?oak:char);
  if(!shed){
   k.beam([s*w,2.57,-d],[0,4,-d],.22,.25,char);
   k.beam([s*w,2.54,-d],[s*w*.45,.38,d*.74],.27,.24,soot);
   k.beam([s*w,2.61,-d],[s*w,1.98,-d*.35],.21,.25,soot);
  }
 }
 for(let i=0;i<10;i++){
  const t=(i+.5)/10,x=(t-.5)*2*w;
  const h=(shed?.4+t*1.61:1.21+1.17*cos(4*t)**2)+.32*sin(11*i);
  k.box(x,h/2+.16,-d,w*.197,h,.17,i%3?'#664538':char);
  if(l<2)k.box(x,h+.15,-d,w*.2,.14,.2,soot);
 }
 if(!shed){
  k.box(0,2.5,-d,2*w,.27,.24,soot);
  k.box(0,3.21,-d,.23,1.53,.24,char);
  stack(k,l,-w+.46,-d+.58,4.62);
 }else{
  k.box(w,2.39,0,.29,.24,2*d+.37,soot);
  k.beam([w,2.42,-d],[-w,.76,-d],.22,.2,char);
 }
 // A corner of the tin roof has folded down into the shell.
 const left=shed?-1.56:-2.2,right=shed?w:.26;
 const rise=shed?2.04:.53;
 k.group((left+right)/2,.49+rise/2,shed?0:.47,0,0,Math.atan2(rise,right-left),()=>{
  const length=Math.hypot(right-left,rise)+.3;
  for(let i=-1;i<=1;i++){
   const z=i*d*.58,span=i===1?length*.69:length;
   k.box((length-span)/2,0,z,span,.12,d*.57,i===1?char:i?rust:'#835038');
   if(l<2)k.box((length-span)/2,.08,z-d*.22,span,.074,.09,soot);
  }
 });
 if(!l)for(const s of sides)for(const z of [-d,d])
  k.cyl(s*w,.39,z+.15,.069,.063,'#ac8f69',6,PI/2);
}

function garage(k,l,w,d){
 // Exposed arched ribs retain only a few sheets of the barrel roof.
 const sheet='#507379',rib='#39434a',h=2.84;
 for(const s of sides){
  k.box(s*w,.51,0,.34,1.02,2*d,ash);
  for(const z of [-d,0,d]){
   k.box(s*w,h/2,z,.32,h,.35,soot);
   k.box(s*w,h,z,.44,.37,.52,rust);
   if(l<2)k.cyl(s*w,h,z+.26,.106,.092,ash,6,PI/2);
  }
  k.box(s*w,h,0,.29,.25,2*d+.2,rib);
  k.beam([s*w,h,-d],[s*w,.95,.2],.14,.2,char);
 }
 k.box(0,h/2,-d,2*w,h,.31,'#826757');
 for(let i=-1;i<=1;i++){
  k.box(i*2.42,1.74,-d,1.92,1.08,.4,soot);
  if(l<2){
   k.box(i*2.42,1.74,-d,.12,1.16,.55,ash);
   k.box(i*2.42,1.18,-d,2.03,.13,.61,char);
  }
 }
 const arc=(a,z)=>[w*sin(a),h+1.79*cos(a),z];
 const n=l===2?6:12;
 for(let i=0;i<n;i++){
  const a=PI*(i/n-.5),b=a+PI/n;
  for(const z of [-d,0,d]){
   if(z===d&&i>=n/3&&i<n*.82)continue;
   k.beam(arc(a,z),arc(b,z),.21,.23,rib);
  }
  const end=i<n/3?d*(i%2?.33:.69):i<n*.58?-d*.67:i<n*.84?-d:d*.38;
  if(end===-d)continue;
  k.quad(arc(a,end),arc(b,end),arc(b,-d),arc(a,-d),i%3?sheet:'#406069');
  k.quad(arc(a,-d),arc(b,-d),arc(b,end),arc(a,end),rib);
  if(!l)k.beam(arc(a,end),arc(a,-d),.07,.08,rib);
 }
 k.group(w,2.78,1.26,0,0,.57,()=>{
  for(let i=-2;i<=2;i++){
   const len=4.29+.29*sin(i*8);
   k.box(-len/2,0,i*.69,len,.13,.67,i===1?char:sheet);
   if(l<2)k.box(-len/2,.09,i*.69-.26,len,.08,.086,rib);
  }
 });
}

function burnout(k,l,v=0){
 const [w,d]=sizes[v];
 if(v===3){
  ruin(k,l,0,w*2,d*2,5.83,0,'#bd956c','#914931');
  stack(k,l,w-1.17,-d+.78,5.72);
 }else{
  k.box(0,.12,0,2*w+.54,.24,2*d+.56,ash);
  k.box(0,.25,0,2*w+.23,.09,2*d+.21,soot);
  if(v===1)garage(k,l,w,d);
  else timber(k,l,v===2,w,d);
 }
 k.box(0,.13,d+.48,1.67,.26,.67,'#998674');
 if(l<2)k.box(0,.068,d+.96,1.83,.136,.36,ash);
}

function hillside(k,l){
 // Tuck the entrance into a break in the slope. Carry the same turf across
 // the lintel, with only the edge of its concrete collar exposed below.
 const rows=[[0,1,1],[.77,.89,.9],[2.18,.68,.71],[2.87,.47,.56],[3.2,.29,.31]];
 const n=l===2?12:20;
 let prev;
 for(const [y,w,d] of rows){
  const row=[];
  for(let i=0;i<n;i++){
   const a=i*2*PI/n,s=1+.063*sin(a*3+.45)+.045*cos(a*5);
   row.push([6.14*w*s*sin(a)-.27*y,y*(1+.036*sin(3*a)),4.53*d*s*cos(a)-.35]);
  }
  if(prev)for(let i=0;i<n;i++){
   const j=(i+1)%n;
   k.quad(prev[i],prev[j],row[j],row[i],y<1?'#627642':y<2.5?'#778d48':i%4?'#93a852':'#879f51');
  }
  prev=row;
 }
 for(let i=0;i<n;i++)k.tri([-.84,3.29,-.55],prev[i],prev[(i+1)%n],'#97ad58');
 const steel='#48564f',edge='#788170',mortar='#9f9a7c';
 // The front stands proud of the toe. The cambered top disappears into turf.
 k.box(0,1.28,2.91,3.45,2.56,3.28,mortar,l===2?0:.21);
 k.box(0,2.53,2.83,3.76,.33,3.63,'#667044',l===2?0:.15);
 k.box(0,2.73,2.63,3.64,.23,3.56,'#82994a',l===2?0:.11);
 k.box(0,1.15,4.57,1.95,2.32,.23,'#323c37');
 k.box(0,1.16,4.69,1.66,2.14,.12,steel,l===2?0:.06);
 k.box(0,.09,4.95,2.19,.18,.63,'#908f78');
 for(const s of sides){
  k.box(s*1.37,1.18,4.45,.57,2.36,.49,'#afa88c');
  for(let i=0;i<3;i++){
   const h=.86-.15*i+.11*s;
   k.ball(s*(1.94+i*.83),h,4.04-i*.39,.87,h,.73,i%2?'#526933':'#79923b',6);
  }
 }
 k.cyl(-2.47,3.18,-.81,.19,1.43,steel,8);
 k.cyl(-2.47,3.92,-.81,.34,.15,edge,8);
 if(l===2)return;
 for(const [x,y,z] of [[-1.43,2.78,3.2],[1.16,2.78,2.7],[-3.19,2.34,.44],[2.84,2.46,-.37]])
  k.ball(x,y,z,.78,.43,.66,'#708943',6);
 k.box(0,1.21,4.76,1.32,1.73,.06,'#596857');
 k.ring(.21,1.18,4.94,.29,.038,'#a29466',12,5);
 k.cyl(.21,1.18,4.87,.09,.21,'#89866b',8,PI/2);
 for(let i=0;i<3;i++){
  const a=i*2*PI/3;
  k.rod([.21,1.18,4.94],[.21+.29*sin(a),1.18+.29*cos(a),4.94],.029,edge,5);
  k.cyl(-.83,.44+i*.69,4.8,.082,.29,edge,6);
 }
 if(!l){
  for(const s of sides)for(let i=0;i<5;i++)
   k.cyl(.894*s,.32+i*.43,4.72,.04,.08,'#b1a586',6,PI/2);
  for(let i=0;i<3;i++)k.cyl(-2.47,3.66+i*.08,-.81,.22,.04,edge,8);
 }
}

export function paintRemnant(g,type,v=0){
 const burnt=type==='burnout',[w,d]=burnt?sizes[v]:[5.3,4.7];
 g.save();g.scale(w+2.1,d+2.2);
 const margin=g.createRadialGradient(0,0,.33,0,0,1);
 margin.addColorStop(0,burnt?'#362821ef':'#566a3a9a');
 margin.addColorStop(1,'#49332000');
 g.fillStyle=margin;g.fillRect(-1,-1,2,2);g.restore();
 g.save();g.lineCap='round';
 g.beginPath();g.moveTo(0,5.5);g.lineTo(.13,d+.71);g.lineTo(0,d);
 g.lineWidth=1.31;g.strokeStyle=burnt?'#ba996ca8':'#b69c6575';g.stroke();
 if(burnt)for(let i=0;i<14;i++){
  const a=i*.45;
  g.beginPath();g.ellipse((w+.22)*cos(a),(d+.36)*sin(a),.63+.13*(i%4),.44,a,0,PI*2);
  g.fillStyle=i%4?'#46312265':'#8d806454';g.fill();
 }
 g.restore();
}

export const remnantModels={burnout,hillside};
export const remnantShadows={burnout:[4.44,3.37],hillside:[5.86,4.14]};
