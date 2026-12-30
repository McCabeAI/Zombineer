// Local coordinates in metres. The front double gate is folded back over
// the fence so there are no swinging leaves inside the livestock area.
const {PI,sin,cos}=Math
const half=PI/2, sides=[-1,1], X=6.59,Z=5.09, hinge=2.32
const oak='#a55f34', faded='#cb894c', honey='#da9952', cut='#efc07b', knot='#76452e'
const iron='#3a4447', steel='#829ba0', rust='#a14f30', brass='#d7983a'

function post(k,lod,x,z,i,gate=false) {
  const w=gate ? .297:.239, h=gate?1.49:1.375+.061*sin(i*1.84)
  const lean=gate?0:.071*cos(i*1.39)
  k.group(x,.016,z,0,0,lean,()=>{
    k.box(0,h/2,0,w,h,w,i%3?oak:'#975433')
    k.box(0,h,0,w+.016,.051,w+.016,cut)
    if(lod===2)return
    k.box(0,.112,0,w+.014,.187,w+.014,knot)
    if(!lod) {
      k.box(-w*.23,h*.47,w*.503,.016,h*.32,.007,knot)
      k.box(w*.23,h*.76,w*.503,.016,h*.24,.007,honey)
      k.box(w*.07,h+.027,0,.021,.009,w*.69,oak)
    }
    if(gate) {
      k.box(0,h-.129,0,w+.035,.104,w+.035,iron)
      k.cyl(0,h-.129,w*.577,.035,.043,brass,6,half)
    }
  })
}

function panel(k,lod,x,z,ang,length,i,broken=false) {
  k.group(x,0,z,0,ang,0,()=>{
    const a=-length*.5,b=length*.5
    for(let row=0;row<2;row++){
      const h=row?1.13:.506
      if(broken){
        if(row) k.beam([a,h,0],[a+.72,h-.159,.021],.189,.108,faded)
        else k.beam([b,h,0],[a+.433,.142,.181],.174,.115,oak)
        continue
      }
      const tilt=.019*sin(i*2.19+row)
      k.box(0,h,0,length+.04,.184,.117,(row+i)%3?faded:honey,0,0,0,tilt)
      if(lod===2)continue
      if(!lod){
        k.box(0,h+.077,.061,length-.167,.023,.012,cut,0,0,0,tilt)
        const mark=.41*sin(i*2.06+row*4)
        k.box(mark,h-.025,.06,.28+.156*cos(i),.026,.011,'#a26b3f',0,0,0,tilt)
      }
      for(const s of sides){
        const end=(b-.086)*s
        k.cyl(end,h+tilt*end,.067,.04,.028,iron,6,half)
      }
    }
  })
}

function gates(k,lod,alt){
  for(const s of sides){
    const x=s*hinge
    post(k,lod,x,Z,6,true)
    k.group(x,0,5.292,0,-s*.023,0,()=>{
      const last=2.053*s, sag=(alt&&s>0 ? .277:.096)
      for (const h of [.373,1.196]) {
        k.beam([0,h,0],[last,h-sag,0],.144,.092,'#b37340')
        if(lod<2){
          k.box(s*.154,h-.01,.059,.377,.097,.059,iron)
          k.cyl(0,h,0,.062,.223,rust,8)
          k.cyl(s*.256,h-.01,.096,.029,.027,brass,6,half)
        }
      }
      for(const t of [.04,.953]) k.box(t*last,.788-sag*t,0,.16,1.021,.124,oak)
      k.beam([.078*last,.397,.062],[.916*last,1.149-sag*.916,.062],.117,.064,cut)
      if(lod<2) {
        k.box(last*.951,.819-sag,.067,.192,.127,.079,iron)
        k.ring(last*.951,.761-sag,.101,.082,.016,'#b5793a',9,4)
      }
    })
  }
}

function fence(k,lod,alt) {
  const xs=[-X,-4.38,-2.18,0,2.18,4.38,X]
  xs.forEach((x,i)=>{
    post(k,lod,x,-Z,i)
    if(i) panel(k,lod,(x+xs[i-1])*.5,-Z+.112,0,x-xs[i-1],i,alt&&i===5)
  })
  for(const s of sides){
    for(let i=1;i<=4;i++){
      const z=Z*(i*.5-1)
      post(k,lod,s*X,z,4*s+i)
      panel(k,lod,s*(X+.099),z-Z*.25,-half*s,Z*.5,7+i*s,
        alt?s<0&&i===2:s>0&&i===3)
    }
    post(k,lod,4.48*s,Z,11+s)
    for(const [a,b] of [[hinge,4.48],[4.48,X]])panel(k,lod,s*(a+b)*.5,Z-.046,0,b-a,17+s)
  }
  gates(k,lod,alt)
}

