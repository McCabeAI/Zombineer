// The test ground, the machine and the four trials. Nothing here knows which
// engine is running or how it is drawn.
const STEP=.25,TILE=64,TILES=4,N=TILE*TILES,HALF=N*STEP/2;   // 64 m square, same grid step as the game's soil
export {STEP,N,HALF};
const clamp=(v,a,b)=>v<a?a:v>b?b:v,smooth=(v,a,b)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v)};
export const PILE={x:-9,z:0,height:2.2,radius:4},DITCH={x:0,z:0,width:5.5,length:8,depth:1.8},PIT={x:12.6,z:-1,width:4.8,length:11,depth:1.8};

function shape(x,z){
 let y=0;
 const r=Math.hypot(x-PILE.x,z-PILE.z);
 if(r<PILE.radius)y+=PILE.height*Math.min(1,(1-r/PILE.radius)*1.25);
 for(const d of [DITCH,PIT]){
  const [w,l]=d===DITCH?[d.length,d.width]:[d.width,d.length];
  const inside=Math.min(w/2-Math.abs(x-d.x),l/2-Math.abs(z-d.z));
  if(inside>0)y-=d.depth*Math.min(1,inside/.3);
 }
 return y;
}

export function createWorld(engine){
 const heights=new Float32Array((N+1)**2);
 for(let j=0;j<=N;j++)for(let i=0;i<=N;i++)heights[j*(N+1)+i]=shape(i*STEP-HALF,j*STEP-HALF);
 const height=(x,z)=>{
  const u=clamp((x+HALF)/STEP,0,N-.001),v=clamp((z+HALF)/STEP,0,N-.001),i=u|0,j=v|0,a=u-i,b=v-j,n=j*(N+1)+i;
  return (heights[n]*(1-a)+heights[n+1]*a)*(1-b)+(heights[n+N+1]*(1-a)+heights[n+N+2]*a)*b;
 };
 const physics=engine.create((x,z,out)=>{
  const nx=height(x-.1,z)-height(x+.1,z),nz=height(x,z-.1)-height(x,z+.1),l=Math.hypot(nx,.2,nz);
  out.nx=nx/l;out.ny=.2/l;out.nz=nz/l;
 });
 const tiles=[];
 function build(tx,tz){
  const h=new Float32Array((TILE+1)**2);
  for(let j=0;j<=TILE;j++)for(let i=0;i<=TILE;i++)h[j*(TILE+1)+i]=heights[(tz*TILE+j)*(N+1)+tx*TILE+i];
  const size=TILE*STEP,k=tz*TILES+tx;
  if(tiles[k])physics.removeGround(tiles[k]);
  tiles[k]=physics.ground((tx+.5)*size-HALF,(tz+.5)*size-HALF,size,TILE,h);
 }
 for(let z=0;z<TILES;z++)for(let x=0;x<TILES;x++)build(x,z);
 // Lowers or raises round patches, then rebuilds only the tiles they touch.
 function dig(x,z,radius,depth){
  const lo=v=>clamp(Math.floor((v-radius+HALF)/STEP),0,N),hi=v=>clamp(Math.ceil((v+radius+HALF)/STEP),0,N);
  for(let j=lo(z);j<=hi(z);j++)for(let i=lo(x);i<=hi(x);i++){
   const r=Math.hypot(i*STEP-HALF-x,j*STEP-HALF-z);
   if(r<radius)heights[j*(N+1)+i]=clamp(heights[j*(N+1)+i]-depth*(1-smooth(r,radius*.5,radius)),-3,5);
  }
  const t=v=>clamp(Math.floor(v/TILE),0,TILES-1);
  for(let b=t(lo(z)-1);b<=t(hi(z));b++)for(let a=t(lo(x)-1);a<=t(hi(x));a++)build(a,b);
 }
 const bodies=[];
 function add(kind,options){
  const body=physics.body(options),b={kind,body,options,x:options.at[0],y:options.at[1],z:options.at[2],qx:0,qy:0,qz:0,qw:1};
  bodies.push(b);return b;
 }
 return {physics,heights,height,dig,bodies,add,
  remove(b){physics.remove(b.body);bodies.splice(bodies.indexOf(b),1)},
  read(){for(const b of bodies)physics.read(b.body,b)},
  free(){physics.free()}};
}

// 13.5 tonnes, the same trial weight as the port dozer. Parts are equal in
// volume because Bounce averages part centres without weighing them.
export const DOZER=[
 {half:[.35,.4,1.95],at:[-1.1,.8,0]},{half:[.35,.4,1.95],at:[1.1,.8,0]},
 {half:[.75,.45,.81],at:[0,1.45,.75]},{half:[.75,.6,.607],at:[0,1.65,-.8]},
 {half:[1.75,.6,.26],at:[0,1.4,2.3]}];
export const CAR=[{half:[.9,.6,2.2],at:[0,0,0]}];
const MASS=13500,GRIP=.9,ENGINE=130000,DT=1/60;
// Where each track feels for the ground: straight down along its length, and
// angled at both ends so it can meet a slope or a wall.
const feelers=[];
for(const x of [-1.1,1.1]){
 for(const z of [-1.8,-.9,0,.9,1.8])feelers.push([x,1,z,0,-1,0,1.1]);
 for(const s of [-1,1])feelers.push([x,1,s*1.75,0,-.7071,s*.7071,1.15]);
}

