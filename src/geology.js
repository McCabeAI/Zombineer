// Scenic meshes only. One fixed profile per landmark keeps the silhouette
// and major ledges in the same place across zoom levels.
const {sin,cos,PI}=Math;
const tau=2*PI;
const rust=['#9e432c','#bd5533','#d16b3d','#e88a50','#f7ac65','#ffd18a'];
const slate=['#464154','#5e5965','#766f71','#91877e','#b2a28c','#d5c2a6','#dbe3de','#fff5e3'];
const iron=['#362f39','#5e4040','#93492b','#cc6230','#df8d46','#ffbd78'];
const timber='#b16b34',beam='#734026',wood='#d99854',metal='#34404a',ochre='#ffb736';

// Radial rings follow the same flutes from foot to crest, with small
// variations at each height. The colour changes follow the bedding planes.
// Each row is [fraction of height, radius, colour, offset X, offset Z].
function stone(k,x,z,w,d,h,rows,palette,n,seed){
  let last,top;
  for(const [t,r,ink,dx=0,dz=0] of rows){
    const ring=[];
    for(let j=0;j<n;j++){
      const a=tau*j/n+seed+.054*sin(t*4+seed);
      const flute=.901+.071*sin(5*a+seed)+.028*cos(a*3-t*4);
      const tilt=t*(1-.025*(1+cos(a*2+seed+t)));
      ring.push([x+w*(flute*r*sin(a)+dx),h*tilt,z+d*(flute*r*cos(a)+dz)]);
    }
    if(last)for(let j=0;j<n;j++){
      const next=(j+1)%n;
      const shade=ink>0 && ink<6 && (j+Math.floor(seed))%5===0?ink-1:ink;
      k.quad(last[j],last[next],ring[next],ring[j],palette[shade]);
    }
    last=ring;
    top=[x+w*dx,h*t,z+d*dz];
  }
  for(let j=0;j<n;j++)k.tri(top,last[j],last[(j+1)%n],palette[rows.at(-1)[2]]);
}

function boulder(k,x,z,w,d,h,l,v,p=slate){
  const a=.091*cos(v*7),b=.08*sin(v);
  const rows=[[0,1,0],[.56,.906,2,a*.6],[1,.416,4,a,b]];
  if(!l){
    rows.splice(1,0,[.176,.992,1]);
    rows.splice(3,0,[.864,.72,3,a]);
  }
  stone(k,x,z,w,d,h,rows,p,[8,6,4][l],v);
}
export function gravel(k,l,v,p=slate,s=1){
  boulder(k,0,-.25*s,1.47*s,1.34*s,(1.52+.33*cos(v))*s,l,v,p);
  if(l===2)return;
  boulder(k,-1.23*s,.43*s,.736*s,.857*s,.82*s,l,v+.45,p);
  boulder(k,1.032*s,.607*s,.844*s,.894*s,1.032*s,l,v+2,p);
  if(!l)boulder(k,-.22*s,s,.563*s,.418*s,.419*s,1,v-.9,p);
}
function granite(k,l=0,v=0){gravel(k,l,v,slate)}
function sandstone(k,l=0,v=0){gravel(k,l,v,rust)}

function mesa(k,l=0,v=0){
  function bluff(x,z,w,d,h,seed) {
    const profile=[[0,1,0],[.302,.768,2],[.88,.652,1],[1,.624,4]];
    if(l<2){
      profile.splice(2,0,[.382,.759,3],[.406,.69,4],[.651,.672,2],[.723,.687,3]);
      profile.splice(-1,0,[.918,.74,2],[.97,.729,3]);
    }
    stone(k,x,z,w,d,h,profile,rust,[12,8,6][l],seed);
  }
  const s=v%2?-1:1;
  bluff(-1.27*s,-.85,4.45,4.1,[8.04,5.58,7.25][v%3],v+.21);
  bluff(2.64*s,-.11,3.32,3.49,[4.48,7.2,6.53][v%3],v+.752);
  if(l===2)return;
  bluff(-3.58*s,1.51,2.23,1.612,3.52+.78*sin(v*2),v+1.83);
  boulder(k,-.63,2.49,2.752,2.19,2.328,l,v+2,rust);
  if(!l)for(let j=0;j<7;j++) {
    const a=j*.874;
    boulder(k,4.654*sin(a),3.91*cos(a),1.08,.88,.61+.49*(j%3),1,j,rust);
  }
}

