import { biome } from './relief.js'
import { groundDetail } from './sand-track.js'
import { landmarks, plots, builtGround } from './landmarks.js'
import { waterline, extent } from './region.js'

// Between the map's symbols and the real trees one gives way to the other. The
// trees grow in one by one where they really stand, and the symbols fade.
// `near` is 1 where the view is close enough for every tree.
const BLEND=.42
export function treesIn(near) {
  if(near>=1)return {real:1,symbols:0}
  const t=Math.max(0,(near-BLEND)/(1-BLEND)),u=t*t*(3-2*t)
  // The symbols stay until the trees can do without them, or a wood would be
  // bald on the way.
  return {real:u,symbols:1-t*t*t}
}
// How much of its full size a tree has. Each has its own turn to come.
export function grown(x,z,real) {
  if(real>=1)return 1
  const n=Math.sin(x*12.9898+z*78.233)*43758.5453,turn=n-Math.floor(n)
  return Math.max(0,Math.min(1,(real*1.2-turn)/.2))
}

// Symbols for the regional view. All tile and tree positions are anchored
// in world space so a drag only exposes new tiles at the edge of the view.
const N=22, UNIT=14, SIZE=N*UNIT, LIMIT=80
const tiles=new Map()
// Trees, a stone, two cacti, then two kinds of mountain top.
const KINDS=10
let symbols

function sheet(w,h) {
  const c=document.createElement('canvas')
  c.width=w; c.height=h
  return c
}
function makeSymbols() {
  const atlas=sheet(48*KINDS,64), g=atlas.getContext('2d')
  function shape(c,...p) {
    g.fillStyle=c; g.beginPath(); g.moveTo(p[0],p[1])
    for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1])
    g.closePath();g.fill()
  }
  function oval(x,y,w,h,c) {
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fill()
  }
  for(let i=0;i<KINDS;i++){
    g.save();g.translate(i*48+19,52)
    oval(5,0,18,7,'rgba(35,50,23,.27)')
    oval(1,0,10,4,'rgba(40,39,23,.27)')
    if(i<5) {
      g.fillStyle='#503720';g.fillRect(-2.1,-21,4.3,22)
      if(i<3){
        const [shadow,mid,light]=[
          ['#153e3b','#246049','#59924e'],
          ['#1c4e38','#447745','#89ac51'],
          ['#143b3e','#26594d','#498068']
        ][i]
        for(let j=0;j<3;j++){
          const w=14-2.7*j,y=-8-10*j,tip=y-21
          shape(shadow,-w,y,0,tip,w,y,7,y+3,-6,y+3)
          shape(mid,-w,y,0,tip,5,y-4,-2,y+1)
          shape(light,-w,y,0,tip,-2,y-6)
        }
      }else{
        const c=i===3?['#355729','#668735','#a2b836']:['#3b5f2b','#769d32','#c0ca52']
        oval(0,-23,16.5,17,c[0]);oval(-3,-27,14.5,14,c[1])
        oval(6,-32,7,9,c[1]);oval(-5,-34,9.1,9.5,c[2]);oval(-11,-26,6,7,c[2])
      }
    } else if(i===5) {
      shape('#73624c',-16,-3,-8,-22,6,-26,14,-13,18,-1,9,3,-9,3)
      shape('#cdb183',-16,-3,-8,-22,6,-26,1,-11,-9,-5)
      shape('#a28a6c',1,-11,6,-26,14,-13,6,-2,-9,-5)
    } else if(i>7) {
      // The same snowy tops as close up: a pale side, a dark one and a cap.
      const top=(x,y,w,h)=>{
        shape('#5b4a4c',x-.1*w,y-h,x+.55*w,y-.12*h,x+.38*w,y+2,x,y+3)
        shape('#8b7565',x-.1*w,y-h,x+.02*w,y+3,x-.42*w,y+1,x-.52*w,y-.2*h)
        shape('#a68f78',x-.1*w,y-h,x-.16*w,y-.3*h,x-.52*w,y-.2*h)
        shape('#fbe9cd',x-.1*w,y-h,x-.3*w,y-.62*h,x-.13*w,y-.52*h,x-.03*w,y-.6*h)
        shape('#c3ab9b',x-.1*w,y-h,x-.03*w,y-.6*h,x+.16*w,y-.6*h)
      }
      if(i===8){top(9,-3,20,27);top(-3,0,27,45)}
      else {top(-8,-3,18,26);top(7,-1,24,36);top(-4,2,15,17)}
    } else {
      g.lineCap='round';g.lineJoin='round'
      for(const [c,w,dx] of [['#426337',7,0],['#8f9f46',3,-1.4]]){
        g.strokeStyle=c;g.lineWidth=w
        g.beginPath();g.moveTo(dx,-1);g.lineTo(dx,-39)
        g.moveTo(dx,-19);g.lineTo(dx-10,-24);g.lineTo(dx-10,-33)
        g.moveTo(dx,-12);g.lineTo(dx+10,-17);g.lineTo(dx+10,-25);g.stroke()
      }
      if(i===7)oval(-1,-41,4,4,'#c05e30')
    }
    g.restore()
  }
  // Prepare three sets of tiny stamps once. A tile needs one image upload,
  // independent of how many trees it contains.
  return [11,14,16,26,34].map(w=>{
    const h=Math.round(w*64/48),ctx=sheet(w*KINDS,h).getContext('2d')
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(atlas,0,0,KINDS*w,h)
    return {w,h,data:ctx.getImageData(0,0,w*KINDS,h).data}
  })
}

