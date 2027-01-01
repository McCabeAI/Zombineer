// Reusable local-space meshes. Every crop grows from its own mound. The far
// models use the same beds, wheel centres and roof lines as the near ones.
const PI = Math.PI, TAU = PI * 2, { sin, cos } = Math
const WOOD = '#9e5c31', CUT = '#e9b773', OAK = '#c5864d', DARK = '#694129'
const IRON = '#445055', BRASS = '#ffc157', STEEL = '#98aaac'
const SIDES = [-1, 1]

function leaf(k, x, y, z, a, span, rise, width, bend, color, low) {
  const dx = sin(a), dz = cos(a)
  const point = (d, h, w) => [x + d*dx + w*dz, y + h, z + d*dz - w*dx]
  const base = [x, y, z], tip = point(span, rise, 0)
  const left = point(span*.55, rise*.55 + bend, -width)
  const right = point(span*.55, rise*.55 + bend, width)
  // A folded blade catches light at both sides of the row.
  const face = (a,b,c) => {
    k.tri(a,b,c,color)
    if (rise > span*.8) k.tri(c,b,a,color)
  }
  if (low) {
    face(base,left,tip)
    face(base,tip,right)
  } else {
    const rib = point(span*.49, rise*.49 + bend + width*.48, 0)
    face(base,left,rib)
    face(left,tip,rib)
    face(tip,right,rib)
    face(right,base,rib)
  }
}

function squash(k, x, z, t, lod) {
  const r = .245 + .04*sin(t), y = .21 + r*.78
  const flesh = cos(t) > 0 ? '#fc871c' : '#ef6812'
  if (!lod) {
    k.cyl(x,.204,z,r*1.26,.012,'#5d411f',8)
    for (let j=0; j<7; j++) {
      const a = t + j*TAU/7
      k.ball(x + r*.57*cos(a),y,z + r*.57*sin(a),r*.49,r*.88,r*.49,
        j%3 ? flesh : '#ff9c26',6)
    }
    k.rod([x,y+r*.61,z],[x+.045,y+r*1.3,z-.055],.042,'#6d8425',5)
  } else {
    k.ball(x,y,z,r*1.09,r*.92,r*1.09,flesh,6)
  }
  for(let j=0; j<(lod ? 3 : 6); j++) {
    leaf(k,x,.22,z,t+j*2.4,.43,.105,.142,.085,j%2 ? '#659322' : '#3c7228',!!lod)
  }
  leaf(k,x,y+r*.93,z,t,.21,-.075,.088,.045,'#77982e',!!lod)
}

function cabbage(k,x,z,t,lod) {
  const r=.25+.025*cos(t)
  if (!lod) k.cyl(x,.204,z,.36,.01,'#5d411f',8)
  k.ball(x,.38,z,r,r*.95,r,'#9fcc42',lod ? 6 : 8)
  for (let i=0; i<(lod ? 6 : 13); ++i) {
    const a = i*2.4+t, inner=i>6
    leaf(k,x,inner ? .34 : .26,z,a,inner ? .22 : .4,inner ? .25 : .117,.163,
      inner ? .058 : .01,inner ? '#b4d849' : i%2 ? '#52842c' : '#75a029',!!lod)
  }
}

function maize(k,x,z,t,lod) {
  const h=1.01+.18*cos(t)
  k.cyl(x,.2+h*.5,z,.035,h,'#78a636',4)
  for (let j=0;j<(lod ? 4 : 7);j++) {
    leaf(k,x,.22+h*j/(lod ? 6 : 9),z,t+j*2.43,.315,.34,.083,.133,
      ['#508127','#9ebd31','#689329'][j%3],!!lod)
  }
  k.ball(x+.058,.22+h*.7,z+.04,.091,.226,.09,'#ffc727',lod ? 4 : 6)
  if(!lod) {
    k.rod([x,h+.15,z],[x+.024,h+.42,z],.024,'#ecad26',4)
    for(const s of SIDES) k.rod([x,h+.2,z],[x+s*.085,h+.32,z],.019,'#ffdf4b',4)
  }
}

