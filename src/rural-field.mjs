import { fieldPatches } from './regrowth.mjs'

const { sin,cos,PI }=Math
const TAU=PI*2
const straw=['#b09543','#d2b24e','#95a039','#c69a40','#c7bc58','#8b9936']
const leaf=['#578a21','#7eab27','#41802a','#8fb730','#4e9427','#79ad31']

// Rounded, scalloped leaves folded along the vein. Front leaves stay below
// the squash, while the new growth curls up behind it.
function vine(k,x,z,t,ripe,lod) {
  const r=.348+.026*sin(2*t), y=.14+.78*r
  k.ball(x,.089,z,.685,.086,.586,'#65522a',lod===2?5:8)
  for(let i=0;i<[10,7,5][lod];i++){
    const a=t+i*2.4, dx=sin(a),dz=cos(a), length=.71+.156*sin(5*i+t)
    const w=.193+.037*cos(i+t), h=.255-.107*dz+.052*cos(4*i+t)
    const p=(u,v,b)=>[x+dx*length*u+dz*w*v,.137+h*b,z+dz*length*u-dx*w*v]
    const base=p(.11,0,0),end=p(1,0,.44),mid=p(.617,0,1.13)
    const left=p(.64,-1,.78),right=p(.64,1,.78),c=leaf[i%6]
    if(lod){
      k.tri(base,left,end,c);k.tri(base,end,right,c)
    }else{
      const rim=[base,p(.46,-.79,.71),left,p(.83,-.69,.69),end,
        p(.83,.69,.69),right,p(.46,.79,.71),base]
      for(let j=0;j<8;j++)k.tri(rim[j],rim[j+1],mid,c)
    }
  }
  // New shoots at the centre cover the dark soil when no fruit is present.
  if (!lod) {
    for (let j=0;j<3;j++){
      const a=t+j*2.41
      k.ball(x+.118*cos(a),.201,z+.12*sin(a),.144,.118,.139,leaf[j+2],5)
    }
  }
  if(!ripe) return
  const orange=sin(t)>0?'#ff7910':'#ff9019'
  if(lod===0) {
    for(let i=0;i<7;i++){
      const a=t+i*TAU/7
      k.ball(x+r*.545*sin(a),y,z+r*.545*cos(a),.522*r,.853*r,.522*r,
        i%3?orange:'#ff9d1c',6)
    }
  } else k.ball(x,y,z,r*1.063,r*.85,r*1.063,orange,lod===1?8:6)
  if(lod===2)return
  const top=y+r*.84
  k.rod([x,top-.094,z],[x+.059,top+.101,z-.041],.048,'#57732b',5)
  if(!lod){
    k.rod([x+.059,top+.098,z-.041],[x+.127,top+.12,z-.063],.036,'#839538',5)
    k.ball(x-.091,top+.035,z+.017,.112,.029,.063,'#8dba31',6)
  }
}

// Eroded ridges of earth. Both ends taper out into grass, with open
// stretches of untouched ground replacing missing sections of each row.
function ridge(k,start,end,row,t,lod) {
  const n=Math.ceil((end-start)/[.39,.74,1.5][lod])
  let prev
  for(let i=0;i<=n;i++){
    const u=i/n,x=start+(end-start)*u
    const z=row+.109*sin(.764*x+t)+.056*cos(2*x-t)
    const taper=.11+.89*sin(PI*u)**.46
    const w=(.352+.119*sin(3.5*x+t)+.062*cos(6.8*x))*taper
    const h=(.106+.037*cos(3*x-t))*taper
    const p=[[x,.009,z-w],[x,h*.72,z-w*.46],[x,h,z+.07*w],[x,.013,z+w]]
    if(prev){
      const f=(a,b,c)=>k.quad(prev[a],prev[b],p[b],p[a],c)
      if(lod===2)f(0,2,'#b58a46')
      else {f(0,1,'#ad793d');f(1,2,'#ba8d4b')}
      f(2,3,sin(x+t)>.55?'#a4723d':'#97653b')
    }
    prev=p
  }
}

function tuft(k,x,z,t,h,lod) {
  const n=[7,5,3][lod]
  const light=cos(t*4)>.45
  for(let i=0;i<n;i++){
    const a=t+2.4*i, dx=sin(a), dz=cos(a)
    const w=(.068+.012*lod)*(1+.4*h), l=h*(.49+.27*cos(i+2*t)), y=h*(.71+.29*sin(3*i+t))
    const c=light?straw[(i+2)%5]:straw[(i+3)%6]
    const base=[x-dz*w,.021,z+dx*w], edge=[x+dz*w,.021,z-dx*w]
    const tip=[x+l*dx,y,z+l*dz]
    k.tri(base,tip,edge,c); k.tri(edge,tip,base,c)
  }
}