function peak(k,l=0,v=0){
  const snowy=v%3!==1;
  function ridge(x,z,w,d,h,lean,seed,ice){
    const cap=ice?7:5;
    const bands=[[0,1,0],[.447,.719,2,lean*.27],[.751,.409,3,lean*.57],[1,.091,cap,lean,-.106]];
    if(l<2) {
      bands.splice(1,0,[.221,.854,1]);
      bands.splice(-2,0,[.575,.536,3,lean*.457],[.626,.546,4,lean*.49]);
      bands.splice(-1,0,[.83,.347,ice?6:3,lean*.764,-.032]);
    }
    stone(k,x,z,w,d,h,bands,slate,[10,7,5][l],seed);
  }
  const s=v%2?-1:1;
  ridge(-.52*s,-1.421,6.721,5.582,[12.73,9.24,14.15][v%3],-.222*s,v,snowy);
  ridge(3.56*s,.468,4.266,4.078,[8.94,7.84,9.61][v%3],.17*s,v+1,snowy);
  ridge(-4.316*s,1.513,3.364,3.284,6.48+.934*sin(v*3),.19*s,v+3,false);
  if(l===2)return;
  ridge(.273,3.254,3.983,3.606,5.534+1.2*cos(v),.23,v+7,false);
  if(!l)for(let j=0;j<8;j++){
    const a=.777*j;
    boulder(k,6.34*sin(a),5.456*cos(a),1.339,1.364,1.07+.62*(j%4),1,j+.324);
  }
}

function ore(k,l=0,v=0) {
  boulder(k,0,-.303,2.064,1.71,1.767,l,v);
  boulder(k,-1.487,.694,.99,1.12,.898,l,v+1);
  const pieces=[[-.86,.637,.703,1.629],[.11,.92,.723,1.438],[.988,.671,.65,1.865],
    [1.758,.437,.639,1.13],[-1.12,-.327,.617,1.754],[-.47,1.448,.474,.749]];
  for(const [x,z,r,h] of pieces.slice(0,l===2?3:6)){
    const skew=sin(x*4+v)*.243;
    const rows=[[0,.846,0],[.55,1,1],[.83,.871,3,skew],[1,.572,5,skew]];
    stone(k,x,z,r,r,h,rows,iron,l===2?4:6,v+x);
  }
  if(!l) {
    for(let j=0;j<6;j++) {
      const x=sin(2.47*j+v)*1.592;
      boulder(k,x,1.546-.467*cos(j)*cos(j),.323,.354,.309,1,j,iron);
    }
  }
}

function cactus(k,l=0,v=0){
  const h=3.566+.491*cos(v*3),n=[9,7,5][l];
  const jade='#427c52',mint='#5a9e57',pale='#95bb62';
  function stalk(x,y,top,r,tint,bloom){
    k.cyl(x,(top+y)/2,0,r,top-y,tint,n);
    if(l===2)return;
    k.ball(x,top,0,r,r*.936,r,tint,n);
    if(!l)for(let i=0;i<6;i++) {
      const a=i*tau/6;
      k.rod([x+r*.956*sin(a),y,r*.956*cos(a)],[x+r*.956*sin(a),top,r*.956*cos(a)],.026,pale,5);
    }
    if(bloom) {
      k.ball(x,top+r*.916,.054,.161,.197,.148,'#ef4935',7);
      if(!l)k.ball(x,top+r+.131,.073,.079,.087,.067,'#ffd451',6);
    }
  }
  stalk(0,0,h,.328,jade,true);
  for(const s of [-1,1]){
    const y=h*(s*(v%2?1:-1)>0?.526:.331),x=s*.923;
    k.rod([0,y,0],[x,y+.134,0],.246,mint,n);
    if(l<2)k.ball(x,y+.15,0,.248,.242,.243,mint,n);
    stalk(x,y+.123,y+1.24,.244,mint,s>0);
  }
  if(!l){
    boulder(k,.388,.229,.501,.412,.276,1,v,rust);
    boulder(k,-.34,.155,.304,.326,.246,1,v+2,rust);
  }
}

