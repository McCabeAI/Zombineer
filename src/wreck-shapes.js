// The solid shape and weight of each wreck, measured from its model. Parts are
// drawn in chassis coordinates, +Z forward and wheels down, then laid on the
// roof or side the same way crashed-cars.js and rolled-trucks.js lay the model.
const box=(w,y0,y1,z0,z1)=>({x:[-w,w],profile:[[z0,y0],[z1,y0],[z1,y1],[z0,y1]]});
// Every outline must be convex, listed anticlockwise seen with +Z to the right.
const prism=(w,profile)=>({x:[-w,w],profile});
const wheels=(r,inner,outer,...at)=>at.flatMap(z=>[-1,1].map(s=>({wheel:true,x:s<0?[-outer,-inner]:[inner,outer],
 profile:Array.from({length:8},(_,i)=>{const a=(i+.5)*Math.PI/4;return [z+r*1.04*Math.cos(a),r+r*1.08*Math.sin(a)]})})));
const body=[[-1.9,.2],[1.85,.2],[2.07,.38],[2.05,.93],[-2.05,.97],[-2.09,.4]];
const cabin=top=>prism(.74,[[-1.5,.94],[1.02,.94],[.58,top],[-1.02,top]]);

// mass and centre are trial values. The masses of cars match the port test.
// drag is how hard it scrapes along the ground for its weight, also from there.
const shapes={
 roofCar:{mass:1550,drag:.64,centre:[0,.58,.22],lie:[Math.PI,0,1.422],size:[1.75,1.35,4.1],
  parts:[prism(.84,body),cabin(1.42),...wheels(.35,.67,.96,-1.31,1.32)]},
 smashedCar:{mass:1550,drag:.45,centre:[0,.58,.2],lie:[0,0,0],size:[1.75,1.4,4.1],
  parts:[prism(.84,[[-1.9,.26],[1.2,.26],[1.2,.97],[-2.05,.97],[-2.09,.4]]),
   prism(.74,[[1,.26],[1.9,.26],[1.98,.5],[1.72,1.2],[1.4,1.5],[1,1.5]]),cabin(1.63),...wheels(.35,.67,.96,-1.31,1.15)]},
 // Empty, with the engine in front and the frame low.
 sideTruck:{mass:5900,drag:.64,centre:[0,1.2,.35],lie:[Math.PI/2,1.74,1.24],size:[2.3,2.9,7.2],
  parts:[box(1.02,.52,1.02,-3.66,3.6),box(1.24,1,3.45,-3.72,1.38),
   prism(1.15,[[1.2,.88],[3.6,.8],[3.62,1.75],[3.1,2.84],[1.2,2.84]]),...wheels(.545,.8,1.24,-2.8,-1.59,2.71)]}
};
// Turn a part into corner points for the physics engine and flat faces for
// the soil. A point p is inside where n.p<=d for every face.
function solid({x:[x0,x1],profile,wheel},[a,tx,ty]){
 const c=Math.cos(a),s=Math.sin(a),put=(x,y,z)=>[x*c-y*s+tx,x*s+y*c+ty,z];
 const points=[x0,x1].flatMap(x=>profile.map(([z,y])=>put(x,y,z))),faces=[];
 const face=(nx,ny,nz,p)=>{const n=[nx*c-ny*s,nx*s+ny*c,nz];faces.push([...n,n[0]*p[0]+n[1]*p[1]+n[2]*p[2]])};
 face(-1,0,0,points[0]);face(1,0,0,points[profile.length]);
 profile.forEach(([z,y],i)=>{
  const [u,v]=profile[(i+1)%profile.length],l=Math.hypot(u-z,v-y);
  face(0,-(u-z)/l,(v-y)/l,points[i]);
 });
 // The ground meets a slightly smaller copy, because the dirt itself holds the
 // wreck up (see wrecks.js) and the copy is there for walls and sharp edges.
 const mid=[0,1,2].map(a=>points.reduce((t,p)=>t+p[a],0)/points.length),inset=points.map(p=>p.map((v,a)=>v-Math.sign(v-mid[a])*Math.min(.045,Math.abs(v-mid[a])*.3)));
 return {points,faces,wheel,inset};
}
export const wreckShapes=Object.fromEntries(Object.entries(shapes).map(([type,{mass,drag,centre:[x,y,z],lie,size:[w,h,d],parts}])=>{
 const [a,tx,ty]=lie,c=Math.cos(a),s=Math.sin(a),hulls=parts.map(p=>solid(p,lie));
 const across=mass*(h*h+d*d)/12,upright=mass*(w*w+d*d)/12,along=mass*(w*w+h*h)/12,side=Math.abs(s)>.5;
 const radius=Math.max(...hulls.flatMap(u=>u.points.map(p=>Math.hypot(...p))));
 return [type,{mass,drag,radius,hulls,centre:{x:x*c-y*s+tx,y:x*s+y*c+ty,z},
  inertia:{x:side?upright:across,y:side?across:upright,z:along}}];
}));