function trough(k,lod,x,z,angle) {
  k.group(x,0,z,0,angle,0,()=>{
    for (const s of sides){
      k.box(.84*s,.101,0,.294,.202,1.014,knot)
      k.box(.84*s,.193,0,.271,.086,1.065,faded)
    }
    // Galvanised rim, shadow inside the lip and a shallow pool.
    k.box(0,.458,0,2.63,.518,.948,'#5c7e84',lod===2?0:.141)
    k.box(0,.72,0,2.72,.108,1.044,'#a9bbb6',lod===2?0:.053)
    k.box(0,.772,0,2.51,.024,.836,'#224759',lod===2?0:.011)
    k.box(0,.786,0,2.382,.015,.715,'#449da5')
    if(lod===2)return
    for(const a of [-1.015,0,1.015]){
      k.box(a,.437,.481,.089,.434,.047,iron)
      if(!lod) k.cyl(a,.594,.509,.031,.023,brass,6,half)
    }
    for(const [a,b,w] of [[-.719,.121,.405],[-.484,.02,.267],[.375,-.171,.502]]) {
      k.box(a,.799,b,w,.009,.033,'#b9e4d2',0,0,.07)
    }
    k.cyl(1.073,.82,-.367,.076,.189,brass,8)
    k.rod([1.073,.908,-.383],[1.073,.908,-.143],.047,brass,7)
  })
}

function bale(k,lod,x,z,yaw) {
  k.group(x,0,z,0,yaw,0,()=>{
    k.box(0,.3421,0,1.234,.684,.813,'#ddaa4d',lod?0:.125)
    for (const s of sides) {
      k.box(.358*s,.352,0,.058,.703,.837,'#87602c',lod?0:.028)
      if(!lod) {
        for(let i=0;i<4;i++){
          k.box(.102*s,.124+i*.126,.411,.268+.204*cos(i),.021,.014,i%2?'#bd8638':'#ffdb77')
          k.box(.119*s,.689,.081*(i-2),.284+.21*sin(i),.014,.016,'#f7cd67')
        }
      }
    }
  })
}

function shelter(k,lod) {
  k.group(-4.96,0,-3.561,0,0,0,()=>{
    for(const s of sides){
      for (const d of sides) {
        const h=2.26+.217*d
        k.box(s*1.456,h/2,d*1.367,.18,h,.201,oak)
        if(lod!==2) {
          k.box(s*1.456,.157,d*1.367,.231,.312,.228,iron)
          k.beam([s*1.456,h-.657,d*1.367],[s*.845,h-.152,d*1.367],.128,.135,honey)
        }
      }
      k.box(0,2.215+.22*s,1.368*s,3.377,.197,.206,knot)
      k.box(1.464*s,2.263,0,.136,.172,3.286,faded,0,-.158)
    }
    // Short tin sheets run downhill toward the rear, fixed to the rail
    // with ochre edge flashing and a few rusty fasteners.
    k.group(0,2.405,0,-.158,0,0,()=>{
      k.box(0,0,0,3.648,.11,3.448,'#477477')
      if(lod!==2)for(let j=-8;j<=8;j++){
        const x=.206*j
        k.box(x,.055,0,.207,.028,3.419,j%4?'#608c8d':'#759a96')
        k.cyl(x,.071,0,.039,3.427,j===6||j===-4?'#a65d3d':'#789d99',6,half)
        if(!lod&&j%2===0)for(const d of sides)k.cyl(x,.112,1.409*d,.038,.026,iron,6)
      }
      for(const s of sides) k.box(s*1.809,.014,0,.078,.169,3.468,rust)
      k.box(0,.011,1.722,3.681,.147,.07,cut)
    })
  })
}

function straw(k,lod,x,z,t){
  for(let j=0;j<[15,8,3][lod];j++){
    const a=t+j*2.4, r=.311+.246*sin(j*4.35)
    const u=x+r*sin(a), v=z+r*cos(a)
    const c=['#ddb359','#bb8d3a','#edd37b'][j%3]
    const p=[u-.036,.016,v-.045],q=[u+.035,.023,v+.055]
    const h=.096+.14*sin(j*2.35)**2
    const tip=[u+.244*cos(a+.672),h,v+.238*sin(a)]
    k.tri(p,q,tip,c);k.tri(tip,q,p,c)
  }
}

export function paddock(k,lod=0,variant=0) {
  const alt=variant%2===1
  fence(k,lod,alt)
  if(alt) {
    trough(k,lod,-4.945,1.138,half-.14)
    bale(k,lod,5.32,-3.68,-.43)
    k.beam([3.12,.104,-4.61],[5.234,.201,-4.332],.15,.117,oak)
  } else {
    shelter(k,lod)
    trough(k,lod,4.626,-3.601,.104)
    bale(k,lod,-5.474,-2.239,.19)
    bale(k,lod,-4.829,-1.267,-.402)
  }
  for(const s of sides)for(const [x,z,t] of [[5.142,-2.67,1.43],[4.76,-.578,2.32],[5.71,2.804,.3],[4.371,3.417,1.85]]){
    straw(k,lod,x*s,z+(alt ? .299:0),t*s)
  }
}