function tomatoes(k,x,z,lod) {
  // Staggered red tomatoes under an A-frame trellis.
  for (const s of SIDES) {
    k.beam([x+s*1.4,.15,z-.64],[x+s*1.4,1.8,z],.091,.09,WOOD)
    k.beam([x+s*1.4,.15,z+.64],[x+s*1.4,1.8,z],.091,.09,OAK)
  }
  k.box(x,1.78,z,3.17,.12,.14,CUT)
  for (let j=-2;j<=2;j++) {
    const u=x+j*.54
    k.rod([u,.15,z+.11],[u,1.77,z],.035,'#507a20',4)
    for (let i=0; i<(lod ? 6 : 11);i++) {
      const h=.27+i*(lod ? .217 : .125)
      leaf(k,u,h,z+.09,i*2.24+j,.38,i%3 ? .06 : -.07,.125,.07,i%2 ? '#70a53a' : '#47872e',!!lod)
    }
    for(let i=0;i<(lod ? 2 : 5);i++) {
      k.ball(u+.125*sin(j+3*i),.5+.3*i+.047*cos(j),z+(i===3 ? -.13 : .215),
        .123,.12,.123,i%2 ? '#ff712d' : '#d63c1c',lod ? 4 : 6)
    }
  }
}

function fence(k,lod) {
  const w=3.85,d=2.84
  for (const s of SIDES) {
    for(const h of [.29,.58]) {
      k.box(w*s,h,0,.105,lod ? .195 : .136,5.7,OAK)
      k.box(1.92*s,h,-d,3.83,lod ? .159 : .136,.12,WOOD)
      k.box(2.28*s,h,d,3.16,lod ? .195 : .136,.12,OAK)
    }
  }
  function post(x,z,strong) {
    const h=strong ? .87 : .72+.045*sin(x+z)
    const r=strong ? .215 : .154
    k.box(x,h*.5,z,r,h,r,WOOD)
    if (!lod) {
      k.box(x,h,z,r+.016,.06,r+.016,CUT)
      if (z===d) k.cyl(x,.59,z+r*.52,.036,.022,IRON,6,PI/2)
    }
  }
  for (const s of SIDES) {
    for(let i=0;i<4;i++) {
      post(s*(.71+i*1.045),d,i===0||i===3)
      post(s*w,-d+i*1.42,i===0)
    }
    for(let i=1;i<3;i++) post(i*s*w/3,-d,false)
    if (!lod) {
      // Half gates swung inward to leave the path clear.
      k.group(.71*s,0,d-.04,0,-s*1.29,0,()=>{
        for (const h of [.27,.57]) k.box(-s*.34,h,0,.62,.11,.075,OAK)
        k.box(-s*.63,.45,0,.09,.54,.095,WOOD)
        k.beam([-s*.09,.26,.044],[-s*.61,.57,.044],.078,.065,CUT)
      })
      for (const h of [.28,.57]) k.box(.71*s,h,d+.12,.27,.088,.043,IRON)
    }
  }
  post(0,-d,false)
}