function stamp(out,{w,h,data},sprite,x,y) {
  const left=Math.round(x-w*.396),top=Math.round(y-h*.8125)
  const x0=Math.max(0,-left),x1=Math.min(w,SIZE-left)
  const y0=Math.max(0,-top),y1=Math.min(h,SIZE-top)
  for(let j=y0;j<y1;j++){
    let q=4*((top+j)*SIZE+left+x0),p=4*((j*KINDS+sprite)*w+x0)
    for(let i=x0;i<x1;i++,p+=4,q+=4){
      const a=data[p+3]
      if(a===0)continue
      if(a===255||!out[q+3]){
        out[q]=data[p];out[q+1]=data[p+1];out[q+2]=data[p+2];out[q+3]=a
      }else{
        const b=out[q+3]*(1-a/255),f=a/(a+b)
        out[q]+=(data[p]-out[q])*f
        out[q+1]+=(data[p+1]-out[q+1])*f
        out[q+2]+=(data[p+2]-out[q+2])*f
        out[q+3]=a+b
      }
    }
  }
}

const tileId=(tx,tz,step,local)=>(local?'local/':'')+step+'/'+tx+'/'+tz
function tile(tx,tz,step,local) {
  const id=tileId(tx,tz,step,local)
  if(tiles.has(id)) {
    const hit=tiles.get(id)
    tiles.delete(id);tiles.set(id,hit)
    return hit
  }
  // At the intermediate zoom the atlas uses symbols instead of individual
  // trees. Check the same footprints, including both banks of each approach.
  const nearby=step>256?[]:(local?plots:landmarks).filter(p=>
    Math.abs(p.x-(tx+.5)*N*step)<p.width/2+(N/2+3)*step&&
    Math.abs(p.z-(tz+.5)*N*step)<p.depth/2+(N/2+3)*step)
  let canvas,g,im
  if(!symbols)symbols=makeSymbols()
  let s=0
  function rand(){
    s=(Math.imul(s,1664525)+1013904223)>>>0
    return s/4294967296
  }
  // Repeat the narrow fringe on both sides. Splitting a cluster across tile
  // edges then produces exactly the same canopy as drawing on one sheet.
  for(let j=-1;j<=N+3;j++)for(let i=-2;i<=N+1;i++){
    const a=tx*N+i,b=tz*N+j
    s=Math.imul(a,73856093)^Math.imul(b,19349663)^0x62b2ae35
    const x=(a+.5)*step,z=(b+.5)*step
    const type=biome(x+(rand()-.5)*step,z+(rand()-.5)*step)
    const wood=type==='forest', dry=type==='desert', peaks=type==='mountain'
    const density=wood ? .97:peaks ? .25:dry ? .042:type==='valley' ? .126:.056
    if(rand()>density)continue
    const count=wood?4:dry||peaks?1:1+Math.floor(rand()*3)
    const cx=rand()*.43-.215,cz=rand()*.4-.2
    for(let k=0;k<count;k++){
      const dx=wood?((k&1)-.5)*.506+(rand()-.5)*.356:cx+(rand()-.5)*.446
      const dz=wood?((k>>1)-.5)*.507+(rand()-.5)*.445:cz+(k-1)*.19+(rand()-.5)*.12
      const pos=rand(), tint=rand()
      const sprite=peaks?(pos<.2?5:tint<.55?8:9):dry?(pos<.56?5:tint<.7?6:7)
        :pos<(wood ? .935:.35)?Math.floor(tint*3):tint<.57?3:4
      const size=Math.floor(rand()*(dry||peaks?2:3))+(sprite>7?3:0)
      if(waterline(x+dx*step,z+dz*step)<.27*step)continue
      if(nearby.some(p=>builtGround(p,x+dx*step,z+dz*step,.75*step)))continue
      if(!canvas){
        canvas=sheet(SIZE,SIZE)
        g=canvas.getContext('2d')
        im=g.createImageData(SIZE,SIZE)
      }
      stamp(im.data,symbols[size],sprite,(i+.5+dx)*UNIT,(j+.5+dz)*UNIT)
    }
  }
  if(tiles.size>=LIMIT)tiles.delete(tiles.keys().next().value)
  if(canvas)g.putImageData(im,0,0)
  const layer=canvas||null
  tiles.set(id,layer)
  return layer
}

