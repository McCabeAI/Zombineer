// Dimensions on the ground after the rollover. The frame still runs along
// +Z. Model in truck coordinates and roll the whole assembly onto its side.
export const rolledSizes={sideTruck:[3.5,7.8],sideTanker:[3.55,8.2],sideVan:[2.22,5.16]};
const H=Math.PI/2,iron='#394446',tyre='#22262b',steel='#899696',ash='#302d2c';
const orange='#eb7229',cream='#f5e7be',rust='#965036',soot='#453831';

function wreck(k,lod,v,type){
 const van=type==='sideVan',tank=type==='sideTanker',hot=v===3;
 const [width,length]=rolledSizes[type],front=length/2,edge=van?1.06:1.24;
 const near=lod===0,mid=lod<2,n=near?16:mid?10:8;
 const paint=(van?['#dfb34b','#81a6a4','#dac6a6',soot]:['#2a8695','#c65332','#568aba',soot])[v];
 const panel=hot?'#63534a':van?paint:'#e5debf',trim=hot?'#85604a':cream;
 const stripe=van?['#ad4233','#135769','#b4702a',rust][v]:tank?(hot?rust:'#cb4326'):paint;
 const box=(x,y,z,w,h,d,c,b=0,rx,ry,rz)=>k.box(x,y,z,w,h,d,c,near?b:0,rx,ry,rz);
 const disc=(x,y,z,r,w,c)=>k.cyl(x,y,z,r,w,c,n,0,0,H);
 const drum=(y,z,r,d,c)=>k.cyl(0,y,z,r,d,c,n,H);

 // Directional exposed-metal gouges on the upward-facing side.
 function gouges(x,y,z,span){
  if(!near)return;
  for(const [i,offset] of [0,.092,-.08,.171].entries()){
   const a=y+offset,b=z+i*.04;
   k.tri([x,a,b],[x,a+(i?.039:.089),b+.084],[x,a-.14*span,b+span*[1,.65,.84,.34][i]],
     hot?(i===2?rust:ash):i===1?rust:steel);
  }
 }
 function chassis(){
  const r=van?.395:.545,t=van?.3:.42,rail=van?.52:.68;
  const rear=-front+(van?.97:1.1),nose=front-(van?.85:1.19);
  box(0,rail+.12,0,van?1.62:2.05,.27,length-.48,hot?ash:iron,.07);
  for(const x of [-.52,.52])box(x,rail-.1,0,.16,.21,length-.44,hot?soot:'#546062');
  if(mid){
   const middle=(rear+nose)/2;
   drum(r-.055,middle,.072,nose-rear,steel);
   box(0,r+.07,nose-.45,.68,.33,.99,hot?rust:steel,.092);
   for(const f of [.3,.6])box(0,rail-.025,rear+f*(nose-rear),1.68,.12,.115,tyre);
   if(near){
    box(.62,r+.06,.38,.52,.36,van?.78:1.31,hot?soot:steel,.099);
    k.rod([-.72,r,-front+.12],[-.72,r,middle+.6],.062,iron);
    k.rod([-.72,r,middle+.6],[-.41,r,nose],.062,iron);
    k.rod([-.72,r,middle-.61],[-.72,r,middle+.39],.134,hot?rust:steel);
   }
  }
  for(const z of van?[rear,nose]:[rear,rear+1.21,nose]){
   disc(0,r,z,.09,edge*1.76,steel);
   if(mid)k.ball(0,r,z,.31,.23,.317,hot?iron:'#60685f');
   for(const s of [-1,1]){
    // The leading hub was bent inwards by the impact.
    const hit=s>0&&z===nose;
    k.group(s*(edge-t/2),r,z,0,hit?(v===2?-.46:.3):0,0,()=>{
     disc(0,0,0,r,t,tyre);
     if(s<0||!mid)return;
     disc(t/2,0,0,r*.625,.04,hot?'#776257':steel);
     disc(t/2+.022,0,0,r*.38,.047,iron);
     if(near){
      disc(t/2+.056,0,0,r*.19,.046,hot?rust:trim);
      for(const j of [-1,1])disc(j*t*.23,0,0,r+.005,.029,'#333435');
     }
    });
   }
  }
 }

 function cab(){
  const end=front-.33,tail=front-(van?2.58:2.32),top=van?1.95:2.77;
  const sill=van?1.17:1.72,base=van?.58:.88,w=edge-.105;
  const bend=end-(van?.63:.25),roof=bend-(van?.49:.19),d=bend-tail;
  box(0,(base+sill)/2,(tail+end)/2,w*2,sill-base,end-tail,paint,.12);
  // A broken door window, folded windshield pillar and crushed hood.
  box(0,(sill+top)/2,(tail+roof)/2,w*1.86,top-sill,roof-tail,hot?'#242526':'#234755',.075);
  box(0,top,(tail+roof)/2,w*2,.139,roof-tail+.12,trim,.055,.047);
  const a=[w-.073,sill,bend],b=[w-.16,top,roof];
  k.beam(a,b,.114,.112,paint);
  box(w-.058,(sill+top)/2,tail+.071,.129,top-sill,.15,paint);
  box(w-.021,sill,(tail+bend)/2,.094,.105,d,trim);
  box(0,sill+.053,(bend+end)/2,w*1.91,.14,end-bend+.02,paint,.05,-.17);
  box(0,base-.057,end+.039,w*2.04,.204,.201,hot?iron:steel,.055,0,.122,.056);
  if(!mid)return;
  box(0,(sill+base)/2,end,w*1.25,.376,.074,tyre,.04);
  box(-w*.776,(sill+base)/2,end,.193,.153,.091,trim,.04);
  box(w+.009,sill-.186,tail+.31,.053,.069,.245,steel);
  box(w*.93+.01,(sill+top)/2,tail+(roof-tail)*.61,.067,.57*(top-sill),d*.39,tyre);
  if(near){
   for(const f of [-.09,0,.09])box(0,(sill+base)/2+f,end+.041,w,.025,.018,steel);
   k.beam([0,sill,bend],[0,top,roof],.054,.051,iron);
   for(const [rise,run] of [[.27,.25],[.21,-.24],[-.19,.19],[-.22,-.14],[.034,-.13]]){
    k.beam([w*.93+.049,sill+.46*(top-sill),tail+.52*d],
     [w*.93+.049,sill+(.46+rise)*(top-sill),tail+(.52+run)*d],.022,.018,steel);
   }
   // Torn paint exposing metal and rust on the upturned door.
   gouges(w+.016,sill-.29,bend-.71,.68);
  }
 }

 function trailer(){
  const z=-1.17,d=length-2.78,lo=z-d/2,hi=z+d/2;
  if(tank){
   const y=2.164,r=1.202;
   drum(y,z,r,d,panel);
   drum(y,z,r+.014,d*.2,stripe);
   if(mid){
    box(r+.03,y,z,.041,.59,.59,trim,0,H/2);
    box(r+.06,y,z,.041,.438,.438,stripe,0,H/2);
   }
   for(const side of [-1,1]){
    drum(y,z+side*d*.39,r+.038,.119,hot?ash:iron);
    if(!mid)continue;
    k.cyl(0,3.38,z+side*1.15,.3,.139,iron,10);
    k.cyl(0,3.454,z+side*1.15,.23,.039,steel,10);
    if(near){
     box(side*.317,2.072,lo-.053,.062,2.11,.103,iron);
     for(let j=0;j<4;j++)box(0,2.05+side*(.149+j*.295),lo-.055,.65,.052,.084,iron);
     gouges(r+.008,y,z+side*1.45-.42,.81);
    }
   }
   return;
  }
  // A recessed compartment behind the torn panel. Fold the lips in opposite
  // directions so the opening has a silhouette and casts its own shadow.
  box(-.32,2.226,z,1.84,2.4,d,hot?ash:'#454440',.095);
  for(const y of [1.09,3.362])box(0,y,z,2.45,.162,d+.018,panel,.068);
  for(const u of [lo+.054,hi-.054])box(0,2.226,u,2.44,2.345,.122,panel,.046);
  if(mid){
   for(const u of [z-.74,z+.01,z+.75])box(.648,2.23,u,.104,2.21,.097,iron);
   for(const s of [-1,1]){
    box(s*.563,2.225,lo-.049,1.075,2.156,.08,hot?soot:steel);
    box(s*.148,2.225,lo-.103,.07,1.583,.061,iron);
   }
  }
  const right=z+(v===1?.68:-.18);
  const levels=[[1.07,.08,.16],[1.54,-.04,.48],[1.96,-.48,.18],[2.026,-.54,.16],
   [2.38,-.28,.43],[2.509,-.42,.62],[2.92,-.17,.31],[3.378,.08,.12]];
  for(const s of [-1,1]){
   const end=s<0?lo:hi;
   for(let i=1;i<levels.length;i++){
    const point=(j,fold)=>{
     const row=levels[j],u=right+row[s<0?1:2];
     return fold===0?[1.227,row[0],end]:fold===1?[1.227,row[0],u+s*.31]:
      [1.227+s*(j===0||j===7?.016:j%2?.168:.257),row[0],u];
    };
    const col=i===4||i===5?stripe:panel;
    for(const j of [0,1]){
     const a=point(i-1,j),b=point(i,j),c=point(i,j+1),e=point(i-1,j+1);
     if(s===-1)k.quad(a,b,c,e,col);
     else k.quad(a,e,c,b,col);
     if(near&&j)k.rod(c,e,.032,hot?rust:steel,5);
    }
   }
   if(mid)box(1.226,2.232,end-s*.092,.047,2.393,.097,iron);
   gouges(1.241,1.68+s*.165,end-s*.939-.57,1.19);
   if(near)for(let j=0;j<3;j++)box(0,3.449,z+s*(j+.45)*.84,2.27,.039,.075,hot?soot:steel);
  }
 }

 function vanBody(){
  box(0,1.356,-1.237,2.12,1.629,2.484,panel,.135);
  box(1.068,1.299,-1.245,.034,.242,2.366,stripe);
  if(mid){
   box(1.066,1.475,-1.857,.031,1.214,.043,hot?iron:steel);
   box(1.076,1.522,-1.425,.039,.062,.263,tyre);
   box(.98,.838,-2.477,.118,.256,.038,'#9a3825');
   for(const s of [-1,1]){
    box(s*.446,1.647,-2.492,.728,.55,.045,tyre);
    box(s*.05,1.35,-2.5,.051,1.416,.06,iron);
   }
  }
  if(near){
   box(1.068,1.883,-.937,.04,.06,1.651,steel);
   gouges(1.091,1.763,-2.23,.832);
   for(const s of [-1,1])box(.588*s,2.172,-1.23,.093,.037,2.238,hot?iron:steel);
  }
 }

 k.group(width/2-.01,edge,0,0,0,H,()=>{
  chassis();
  cab();
  if(hot&&mid){
   // Heat discoloration around the window frame and ruined engine bay.
   const y=van?.95:1.31;
   for(const [dy,dz,r] of [[0,0,.3],[.12,.16,.166],[.06,-.16,.162]]){
    disc(edge-.098,y+dy,front-.758+dz,r*(van?.64:1),.043,ash);
   }
  }
  if(van)vanBody();
  else trailer();
 });
}

export const rolledModels={};
for(const type of Object.keys(rolledSizes)){
 rolledModels[type]=(k,lod=0,v=0)=>wreck(k,lod,v,type);
}