export function garden(k,lod,variant=0) {
  const mirror = variant%2 ? -1 : 1
  k.box(0,.028,0,7.75,.1,5.71,'#c89756')
  if (lod===2) {
    for(const s of SIDES) {
      k.box(3.85*s,.35,0,.16,.31,5.8,WOOD)
      k.box(2.28*s,.35,2.84,3.16,.31,.16,OAK)
    }
    k.box(0,.35,-2.84,7.7,.31,.15,WOOD)
    for (const x of [-3.84,-.71,.71,3.84]) k.box(x,.41,2.84,.2,.82,.19,WOOD)
  } else fence(k,lod)
  for(const sx of SIDES) for (const sz of SIDES) {
    const x = sx*1.995*mirror, z=sz*1.36
    k.box(x,.119,z,3.23,.145,2.12,'#714127',lod ? 0 : .067)
    if (lod===2) {
      for(let i=-1;i<=1;i++) {
        const h=sz>0 ? .56 : sx>0 ? 1.28 : 1.45
        if(sz>0) {
          for(const t of SIDES) k.ball(x+i*.91,.391,z+t*.473,.465,h*.51,.459,
            sx>0 ? '#f7851a' : '#93b937',5)
        } else {
          k.ball(x+i*.94,.15+h/2,z,.53,h*.59,1.033,sx>0 ? '#99ad30' : '#56852c',5)
          if(sx<0) k.ball(x+i*.94,.86,z+.646,.174,.17,.16,'#ff712d',4)
        }
      }
      continue
    }
    if(!lod) {
      for(const s of SIDES) {
        k.box(x,.17,z+s*1.053,3.26,.102,.056,WOOD)
        k.box(x+s*1.61,.17,z,.065,.102,2.13,OAK)
      }
    }
    if (!lod) {
      for (let i=0;i<19;i++) {
        const px=x+1.44*sin(97.47*i+sx), pz=z+.9*cos(87.19*i+sz)
        k.ball(px,.194,pz,.04+.02*cos(i),.028,.042,i%2 ? '#99582e' : '#593220',4)
      }
    }
    if(sz<0 && sx<0) { tomatoes(k,x,z,lod); continue }
    const cols=sz<0 ? 5 : 4, rows=sz<0 ? 3 : 2
    for(let i=0; i<cols; i++) for(let j=0;j<rows;j++) {
      const seed=i*110.73+j*89.26+variant*.94
      const px=x+(i-(cols-1)/2)*3.03/cols+.031*cos(seed)
      const pz=z+(j-(rows-1)/2)*1.92/rows+.046*sin(seed)
      if(!lod || sz<0) k.ball(px,.153,pz,sz<0 ? .275 : .355,.099,sz<0 ? .224 : .366,'#5e381e',lod ? 4 : 6)
      const plant=sz<0 ? maize : sx>0 ? squash : cabbage
      plant(k,px,pz,seed,lod)
    }
  }
}

const YELLOW='#f6a619', PALE='#ffce46', OCHRE='#b76516'
const RUBBER='#29282b', TREAD='#413d39', GLASS='#4e7883', LAMP='#fff3ae'

function tyre(k,lod,side,rear) {
  const x=side*(rear ? .846 : .849), z=rear ? -1.14 : 1.25
  const r=rear ? .821 : .514, w=rear ? .53 : .36, face=x+side*w/2
  const n=[18,12,7][lod], y=r
  const hub=(u,r,h,color,m=n) => k.cyl(u,y,z,r,h,color,m,0,0,PI/2)
  hub(x,r*(lod ? .99 : .925),w,RUBBER)
  hub(face,r*.54,.051,lod===2 ? BRASS : OCHRE)
  if(lod===2) return
  if(!lod) {
    k.ring(face,y,z,r*.753,r*.183,RUBBER,n,6,0,PI/2)
    for(let j=0;j<n;j++) {
      const a=TAU*j/n
      k.group(x,y,z,a,0,0,()=>{
        for(const s of SIDES) {
          k.box(s*w*.24,r*.96,0,w*.65,.144*r,r*.163,TREAD,0,0,s*.39,0)
        }
      })
    }
  }
  hub(face+side*.031,r*.446,.068,STEEL)
  hub(face+side*.069,r*.364,.035,IRON)
  hub(face+side*.09,r*.17,.075,BRASS,8)
  if(!lod) for(let j=0;j<6;j++) {
    const a=j*PI/3
    k.cyl(face+side*.096,y+r*.278*cos(a),z+r*.278*sin(a),.03,.049,BRASS,5,0,0,PI/2)
  }
}