// The tiles one view needs, each as [x, z, step, close up, its size].
function needed(x0,x1,z0,z1,zoom) {
  const list=[]
  if(!(zoom>0&&Number.isFinite(zoom)))return list
  let step=2**Math.round(Math.log2(13/zoom)), span=N*step
  // A large display must fit in the tile pool even when a partial tile
  // appears on both edges. Use a coarser octave before eviction churn.
  const width=Math.min(x1,extent.east)-Math.max(x0,extent.west)
  const height=Math.min(z1,extent.south)-Math.max(z0,extent.north)
  if(!(width>0&&height>0))return list
  while((1+Math.ceil(width/span))*(1+Math.ceil(height/span))>LIMIT){
    step*=2
    span=N*step
  }
  const west=Math.floor(Math.max(x0,extent.west)/span)
  const north=Math.floor(Math.max(z0,extent.north)/span)
  const east=Math.ceil(Math.min(x1,extent.east)/span)
  const south=Math.ceil(Math.min(z1,extent.south)/span)
  for(let j=north;j<south;j++)for(let i=west;i<east;i++)list.push([i,j,step,zoom>=groundDetail,span])
  return list
}

// What there is of a tile in finer or coarser ones, for a view in a hurry.
function standIn(g,i,j,step,local,span,deep=2) {
  const half=span/2
  if(deep>0&&[0,1,2,3].some(k=>tiles.has(tileId(2*i+(k&1),2*j+(k>>1),step/2,local)))){
    for(let k=0;k<4;k++){
      const a=2*i+(k&1),b=2*j+(k>>1),id=tileId(a,b,step/2,local)
      if(!tiles.has(id))standIn(g,a,b,step/2,local,half,deep-1)
      else if(tiles.get(id))g.drawImage(tiles.get(id),a*half,b*half,half,half)
    }
    return
  }
  const from=tiles.get(tileId(i>>1,j>>1,step*2,local))
  if(from)g.drawImage(from,(i&1)*SIZE/2,(j&1)*SIZE/2,SIZE/2,SIZE/2,i*span,j*span,span,span)
}
// Stops after every tile, because a new one takes a while. With `rush`, new
// ones get that many ms in all, and the others are stood in for.
export function* canopySteps(g,x0,x1,z0,z1,zoom,rush=Infinity) {
  const until=rush===Infinity?rush:performance.now()+rush
  for(const [i,j,step,local,span] of needed(x0,x1,z0,z1,zoom)){
    if(!tiles.has(tileId(i,j,step,local))&&performance.now()>until){standIn(g,i,j,step,local,span);continue}
    const layer=tile(i,j,step,local)
    if(layer)g.drawImage(layer,i*span,j*span,span,span)
    yield
  }
}
// Makes one tile that view will need. False once they are all there.
export function canopyAhead(x0,x1,z0,z1,zoom) {
  const next=needed(x0,x1,z0,z1,zoom).find(([i,j,step,local])=>!tiles.has(tileId(i,j,step,local)))
  if(next)tile(...next)
  return !!next
}