function stubble(k,x,z,t,lod){
  const h=.975+.35*cos(t), dx=.22*sin(t),dz=.139*cos(t*2)
  const p=s=>[x+dx*s,.021+h*s,z+dz*s]
  k.rod(p(0),p(1),.036,'#ae803c',4)
  if(lod===2)return
  for(let i=0;i<(lod?3:5);i++){
    const a=t+i*2.73, b=p(.16+.139*i)
    const m=[b[0]+.206*sin(a),b[1]+.205,b[2]+.206*cos(a)]
    const l=[m[0]-.076*cos(a),m[1],m[2]+.076*sin(a)]
    const r=[m[0]+.076*cos(a),m[1],m[2]-.076*sin(a)]
    const end=[b[0]+.439*sin(a),b[1]+.092,b[2]+.439*cos(a)]
    k.quad(b,l,end,r,straw[i]);k.quad(b,r,end,l,straw[i])
  }
  if(!lod)for(const d of [-1,0,1]){
    const [u,v,w]=p(1)
    k.rod(p(.945),[u+d*.127,v+(d ? .13 : .23),w-.048],.024,'#cfad60',4)
  }
}

function rail(k,lod,mirror){
  const post=(x,z,h,lean)=>{
    k.group(x*mirror,.043,z,0,0,lean*mirror,()=>{
      k.box(0,h/2,0,.201,h,.194,'#905635')
      if(lod===2)return
      k.box(0,h,0,.208,.048,.2,'#d9ac68')
      if(!lod) k.cyl(0,h*.745,.104,.034,.041,'#504338',6,PI/2)
    })
  }
  post(-6.56,-4.01,1.03,.091)
  post(-4.48,-4.08,.925,-.15)
  post(-1.64,-4.12,.58,.277)
  post(4.77,-4.05,.84,-.274)
  const board=(ax,ay,az,bx,by,bz,c)=>k.beam([ax*mirror,ay,az],[bx*mirror,by,bz],.138,.12,c)
  board(-6.7,.778,-4.14,-4.27,.676,-4.21,'#ba7943')
  board(-6.68,.356,-4.15,-4.4,.312,-4.21,'#af7145')
  board(-4.49,.657,-4,-2.67,.116,-3.69,'#b88753')
  board(4.93,.525,-4.16,6.29,.116,-4.33,'#a2673a')
  if(!lod)board(-2.97,.097,-4.32,-1.68,.31,-4.21,'#975e39')
}

export function fallow(k,lod=0,variant=0){
  const patches=Array.from(fieldPatches(variant))
  const clear=(x,z,d)=>patches.every(p=>(p.x-x)**2+(p.z-z)**2>d*d)
  const id=variant%256 // Higher bits track time, never move the soil.
  let seed=(Math.imul(id+1,0x85ebca6b)^0x242bca1d)>>>0
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  rail(k,lod,id%2?-1:1)
  for(let i=0;i<7;i++){
    let x=-6.804+rnd()*1.63
    const z=-3.13+i*1.041+(rnd()-.5)*.183,t=rnd()*TAU
    while(x<5.76){
      const e=Math.min(6.694-rnd()*.505,x+1.29+rnd()*3.32)
      ridge(k,x,e,z,t,lod)
      x=e+.29+1.83*rnd()
    }
  }
  // Generate the same clumps at every detail level. The nearest blades and
  // stalks leave a clear sight line to every patch, including harvested ones.
  for(let i=0;i<54;i++){
    const x=(rnd()-.5)*12.81, z=(rnd()-.5)*7.91, t=TAU*rnd()
    if(i<[54,39,14][lod] && clear(x,z,1.18)){
      // Shallow islands of sun-bleached turf break up the ends of old rows.
      const point=j=>{
        const a=TAU*j/8
        const d=.546+.136*cos(3*a+t)+.089*sin(2*a+2*t)
        return [x+sin(a)*d*1.13,.002,z+cos(a)*d*.763]
      }
      const tint=i%3?'#a3a042':'#b4aa55'
      for(let j=0;j<8;j++)k.tri([x,.061,z],point(j),point(j+1),tint)
    }
    for(let j=0;j<4;j++){
      const a=t+j*2.4, r=rnd()*.557, u=x+r*sin(a),v=z+.79*r*cos(a), h=.218+.394*rnd()
      if(i<[54,39,22][lod] && j<4-lod && clear(u,v,1.035))tuft(k,u,v,a,h,lod)
    }
  }
  for(let i=0;i<22;i++){
    const x=(rnd()-.5)*12.76,z=rnd()*5.66-3.854,t=TAU*rnd()
    if(i<[22,15,8][lod] && clear(x,z,1.31) && clear(x,z-.84,1.09))stubble(k,x,z,t,lod)
  }
  if(!lod)for(let i=0;i<62;i++){
    const x=(rnd()-.5)*13.25,z=(rnd()-.5)*7.64,r=.052+.095*rnd()
    if(clear(x,z,.85)) k.ball(x,r*.39,z,r,.38*r,.79*r,i%3?'#95734a':'#c9ad79',4)
  }
  for(const {x,z,ripe} of patches)vine(k,x,z,2.18*x+3.84*z,ripe,lod)
}