export function tractor(k,lod) {
  const close=!lod, detail=lod!==2
  for(const s of SIDES) {
    tyre(k,lod,s,true)
    tyre(k,lod,s,false)
  }
  k.box(0,.82,0,1.01,.47,3.84,IRON,close ? .11 : 0)
  k.box(0,1.294,.965,1.19,.87,1.92,YELLOW,detail ? .19 : 0)
  k.box(0,1.49,-.923,1.27,.91,1.65,YELLOW,detail ? .107 : 0)
  k.box(0,2.185,-.905,1.33,.91,1.42,GLASS,detail ? .125 : 0)
  k.box(0,2.66,-.912,1.54,.19,1.625,PALE,detail ? .092 : 0)
  k.box(0,1.273,1.9,.735,.695,.105,IRON,detail ? .049 : 0)
  k.box(0,.772,1.943,1.59,.2,.267,STEEL,close ? .062 : 0)
  if(!detail) {
    for(const s of SIDES) {
      k.box(s*.55,1.2,1.882,.229,.229,.163,LAMP)
      k.box(s*.91,1.79,-1.11,.625,.139,1.338,YELLOW)
    }
    return
  }
  for(let i=0;i<6;i++) k.box(0,1.028+i*.093,1.962,.66,.028,.032,STEEL)
  k.box(0,1.29,1.987,.043,.612,.037,BRASS)
  k.cyl(0,1.51,2,.085,.04,BRASS,8,PI/2)
  k.cyl(0,1.51,2.03,.043,.023,OCHRE,6,PI/2)
  for (const s of SIDES) {
    // Small lamps sit in blue-grey steel brackets below the radiator cap.
    k.box(s*.55,1.038,1.76,.33,.27,.22,YELLOW,close ? .068 : 0)
    k.cyl(s*.55,1.219,1.794,.171,.196,IRON,10,PI/2)
    k.cyl(s*.55,1.219,1.899,.143,.062,BRASS,10,PI/2)
    k.ball(s*.55,1.219,1.94,.118,.12,.065,LAMP,7)
    k.box(s*.615,2.206,-.905,.134,.079,1.49,YELLOW)
    for(const end of SIDES) k.box(s*.617,2.204,-.914+end*.68,.114,.87,.103,YELLOW)
    k.box(s*.443,2.618,-.094,.172,.103,.08,IRON)
    k.box(s*.441,2.622,-.043,.144,.071,.045,LAMP)
    for(let i=-3;i<=3;i++) {
      const a=i*.284
      k.box(s*.905,.819+.964*cos(a),-1.13+.964*sin(a),.623,.122,.293,YELLOW,0,a)
      if(close) {
        k.box(s*1.218,.819+.967*cos(a),-1.13+.967*sin(a),.036,.133,.298,PALE,0,a)
        if(i%2===0) k.cyl(s*1.235,.819+.966*cos(a),-1.13+.966*sin(a),.036,.023,IRON,6,0,0,PI/2)
      }
    }
    k.box(s*.909,.694,.158,.529,.107,.726,STEEL)
    k.box(s*.933,.479,.152,.424,.112,.568,IRON)
    k.box(s*.837,.539,.151,.118,.259,.281,IRON)
    k.box(s*.592,1.306,1.128,.021,.398,1.013,OCHRE)
    for(let i=0;i<7;i++) k.box(s*.609,1.287,.768+i*.12,.031,.29,.053,IRON,0,-.16)
    if(close) {
      for(let i=-2;i<=2;i++) k.box(s*.941,.751,.16+i*.105,.408,.027,.043,IRON)
      k.box(s*.604,1.572,1.015,.021,.038,1.371,PALE)
      k.box(s*.911,.8,1.265,.277,.059,.128,IRON)
      k.box(s*.338,2.37,-.189,.428,.034,.015,'#97c4c5',0,0,0,-.21)
      k.box(s*.68,2.32,-.87,.019,.046,.688,'#8fb9bd')
      k.box(s*.71,2.2,-.509,.104,.069,.199,STEEL)
      k.box(s*.917,1.475,-1.919,.188,.146,.116,'#d53820',.044)
    }
  }
  k.box(0,2.222,-.196,.065,.778,.067,YELLOW)
  k.cyl(.418,1.932,.501,.096,.661,IRON,9)
  k.cyl(.418,2.102,.501,.14,.422,STEEL,9)
  k.cyl(.418,2.398,.501,.084,.247,IRON,8)
  k.cyl(.418,2.54,.501,.112,.074,RUBBER,8)
  if(close) {
    for (const z of [1.25,-1.14]) k.rod([-1,z>0 ? .524 : .833,z],[1,z>0 ? .524 : .833,z],.086,RUBBER)
    k.cyl(0,1.76,1.644,.091,.086,BRASS,9)
    for(const z of [.368,1.001]) k.box(0,1.735,z,.686,.021,.067,PALE)
  }
}

