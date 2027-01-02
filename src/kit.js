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
  // A curved sheet through a grid of points, shaded smoothly. Repeat a row to
  // leave a crease. Faces turn outward from the middle unless told otherwise.
  // A list of colours paints one band between each pair of rows.
  function skin(rows,color,{close=false,out}={}) {
    const R=rows.length,C=rows[0].length,at=rows.map(r=>r.map(q=>point(q).applyMatrix4(parent)));
    const sums=at.map(r=>r.map(()=>new Vector3())),mid=new Vector3(),u=new Vector3(),v=new Vector3(),face=new Vector3();
    const eye=out&&point(out).applyMatrix4(parent);
    let volume=0;
    for(const r of at)for(const q of r)mid.add(q);
    mid.divideScalar(R*C);
    for(let i=0;i<R-1;i++)for(let j=0;j<(close?C:C-1);j++) {
      const e=(j+1)%C,a=at[i][j],b=at[i][e],c=at[i+1][e],d=at[i+1][j];
      const f=face.subVectors(c,a).cross(v.subVectors(d,b));
      if(f.lengthSq()<1e-16)continue;
      for(const [y,x] of [[i,j],[i,e],[i+1,e],[i+1,j]])sums[y][x].add(f);
      volume+=eye?f.dot(u.subVectors(eye,a)):f.dot(u.copy(a).add(c).multiplyScalar(.5).sub(mid));
    }
    const turn=volume<0?-1:1;
    // Points that meet, such as the tip of a dome, share one direction.
    for(let i=0;i<R;i++)if(C>2&&at[i].every(q=>q.distanceToSquared(at[i][0])<1e-12)) {
      const f=sums[i].reduce((s,q)=>s.add(q),new Vector3());
      for(const q of sums[i])q.copy(f);
    }
    const bands=Array.isArray(color),start=[];
    for(let i=0;i<R;i++)for(const paint of bands&&i>0&&i<R-1?[color[i-1],color[i]]:[bands?color[Math.min(i,R-2)]:color]) {
      start.push([i,vertices.length/3]);col.set(paint);
      for(let j=0;j<C;j++) {
        const q=at[i][j];n.copy(sums[i][j]).multiplyScalar(turn).normalize();
        vertices.push(q.x,q.y,q.z);normals.push(n.x,n.y,n.z);colors.push(col.r,col.g,col.b);
      }
    }
    for(let i=0;i<R-1;i++) {
      const a=start.findLast(s=>s[0]===i)[1],d=start.find(s=>s[0]===i+1)[1];
      for(let j=0;j<(close?C:C-1);j++) {
        const e=(j+1)%C;
        const side=(x,y,z,A,B,D)=>{
          if(A.distanceToSquared(B)<1e-12||B.distanceToSquared(D)<1e-12||A.distanceToSquared(D)<1e-12)return;
          turn>0?indices.push(x,y,z):indices.push(x,z,y);
        };
        side(a+j,a+e,d+e,at[i][j],at[i][e],at[i+1][e]);
        side(a+j,d+e,d+j,at[i][j],at[i+1][e],at[i+1][j]);
      }
    }
  }
  // Halve the longest edge of every face that has an edge longer than size
  // which will no longer be straight. Neighbours share the same midpoints.
  function refine(first,size,move) {
    const todo=indices.splice(first),mids=new Map(),spans=new Map(),ends=new Map();
    const key=(a,b)=>a<b?a*4194304+b:b*4194304+a;
    const end=i=>{
      if(!ends.has(i))ends.set(i,move(vertices[i*3],vertices[i*3+1],vertices[i*3+2]));
      return ends.get(i);
    };
    // Length of an edge, negative while it stays straight enough.
    const gap=(a,b)=>{
      const [x,y,z]=[vertices[a*3],vertices[a*3+1],vertices[a*3+2]];
      const dx=vertices[b*3]-x,dy=vertices[b*3+1]-y,dz=vertices[b*3+2]-z,len=Math.hypot(dx,dy,dz);
      if(len<=size)return -len;
      const id=key(a,b);let span=spans.get(id);
      if(span===undefined) {
        const u=end(a),v=end(b);span=-len;
        for(const t of [.5,.25,.75]) {
          const m=move(x+dx*t,y+dy*t,z+dz*t);
          if(Math.hypot(m[0]-u[0]-(v[0]-u[0])*t,m[1]-u[1]-(v[1]-u[1])*t,m[2]-u[2]-(v[2]-u[2])*t)>.016){span=len;break}
        }
        spans.set(id,span);
      }
      return span;
    };
    const half=(a,b)=>{
      const id=key(a,b);let m=mids.get(id);
      if(m===undefined) {
        m=vertices.length/3;mids.set(id,m);
        const q=[0,1,2].map(i=>normals[a*3+i]+normals[b*3+i]),len=Math.hypot(...q)||1;
        for(let i=0;i<3;i++){vertices.push((vertices[a*3+i]+vertices[b*3+i])/2);normals.push(q[i]/len);colors.push(colors[a*3+i])}
      }
      return m;
    };
    while(todo.length) {
      const c=todo.pop(),b=todo.pop(),a=todo.pop(),i=gap(a,b),j=gap(b,c),l=gap(c,a),x=Math.abs(i),y=Math.abs(j),z=Math.abs(l),most=Math.max(x,y,z);
      if(i<=0&&j<=0&&l<=0)indices.push(a,b,c);
      else if(x===most){const m=half(a,b);todo.push(a,m,c,m,b,c)}
      else if(y===most){const m=half(b,c);todo.push(a,b,m,a,m,c)}
      else{const m=half(c,a);todo.push(a,b,m,m,b,c)}
    }
  }
  // Push finished shapes out of true, the way a crash does.
  // A size splits long faces first, so that flat panels can buckle too.
  function warp(move,build,size=0) {
    const prev=parent,from=vertices.length,first=indices.length;
    parent=new Matrix4();
    try{build()}finally{parent=prev}
    if(size)refine(first,size,move);
    const nm=new Matrix3().getNormalMatrix(prev),e=.004;
    for(let i=from;i<vertices.length;i+=3) {
      const x=vertices[i],y=vertices[i+1],z=vertices[i+2],nx=normals[i],ny=normals[i+1],nz=normals[i+2];
      const o=move(x,y,z);
      // Two short steps along the surface show which way it faces afterwards.
      let ax=Math.abs(nx)<.8?0:nz,ay=Math.abs(nx)<.8?nz:0,az=Math.abs(nx)<.8?-ny:-nx;
      const r=e/(Math.hypot(ax,ay,az)||1);ax*=r;ay*=r;az*=r;
      const bx=ny*az-nz*ay,by=nz*ax-nx*az,bz=nx*ay-ny*ax,s=move(x+ax,y+ay,z+az),t=move(x+bx,y+by,z+bz);
      const ux=s[0]-o[0],uy=s[1]-o[1],uz=s[2]-o[2],vx=t[0]-o[0],vy=t[1]-o[1],vz=t[2]-o[2];
      n.set(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx);
      if(n.lengthSq()>1e-16)n.normalize();else n.set(nx,ny,nz);
      p.set(o[0],o[1],o[2]).applyMatrix4(prev).toArray(vertices,i);n.applyNormalMatrix(nm).toArray(normals,i);
    }
  }
  return {
    skin,warp,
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