export function createDozer(world,x,z,yaw){
 const body=world.add('dozer',{parts:DOZER,at:[x,world.height(x,z)+.05,z],yaw,mass:MASS,friction:.35,machine:true});
 const p=world.physics,hit={},m={},o={};
 const k=MASS*9.81/10/.1,c=2*Math.sqrt(k*MASS/10)*.8;
 const dozer={body,left:0,right:0,grounded:0,up:1,drive(){
  p.read(body.body,o);p.motion(body.body,m);
  const {qx,qy,qz,qw}=o;
  const turn=(a,b,d)=>{
   const tx=2*(qy*d-qz*b),ty=2*(qz*a-qx*d),tz=2*(qx*b-qy*a);
   return [a+qw*tx+qy*tz-qz*ty,b+qw*ty+qz*tx-qx*tz,d+qw*tz+qx*ty-qy*tx];
  };
  const f=turn(0,0,1);
  dozer.up=1-2*(qx*qx+qz*qz);dozer.grounded=0;
  const jobs=[];
  for(const s of feelers){
   const a=turn(s[0],s[1],s[2]),d=turn(s[3],s[4],s[5]),ox=o.x+a[0],oy=o.y+a[1],oz=o.z+a[2];
   if(!p.cast(ox,oy,oz,d[0],d[1],d[2],s[6],hit))continue;
   let {nx,ny,nz}=hit;
   if(nx*d[0]+ny*d[1]+nz*d[2]>0){nx=-nx;ny=-ny;nz=-nz}
   const px=ox+d[0]*hit.t,py=oy+d[1]*hit.t,pz=oz+d[2]*hit.t;
   const rx=px-m.cx,ry=py-m.cy,rz=pz-m.cz;
   const vx=m.vx+m.wy*rz-m.wz*ry,vy=m.vy+m.wz*rx-m.wx*rz,vz=m.vz+m.wx*ry-m.wy*rx;
   const vn=vx*nx+vy*ny+vz*nz,facing=-(nx*d[0]+ny*d[1]+nz*d[2]);
   const force=clamp((k*(s[6]-hit.t)-c*vn)*facing,0,MASS*9.81);
   if(!force)continue;
   dozer.grounded++;
   let fx=f[0],fy=f[1],fz=f[2];const fn=fx*nx+fy*ny+fz*nz;
   fx-=fn*nx;fy-=fn*ny;fz-=fn*nz;
   const fl=Math.hypot(fx,fy,fz);if(fl<.1)continue;
   fx/=fl;fy/=fl;fz/=fl;
   const sx=ny*fz-nz*fy,sy=nz*fx-nx*fz,sz=nx*fy-ny*fx;
   const want=s[0]>0?dozer.right:dozer.left,share=MASS/feelers.length/DT*.5;
   let along=clamp((want-(vx*fx+vy*fy+vz*fz))*share,-ENGINE/7,ENGINE/7),across=-(vx*sx+vy*sy+vz*sz)*share;
   const total=Math.hypot(along,across),limit=GRIP*force;
   if(total>limit){along*=limit/total;across*=limit/total}
   jobs.push([(nx*force+fx*along+sx*across)*DT,(ny*force+fy*along+sy*across)*DT,(nz*force+fz*along+sz*across)*DT,px,py,pz,hit.body]);
  }
  for(const [a,b,d,px,py,pz,other] of jobs){
   p.push(body.body,a,b,d,px,py,pz);
   if(other)p.push(other,-a,-b,-d,px,py,pz);
  }
 }};
 return dozer;
}

const SPEED=2.2;   // about 5 mph
// Four machines and a stack at once: climb a pile, drop in a ditch, tip over an edge, settle.
export function createTrials(world){
 const north=Math.PI;   // heading -z, away from the viewer
 const climb=createDozer(world,PILE.x,9,north),ditch=createDozer(world,DITCH.x,9,north),tip=createDozer(world,PIT.x-PIT.width/2-.25,9,north);
 const stack=[];
 for(let n=0;n<5;n++)stack.push(world.add('car',{parts:CAR,at:[0,.65+n*1.3,-13],yaw:n%2?Math.PI/2:0,mass:1550,friction:.5}));
 const dozers=[climb,ditch,tip];
 let t=0,peak=0,low=9,tilt=1,settled=null;
 return {dozers,stack,get time(){return t},
  step(){
   t+=DT;
   for(const d of dozers){d.left=d.right=t<1?0:SPEED;d.drive()}
   if(climb.body.z<-10)climb.left=climb.right=0;
   world.physics.step();world.read();
   if(t>1){peak=Math.max(peak,climb.body.y);tilt=Math.min(tilt,tip.up)}
   if(t>3&&!settled)settled=stack.map(s=>({x:s.x,y:s.y,z:s.z}));
   low=Math.min(low,...world.bodies.map(b=>b.y-world.height(b.x,b.z)));
  },
  result(){
   const d=ditch.body,drift=settled?Math.max(...stack.map((s,i)=>Math.hypot(s.x-settled[i].x,s.y-settled[i].y,s.z-settled[i].z))):9;
   return {climbed:peak>1.5&&climb.body.z<-4,peak:+peak.toFixed(2),
    stuck:Math.abs(d.z-DITCH.z)<DITCH.width/2+.6&&d.y<-.4,ditchY:+d.y.toFixed(2),ditchZ:+d.z.toFixed(2),
    tipped:tilt<.5,tilt:Math.round(Math.acos(clamp(tilt,-1,1))*180/Math.PI),
    stacked:drift<.15&&stack[4].y>4.5,drift:+drift.toFixed(3),top:+stack[4].y.toFixed(2),
    onTop:low>-1.2,lowest:+low.toFixed(2)};
  }};
}