function drybrush(k,l=0,v=0){
  const n=[13,8,4][l];
  for(let j=0;j<n;j++){
    const a=j*2.4+v,s=sin(a),c=cos(a),h=.398+.261*sin(j*3.415+v)+.155,d=.37+.351*(1-h);
    const p=[s*d,h,c*d];
    const color=['#b07b37','#dca64b','#dbc161','#938443'][j%4];
    k.tri([-.164*c,0,.164*s],[.164*c,0,-.164*s],p,color);
    k.tri([.164*c,0,-.164*s],[-.164*c,0,.164*s],p,color);
    if(!l && j%3===0)k.ball(...p,.107,.167,.108,'#efc371',5);
  }
  if(l<2)k.ball(0,.193,0,.373,.269,.324,'#a9873e',6);
}

function palm(k,l=0,v=0){
  const height=4.79+.47*sin(v*4.69),lean=.556*cos(v*3);
  const count=[9,5,2][l];
  const at=t=>[lean*t*t,height*t,0];
  for(let i=0;i<count;i++){
    const t=i/count, r=.273-.135*t;
    const a=at(t), b=at((i+1)/count);
    k.rod(a,b,r,i%2?timber:'#bc7840',l===2?5:8);
    if(l<2 && i)k.cyl(a[0],a[1],0,r+.028,.129,beam,8);
  }
  const leaves=['#28734e','#448d4b','#649f38','#84ae3a','#86c743'];
  const n=[11,9,6][l];
  for(let i=0;i<n;i++){
    const a=tau*i/n+v, heightOffset=(i%3)*.523;
    const len=2.62-heightOffset*.56;
    gFrond(a,heightOffset,len,i);
  }
  function gFrond(a,offset,len,i) {
    k.group(lean,height,0,0,a,0,()=>{
      const segments=[6,4,2][l];
      const point=(t,s)=>[s*.502*Math.sin(PI*t)**.704,1.16*sin(PI*t*.848)-1.32*t+offset*t-.217*Math.abs(s)*sin(PI*t),len*t];
      for(let j=0;j<segments;j++){
        const from=j/segments,to=(j+1)/segments;
        for(const sign of [-1,1]){
          const split=(!l&&j>1&&j<segments-1)?.034:0;
          const verts=[point(from,0),point(to,0)];
          if(j<segments-1)verts.push(point(to-split,sign));
          if(j)verts.push(point(from+split,sign));
          const up=leaves[(i%3)+(sign>0?1:2)];
          if(sign<0)verts.reverse();
          if(verts.length===4)k.quad(...verts,up);else k.tri(...verts,up);
          if(!l){verts.reverse();if(verts.length===4)k.quad(...verts,leaves[0]);else k.tri(...verts,leaves[0]);}
        }
        if(!l)k.rod(point(from,0),point(to,0),.025,'#afd255',4);
      }
    });
  }
  if(l<2)for(let j=0;j<4;j++)k.ball(lean+.267*sin(j*1.6),height-.173,.26*cos(j*1.6),.231,.291,.236,j%2?beam:timber,7);
}

