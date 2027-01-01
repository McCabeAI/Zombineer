// Project the same indexed model used by the WebGL view into a transparent
// image. The two depth buffers belong to this model only, never to the map.
import { RISE, RUN } from './camera.js';

const length = Math.hypot(-.61, 1, .44);
const lx = -.61 / length, ly = 1 / length, lz = .44 / length;
const lateral = Math.hypot(lx,lz), ux = lz/lateral, uz = -lx/lateral;
const gamma = new Uint8ClampedArray(4096);
for (let i=0; i<gamma.length; i++) {
  const v=i/(gamma.length-1);
  gamma[i]=255*(v<.0031308 ? v*12.92 : 1.055*Math.pow(v,1/2.4)-.055);
}

function view(positions) {
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for (let i=0; i<positions.length; i+=3) {
    const x=positions[i], y=positions[i+1];
    if (x<left) left=x;
    if (x>right) right=x;
    if (y<top) top=y;
    if (y>bottom) bottom=y;
  }
  const x=2-Math.floor(left),y=2-Math.floor(top);
  const width=x+Math.ceil(right)+3, height=y+Math.ceil(bottom)+3;
  return {positions,width,height,x,y,z:new Float32Array(width*height).fill(-Infinity)};
}

// A single scan converter handles both light space and camera space.
// All attributes are affine under orthographic projection.
function draw(view, indices, lit) {
  const {positions:p, width, x, y, z}=view;
  for (let i=0; i<indices.length; i+=3) {
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3;
    const ax=p[a]+x,ay=p[a+1]+y;
    const bx=p[b]+x,by=p[b+1]+y;
    const cx=p[c]+x,cy=p[c+1]+y;
    const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
    if(det>=-1e-8) continue;
    const left=Math.ceil(Math.min(ax,bx,cx)),right=Math.floor(Math.max(ax,bx,cx));
    const top=Math.ceil(Math.min(ay,by,cy)),bottom=Math.floor(Math.max(ay,by,cy));
    const ux=(by-cy)/det, uy=(cx-bx)/det, vx=(cy-ay)/det, vy=(ax-cx)/det;
    const za=p[a+2]-p[c+2], zb=p[b+2]-p[c+2], zc=p[c+2];
    for(let py=top;py<=bottom;py++){
      let u=(left-cx)*ux+(py-cy)*uy, v=(left-cx)*vx+(py-cy)*vy;
      let q=py*width+left;
      for(let px=left; px<=right; px++,q++,u+=ux,v+=vx){
        if (u<-.00001 || v<-.00001 || u+v>1.00001) continue;
        const d=za*u+zb*v+zc;
        if(d<=z[q])continue;
        z[q]=d;
        if (lit) lit(q,a,b,c,u,v,1-u-v);
      }
    }
  }
}

// Creases and overlapping parts darken locally. Reject large depth gaps,
// such as the space between a blade and the opposite face of the tower.
function contact(view,pixels,ppm) {
  const {width:w,height:h,z}=view;
  const radius=Math.max(2,Math.min(10,Math.round(ppm*.089)));
  const taps=[1,-1,w,-w,(w+1)*radius,-(w+1)*radius,(w-1)*radius,(1-w)*radius];
  for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    const p=y*w+x, d=z[p];
    if(d===-Infinity)continue;
    let shadow=0;
    const count=x>=radius && x<w-radius && y>=radius && y<h-radius ? 8 : 4;
    for (let i=0;i<count;i+=2) {
      const s=i<4 ? 1 : radius*1.41;
      const a=(z[p+taps[i]]-d)/s, b=(z[p+taps[i+1]]-d)/s;
      if(a+b<.35) continue;
      if(a>0 && a<11)shadow+=Math.min(a,1)*(1-a/11);
      if(b>0 && b<11)shadow+=Math.min(b,1)*(1-b/11);
    }
    if(shadow>0) {
      const f=1-.071*shadow;
      pixels[p*4]*=f; pixels[p*4+1]*=f; pixels[p*4+2]*=f;
    }
  }
}