function barrel(k,x,z,lod) {
  k.cyl(x,.455,z,.41,.89,WOOD,lod ? 7 : 11)
  if(lod===2) return
  for (const h of [.054,.728,.871]) k.cyl(x,h,z,.437,.083,IRON,lod ? 7 : 11)
  k.cyl(x,.917,z,.393,.04,OAK,lod ? 7 : 11)
  if(!lod) {
    for (let j=0;j<11;j++) {
      k.group(x,0,z,0,j*TAU/11,0,()=>{
        k.box(0,.39,.392,.209,.569,.047,j%2 ? OAK : '#b8753e')
        k.cyl(0,.738,.435,.021,.027,BRASS,5,PI/2)
      })
    }
    k.cyl(x+.162,.954,z+.163,.069,.053,DARK,7)
  }
}

function crate(k,x,y,z,width,h,depth,lod) {
  k.box(x,y+h/2,z,width,h,depth,WOOD,!lod ? .028 : 0)
  if (lod===2) return
  for(const s of SIDES) {
    k.box(x,y+h*.5+s*(h/2-.061),z,width+.069,.132,depth+.072,OAK)
    k.box(x+s*(width/2-.063),y+h*.5,z,.127,h-.235,depth+.065,OAK)
    if (!lod) {
      k.beam([x-width*.365,y+.135,z+s*(depth/2+.038)],
        [x+width*.365,y+h-.135,z+s*(depth/2+.038)],.115,.059,CUT)
      for(const v of SIDES) k.box(x+s*(width/2-.062),y+h-.063,z+v*(depth/2+.044),.152,.137,.038,IRON)
    }
  }
}

export function cargo(k,lod) {
  crate(k,-.628,0,-.398,1.082,.846,1.06,lod)
  crate(k,.423,0,-.402,.909,.736,.973,lod)
  if(lod<2) k.group(-.566,.846,-.419,0,.127,0,()=>crate(k,0,0,0,.747,.581,.643,lod))
  barrel(k,.794,.539,lod)
  for (let i=0;i<3;i++) {
    const x=[-.788,-.1,-.471][i],y=i===2 ? .944 : .387
    k.ball(x,y,.523,.366,.396,.367,i%2 ? '#d5a663' : '#ecd092',lod===2 ? 4 : 8)
    if(!lod) {
      k.cyl(x,y+.376,.523,.105,.091,WOOD,7)
      k.cyl(x,y+.485,.523,.09,.139,CUT,7,0,0,0,.179)
    }
  }
}

export function logs(k,lod) {
  for(let i=0;i<3;i++) for(let j=0;j<3-i;j++) {
    const y=.238+i*.396, z=(j-(2-i)/2)*.478
    const x=.073*cos(i*3+j), len=2.705+.109*sin(i+j)
    k.cyl(x,y,z,.241,len,j%2 ? WOOD : DARK,[10,7,5][lod],0,0,PI/2)
    if(lod<2) for(const s of SIDES) {
      k.cyl(x+s*len/2,y,z,.203,.022,CUT,8,0,0,PI/2)
      if(!lod) k.cyl(x+s*len/2+s*.014,y,z,.125,.023,'#cd9352',8,0,0,PI/2)
    }
  }
  for (const s of SIDES) {
    for(const v of SIDES) {
      k.beam([s*.831,.055,v*.706],[s*.831,.354,v*.706],.068,.058,IRON)
      k.beam([s*.831,.345,v*.706],[s*.831,1.281,v*.137],.069,.052,IRON)
    }
    k.box(s*.831,1.281,0,.069,.063,.278,IRON)
  }
}