function mine(k,l=0,v=0) {
  // The vein opens on the +Z face. Approach tracks die out in the gravel.
  const rockFace=[[0,1,0],[.42,.987,1],[.712,.872,2],[.846,.681,3],[1,.48,4]];
  const n=[11,8,6][l];
  stone(k,0,-2.8,8.63,4.173,8.02,rockFace,slate,n,v+.2);
  for(const sign of [-1,1]) {
    stone(k,sign*5.152,-.148,3.68,3.921,sign>0?6.481:5.68,rockFace,slate,n,v+2*sign);
    boulder(k,sign*7.616,1.914,2.218,2.55,2.981,l,v+5*sign);
    boulder(k,sign*4.162,3.327,2.029,1.746,2.164,l,v+1);
    if(l<2) boulder(k,sign*3.411,4.618,1.342,1.341,.963,1,v-3*sign);
  }
  // A dark recess framed by two progressively lighter timber portals.
  k.box(0,2.096,.756,5.626,4.193,2.384,'#272328');
  k.box(0,1.937,1.954,4.703,3.874,.134,'#110f18');
  for(const sign of [-1,1]){
    k.box(sign*2.35,2.031,2.322,.511,4.056,.579,timber,l?0:.063,0,0,sign*.051);
    k.beam([sign*2.159,2.23,2.466],[sign*1.199,3.737,2.466],.358,.375,wood);
    if(l<2) {
      k.box(sign*1.894,1.663,2.104,.291,3.337,.163,'#573422');
      for(const y of [.436,3.258])k.box(sign*(2.462-y*.051),y,2.331,.603,.333,.638,metal);
      for(const y of [.46,3.267,4.009]) k.cyl(sign*(2.462-y*.051),y,2.726,.131,.172,ochre,6,PI/2);
      if(!l){
        for(const x of [-.103,.113])k.rod([sign*(2.429+x),.977,2.614],[sign*(2.361+x),2.334,2.614],.026,beam,4);
        k.box(sign*2.412,.325,2.313,.747,.513,.817,'#72543d',.096);
      }
    }
  }
  k.box(0,4.425,1.144,5.452,.838,2.541,'#605252',l?0:.206);
  k.box(0,4.022,2.356,6.696,.607,.703,beam,l?0:.087);
  k.box(0,4.288,2.633,6.771,.125,.247,wood);
  if(l<2) {
    k.box(0,3.277,2.096,3.71,.289,.169,'#523326');
    // Salvaged enamel plaque and crossed miners' picks.
    k.box(0,4.084,2.769,1.413,1.174,.171,ochre,.116);
    for(const sign of [-1,1]){
      k.rod([-.356*sign,3.689,2.892],[.297*sign,4.387,2.892],.067,beam,5);
      k.rod([.132*sign,4.558,2.914],[.536*sign,4.222,2.914],.083,metal,6);
    }
    for(let j=0;j<5;j++)boulder(k,(j-2)*1.59,-3.37+.431*sin(j),1.242,1.353,8.147+.706*cos(j),1,v+j);
    for(let j=0;j<7;j++)boulder(k,5.068+1.99*sin(j*4.1),3.425+1.308*cos(j),.61,.614,1.08+.813*sin(j*2.34),1,j,iron);
    k.box(-2.986,3.213,2.524,.102,1.157,.091,metal);
    k.cyl(-2.986,2.684,2.524,.222,.536,'#ffc063',8);
    for(const y of [2.372,2.992])k.cyl(-2.986,y,2.524,.34,.14,metal,8);
  }
  for(let i=0;i<7;i++){
    const z=2.201+i*.745;
    k.box(0,.079,z,2.449,.157,.321,i%3?beam:timber,0,0,i===6?.149:0);
    if(!l)for(const s of [-1,1])k.cyl(.908*s,.187,z,.072,.089,metal,6);
  }
  for(const s of [-1,1]){
    k.box(.736*s,.178,4.343,.134,.184,4.848,metal);
    if(l<2)k.box(.736*s,.279,4.343,.129,.035,4.848,'#a79472');
  }
  if(l===2)return;
  // An empty tipper left off the rails with one wheel sunk into the spoil.
  k.group(-4.873,0,5.181,.018,-.413,.093,()=>{
    k.box(0,.416,0,2.108,.236,1.186,beam);
    for(const side of [-1,1]){
      for(const x of [-.701,.701]){
        k.cyl(x,.337,.615*side,.341,.167,metal,10,PI/2);
        k.cyl(x,.337,.74*side,.132,.119,ochre,7,PI/2);
      }
      k.box(side*1.082,.946,0,.164,1.031,1.352,timber,0,0,0,-side*.213);
      k.box(0,.934,side*.66,2.267,.911,.158,'#9c5735');
      k.box(0,1.408,side*.66,2.527,.16,.181,metal);
      for(const x of [-.852,.852])k.box(x,.964,side*.768,.128,.982,.084,metal);
    }
    k.box(0,.543,0,1.995,.102,1.172,'#462d22');
  });
  if(!l)for(let j=0;j<18;j++){
    const x=(j%2?1:-1)*(1.633+Math.abs(5.841*cos(j*4.42)));
    boulder(k,x,4.794+1.646*sin(j*2.8),.431,.37,.294+.181*sin(j*4),1,j);
  }
}

export const terrainModels={mesa,peak,granite,sandstone,ore,cactus,drybrush,palm,mine};