export function raster(geo,yaw,ppm=42,axis='',angle=0,pose){
  const xyz = geo.attributes.position.array;
  if(!xyz.length)return {pixels:new Uint8ClampedArray(4),width:1,height:1,x:0,y:0};
  const normals=geo.attributes.normal.array, colors=geo.attributes.color.array;
  const graded=geo.attributes.color.itemSize===4;
  const indices=geo.index.array;
  const camera=new Float32Array(xyz.length), sun=new Float32Array(xyz.length);
  const lamps=new Float32Array(xyz.length);
  const pitch=axis==='x'?angle:pose?.pitch||0,roll=axis==='z'?angle:pose?.roll||0;
  const cx=Math.cos(pitch),sx=Math.sin(pitch),cz=Math.cos(roll),sz=Math.sin(roll);
  const cy=Math.cos(yaw),sy=Math.sin(yaw),pivot=pose?(pose.pivot??.74):0;
  const twist=pose?.twist||0,ct=Math.cos(twist),st=Math.sin(twist);
  for(let i=0;i<xyz.length;i+=3){
    for(let pass=0;pass<2;pass++){
      const source=pass ? normals : xyz;
      let a=source[i],b=source[i+1],d=source[i+2];
      // Match the WebGL YXZ transform. Normals rotate without translation.
      if(!pass)b-=pivot;
      if(twist){const x=a*ct+d*st;d=d*ct-a*st;a=x}
      if(roll){const x=a*cz-b*sz;b=a*sz+b*cz;a=x}
      if(pitch){const y=b*cx-d*sx;d=b*sx+d*cx;b=y}
      if(!pass)b+=pivot;
      const X=a*cy+d*sy, Y=b, Z=d*cy-a*sy;
      if(!pass) {
        camera[i]=ppm*X;
        camera[i+1]=ppm*(RISE*Z-RUN*Y);
        camera[i+2]=ppm*(RISE*Y+RUN*Z);
        sun[i]=ppm*(ux*X+uz*Z);
        sun[i+1]=ppm*(-lateral*Y+ly*(ux*Z-uz*X));
        sun[i+2]=ppm*(lx*X+ly*Y+lz*Z);
      } else {
        lamps[i]=.44+.116*Y+.28*Math.max(0,.267*X+.534*Y-.802*Z);
        lamps[i+1]=Math.max(0,lx*X+ly*Y+lz*Z);
        const half=Math.max(0,-.266*X+.779*Y+.565*Z);
        const q=half*half*half*half;
        lamps[i+2]=q*q*q*q*q*q;
      }
    }
  }
  const scene=view(camera), light=view(sun);
  const {width,height,x,y}=scene;
  const pixels=new Uint8ClampedArray(width*height*4);
  draw(light,indices,null);
  const sw=light.width, map=light.z;
  draw(scene,indices,(p,a,b,c,u,v,w)=>{
    const fill=u*lamps[a]+v*lamps[b]+w*lamps[c];
    let direct=u*lamps[a+1]+v*lamps[b+1]+w*lamps[c+1], shine=0;
    if (direct>0) {
      const sx=light.x+sun[a]*u+sun[b]*v+sun[c]*w;
      const sy=light.y+sun[a+1]*u+sun[b+1]*v+sun[c+1]*w;
      const depth=sun[a+2]*u+sun[b+2]*v+sun[c+2]*w+Math.min(3.5,.59/direct+.46);
      const ix=sx|0,iy=sy|0,tx=sx-ix,ty=sy-iy,k=ix+iy*sw;
      const shade=((1-tx)*(map[k]>depth)+tx*(map[k+1]>depth))*(1-ty)
                 +((1-tx)*(map[k+sw]>depth)+tx*(map[k+sw+1]>depth))*ty;
      direct*=1-shade*.87;
      shine=(lamps[a+2]*u+lamps[b+2]*v+lamps[c+2]*w)*direct*.12;
    }
    // Kit solids have a flat pigment. The graded terrain uses vertex RGBA,
    // including the fade into the existing ground outside the excavation.
    let r=colors[a],g=colors[a+1],blue=colors[a+2],alpha=1;
    if(graded){
      const i=a/3*4,j=b/3*4,k=c/3*4;
      const grain=.8+.18*((Math.imul(p^Math.imul(p,p)>>>6,0x6c8e9cf5)>>>24)/255);
      r=grain*(u*colors[i]+v*colors[j]+w*colors[k]);
      g=grain*(u*colors[i+1]+v*colors[j+1]+w*colors[k+1]);
      blue=grain*(u*colors[i+2]+v*colors[j+2]+w*colors[k+2]);
      alpha=u*colors[i+3]+v*colors[j+3]+w*colors[k+3];
    }
    pixels[4*p]=gamma[Math.min(4095,4095*(r*(fill+direct*.89)+shine))|0];
    pixels[4*p+1]=gamma[Math.min(4095,4095*(g*(fill*.955+direct*.787)+shine*.91))|0];
    pixels[4*p+2]=gamma[Math.min(4095,4095*(blue*(fill*.895+direct*.63)+shine*.72))|0];
    pixels[4*p+3]=255*alpha;
  });
  contact(scene,pixels,ppm);
  return {pixels,width,height,x,y};
}
