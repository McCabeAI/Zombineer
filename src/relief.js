// North is up. Sample centres are 80 m east-west and 125 m north-south.
// The aspect ratio compensates for the ground plane's foreshortening.
const W=960, H=720, STRIDE=8
const STEP_X=128/W, STEP_Z=150/H
let cached

// Periodic gradient lattice. The smallest features are still larger than a
// texel. Each successive octave rotates away from the previous lattice.
const gx=new Float32Array(65536), gz=new Float32Array(65536)
{
  let s=552316
  for(let i=0;i<gx.length;i++){
    s=(Math.imul(s,1664525)+1013904223)>>>0
    const a=s*1.4629180792671596e-9
    gx[i]=Math.cos(a); gz[i]=Math.sin(a)
  }
}
export function noise(x,z) {
  const a=Math.floor(x), b=Math.floor(z)
  const u=x-a,v=z-b, sx=u*u*(3-2*u), sz=v*v*(3-2*v)
  const p=(a&255)|((b&255)<<8), q=((a+1)&255)|((b&255)<<8)
  const r=(p+256)&65535, s=(q+256)&65535
  const lo=(1-sx)*(gx[p]*u+gz[p]*v)+sx*(gx[q]*(u-1)+gz[q]*v)
  const hi=(1-sx)*(gx[r]*u+gz[r]*(v-1))+sx*(gx[s]*(u-1)+gz[s]*(v-1))
  return 1.66*(lo+sz*(hi-lo))
}
function smooth(a,b,x) {
  if(x<=a)return 0
  if(x>=b)return 1
  const t=(x-a)/(b-a)
  return t*t*(3-2*t)
}
function oval(x,z,w,d) {
  return 1-smooth(.27,1.3,x*x/(w*w)+z*z/(d*d))
}

// Work in kilometres. The same soft masks drive both the painted atlas and
// point queries. Use a broad floodplain near camp and narrower bends upstream.
export function climate(x,z,out,i) {
  const p=noise(x*.054+4,z*.061-9)
  const q=noise(z*.126+18,x*.126+.72)
  const r=noise(.26*x-.15*z+3,.15*x+.26*z)
  const u=x+3.3*p+1.52*q+.62*r, v=z+3*q+.69*r
  const bend=4.2*Math.sin(z*.113)+1.94*Math.sin(z*.268)
  const valley=1-smooth(3,13,Math.abs(u-bend))
  const clearing=1-oval(x,z,11.7,8.6)
  const m=oval(u+37+.215*(v+35),v+35,20,34)
  const d=(1-smooth(-28,-12,u-.19*(v-32)))*smooth(10,25,v-.13*(u+38))
  const north=Math.max(oval(u+7-.24*(v+42),v+43,23,35),oval(u+14,v+18,16,17))
  const south=oval(u+3.6*Math.sin(v*.143),v-36,12,35)
  const east=oval(u-50-.32*(v-34),v-34,14.2,24)
  // Uneven timber belt, with fingers reaching across both sides of the old road.
  const timber=Math.max(oval(u-37+.22*(v+44),v+45,11,14),oval(u-29,v+48,8,8))
  const forest=Math.max(north,south,east,timber)*clearing*(1-.47*valley)
  out[i]=m
  out[i+1]=forest*(1-m)*(1-d)
  out[i+2]=d
  out[i+3]=valley
  out[i+4]=p
  out[i+5]=q
  out[i+6]=r
  out[i+7]=noise(.081*x-.047*z+5,.047*x+.081*z+5)
}

const sample=new Float32Array(STRIDE)
export function biome(x,z) {
  climate(x*.001,z*.001,sample,0)
  if(sample[0]>.32)return 'mountain'
  if(sample[2]>.51)return 'desert'
  if(sample[1]>.49)return 'forest'
  return sample[3]>.5?'valley':'grassland'
}

export function mountains(x,z,p,q,r) {
  // Nested ridges: erosion splits high spurs into smaller ones. Broadly
  // parallel ranges run towards the north-east, with wandering saddles.
  const u=x+2.29*p+.862*q+.324*r,v=z+2.26*q+.6*r
  const a=1-Math.abs(noise(.068*u+.039*v+7,.022*u-.052*v+11))
  const b=1-Math.abs(noise(.119*v-.057*u-5,.094*u+.132*v+3))
  const c=1-Math.abs(noise(.319*u+.095*v-8,.21*v-.153*u))
  const e=1-Math.abs(noise(.41*v-.46*u,.46*v+.41*u))
  const ridge=a*a*(.56+.31*b*b)+.22*b*b+.126*c*c+.056*e*e
  return 5+48*ridge
}