export function sign(k,lod) {
  k.box(0,.941,0,.188,1.882,.204,WOOD)
  k.box(0,1.904,0,.231,.078,.242,CUT)
  for (const s of SIDES) {
    k.group(0,1.353+s*.223,.151,0,s*.16,s*.052,()=>{
      k.box(-s*.072,0,0,1.296,.336,.143,s>0 ? OAK : '#618582',lod ? 0 : .028)
      k.box(s*.563,0,0,.337,.337,.141,s>0 ? OAK : '#618582',0,0,0,PI/4)
      if(lod<2) k.cyl(0,0,.092,.049,.05,IRON,6,PI/2)
    })
  }
  if(!lod) {
    k.box(0,.109,0,.26,.226,.272,IRON)
    k.cyl(0,.118,.128,.042,.055,BRASS,6,PI/2)
  }
}

export function well(k,lod) {
  const n=[12,9,7][lod]
  const stone=['#a3937e','#d3c0a0','#907e69','#b8a486']
  k.cyl(0,.419,0,.888,.825,'#826b52',n)
  k.cyl(0,.84,0,.746,.016,'#224c58',n)
  if (lod<2) {
    for(let j=0;j<n;j++) {
      for(let i=lod ? 2 : 0;i<3;i++) {
        const a=(j+.5*(i%2))*TAU/n
        k.group(.819*sin(a),.174+i*.311,.819*cos(a),0,a,0,()=>{
          k.box(0,0,0,4.94/n,.305,i===2 ? .389 : .336,
            stone[(j*5+Math.floor(j/2)+i)%4],!lod&&i===2 ? .044 : 0)
        })
      }
    }
  }
  for(const s of SIDES) {
    k.box(s*.904,1.541,0,.19,1.68,.238,WOOD)
    if(lod<2) {
      k.box(s*.904,1.103,0,.212,.142,.251,IRON)
      k.box(s*.904,2.235,0,.167,.165,1.882,OAK)
      for(const t of SIDES) k.beam([s*.904,1.81,0],[s*.904,2.274,t*.688],.11,.122,WOOD)
    }
    k.box(0,2.564,s*.527,2.412,.172,1.321,s>0 ? '#bf4930' : '#a54229',lod ? 0 : .061,s*.5)
    if(lod<2) for (const t of SIDES) k.box(t*1.128,2.587,s*.527,.126,.21,1.322,CUT,0,s*.5)
    if(!lod) for(let i=-2;i<=2;i++) k.box(i*.388,2.64,s*.547,.037,.063,1.29,'#dc6944',0,s*.5)
  }
  k.box(0,2.933,0,2.489,.112,.16,BRASS,lod ? 0 : .037)
  if(lod===2) return
  k.rod([-1.101,1.736,.038],[1.109,1.736,.038],.071,IRON,8)
  k.rod([-.318,1.736,.038],[.285,1.736,.038],.139,CUT,9)
  k.rod([1.108,1.736,.038],[1.108,1.476,.199],.046,IRON,7)
  k.rod([1.098,1.476,.199],[1.24,1.476,.199],.068,BRASS,7)
  k.rod([-.04,1.736,.156],[-.04,1.547,.156],.023,CUT,5)
  for(const s of SIDES) k.rod([-.04,1.56,.156],[-.04+s*.211,1.39,.156],.02,IRON,5)
  k.cyl(-.04,1.22,.156,.183,.342,WOOD,9,0,0,0,.232)
  k.cyl(-.04,1.39,.156,.244,.053,IRON,9)
  k.cyl(-.04,1.068,.156,.205,.053,IRON,9)
  k.cyl(-.04,1.421,.156,.186,.015,DARK,9)
}
