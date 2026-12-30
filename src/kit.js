import { BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Euler, Matrix3, Matrix4, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Bake each model into one mesh. Normals follow the inverse transpose, including
// the non-uniform scaling used in the crowns of the trees.
const primitives = new Map();
function shape(key, build) {
  if(!primitives.has(key)) primitives.set(key,build());
  return primitives.get(key);
}
const unit = new Vector3(1,1,1);
const up = new Vector3(0,1,0);
const point = arr => new Vector3(...arr);
const rotation = (x=0,y=0,z=0)=>new Quaternion().setFromEuler(new Euler(x,y,z));
export function createKit(){
  let parent = new Matrix4();
  const vertices=[], normals=[], colors=[], indices=[];
  const p = new Vector3(), n = new Vector3(), col = new Color();
  function append(geo,x,y,z,w,h,d,color,q) {
    const m = new Matrix4().compose(new Vector3(x,y,z),q,new Vector3(w,h,d)).premultiply(parent);
    const nm = new Matrix3().getNormalMatrix(m);
    const {position,normal}=geo.attributes, base=vertices.length/3;
    col.set(color);
    for(let i=0;i<position.count;i++) {
      p.fromBufferAttribute(position,i).applyMatrix4(m);
      n.fromBufferAttribute(normal,i).applyNormalMatrix(nm);
      vertices.push(p.x,p.y,p.z);normals.push(n.x,n.y,n.z);
      colors.push(col.r,col.g,col.b);
    }
    const idx=geo.index;
    for(let i=0;i<(idx?idx.count:position.count);i++) indices.push(base+(idx?idx.getX(i):i));
  }
  function between(a,b,w,d,color,geometry) {
    const dir=point(b).sub(point(a)), mid=point(a).lerp(point(b),.5),len=dir.length();
    if(len<1e-7)return;
    append(geometry,mid.x,mid.y,mid.z,w,len,d,color,new Quaternion().setFromUnitVectors(up,dir.normalize()));
  }
  const cube=shape('box',()=>new BoxGeometry());
  const tube=(s,top=1)=>shape('c'+s+','+top,()=>new CylinderGeometry(top,1,1,s));
  function tri(a,b,c,color) {
    const i=vertices.length/3, A=point(a).applyMatrix4(parent), B=point(b).applyMatrix4(parent), C=point(c).applyMatrix4(parent);
    n.crossVectors(B.clone().sub(A),C.clone().sub(A)).normalize();col.set(color);
    for(const v of [A,B,C]){
      vertices.push(v.x,v.y,v.z);normals.push(n.x,n.y,n.z);colors.push(col.r,col.g,col.b);
    }
    indices.push(i,i+1,i+2);
  }
  return {
    box(x,y,z,w,h,d,color,bevel=0,rx,ry,rz) {
      const q=rotation(rx,ry,rz);
      if(!bevel)append(cube,x,y,z,w,h,d,color,q);
      else append(shape('b'+[w,h,d,bevel],()=>new RoundedBoxGeometry(w,h,d,1,bevel)),x,y,z,1,1,1,color,q);
    },
    cyl(x,y,z,r,h,color,sides=10,rx,ry,rz,top=r){
      append(tube(sides,top/r),x,y,z,r,h,r,color,rotation(rx,ry,rz));
    },
    ball(x,y,z,w,h,d,color,sides=8){
      append(shape('s'+sides,()=>new SphereGeometry(1,sides,Math.max(3,Math.round(sides*.66)))),x,y,z,w,h,d,color,rotation());
    },
    ring(x,y,z,r,t,color,segments=16,sides=6,rx,ry,rz) {
      append(shape('t'+[r,t,segments,sides],()=>new TorusGeometry(r,t,sides,segments)),x,y,z,1,1,1,color,rotation(rx,ry,rz));
    },
    beam:(a,b,w,d,c)=>between(a,b,w,d,c,cube),
    rod:(a,b,r,c,s=8)=>between(a,b,r,r,c,tube(s)),
    tri, quad(a,b,c,d,col){tri(a,b,c,col);tri(a,c,d,col)},
    group(x,y,z,rx,ry,rz,build){
      const prev=parent;
      parent=prev.clone().multiply(new Matrix4().compose(new Vector3(x,y,z),rotation(rx,ry,rz),unit));
      try{build()}finally{parent=prev}
    },
    finish(){
      const geo=new BufferGeometry();
      for(const [name,data] of [['position',vertices],['normal',normals],['color',colors]]) geo.setAttribute(name,new BufferAttribute(new Float32Array(data),3));
      geo.setIndex(indices);geo.computeBoundingSphere();
      return geo;
    }
  };
}