function paint(image) {
  // Low frequency information only needs one sample per four pixels. Expand
  // it a scanline at a time to avoid retaining several full-sized masks.
  const cols=W/4+1, pitch=cols*STRIDE
  const data=new Float32Array((H/4+1)*pitch)
  const row=new Float32Array(pitch)
  const height=new Float32Array(W*H)
  for(let j=0;j<=H/4;j++)for(let i=0;i<cols;i++)
    climate(-60+STEP_X*4*i,-70+STEP_Z*4*j,data,j*pitch+i*STRIDE)

  let grain=96308
  for(let j=0;j<H;j++){
    const z=-70+(j+.5)*STEP_Z
    const off=(j>>2)*pitch, f=((j&3)+.5)*.25
    for(let i=0;i<pitch;i++)row[i]=data[off+i]*(1-f)+data[off+pitch+i]*f
    for(let i=0;i<W;i++){
      const x=-60+(i+.5)*STEP_X, index=W*j+i
      const a=(i>>2)*STRIDE,b=a+STRIDE,l=((i&3)+.5)*.25,k=1-l
      const m=row[a]*k+row[b]*l, trees=row[a+1]*k+row[b+1]*l
      const desert=row[a+2]*k+row[b+2]*l, valley=row[a+3]*k+row[b+3]*l
      const p=row[a+4]*k+row[b+4]*l, q=row[a+5]*k+row[b+5]*l
      const r=row[a+6]*k+row[b+6]*l, meadow=row[a+7]*k+row[b+7]*l
      const fine=noise(.567*x+.392*z,.52*z-.451*x)
      const detail=noise(1.45*z-.701*x,.9*z+1.28*x)
      const hills=5.2*meadow+1.61*q+.81*r+.293*fine+.101*detail
      let h=hills*(1.42-.53*valley)
      const warm=18*p+14*q+13*meadow+6*r+4*fine+2*detail
      let red=189-42*valley+warm,green=197-15*valley+.57*warm,blue=91-16*valley+.44*warm
      red+=trees*(92+warm*.38-red)
      green+=trees*(140+warm*.34-green)
      blue+=trees*(72+warm*.23-blue)
      if(desert>0){
        const phase=2.27*z+.21*x+4.43*p+3.29*q+.649*r+1.41*meadow
        const dune=Math.sin(phase)-.31*Math.cos(phase*2+.54)
        h+=desert*(dune*.62-h*.49)
        red+=desert*(229+.41*warm-red)
        green+=desert*(167+.56*warm-green)
        blue+=desert*(91+.48*warm-blue)
      }
      if(m>0){
        const ridge=m*mountains(x,z,p,q,r)
        const rock=smooth(1,18,ridge), snow=smooth(33,51,ridge+2*r+1.54*fine+.73*detail)
        h+=ridge*.62
        red+=rock*(154+.41*warm-red)
        green+=rock*(132+.34*warm-green)
        blue+=rock*(107+.28*warm-blue)
        red+=snow*(255-red)
        green+=snow*(253-green)
        blue+=snow*(231-blue)
      }
      height[index]=h
      grain=(Math.imul(1664525,grain)+1013904223)>>>0
      const jitter=((grain>>>24)-127)*.032
      const n=index*4
      image[n]=red+jitter; image[n+1]=green+jitter; image[n+2]=blue+jitter; image[n+3]=255
    }
  }
  // Central differences for the slope facing the upper-left sun. Preserve
  // cool fill light on the shaded side and soft yellow highlights on ridges.
  for(let j=0;j<H;j++)for(let i=0;i<W;i++){
    const p=j*W+i,n=p*4
    const dx=height[i<W-1?p+1:p]-height[i?p-1:p]
    const dy=height[j<H-1?p+W:p]-height[j?p-W:p]
    const tilt=.82*dx+.43*dy
    const shade=tilt*29/Math.sqrt(1+.287*(dx*dx+.424*dy*dy))
    image[n]+=shade
    image[n+1]+=.907*shade
    image[n+2]+=(shade>0 ? .79 : .55)*shade
  }
}

export function reliefCanvas() {
  if(cached)return cached
  const canvas=document.createElement('canvas')
  canvas.width=W; canvas.height=H
  const g=canvas.getContext('2d')
  const atlas=g.createImageData(W,H)
  paint(atlas.data)
  g.putImageData(atlas,0,0)
  const result=document.createElement('canvas')
  result.width=1600; result.height=1200
  result.getContext('2d').drawImage(canvas,0,0,1600,1200)
  cached=result
  return result
}
