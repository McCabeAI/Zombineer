// Two kinds of stand-in crowd.
// bodyCrowd: every walker is a full body in the physics engine.
// lightCrowd: walkers push each other apart with a simple grid and follow the ground. No engine.
import {HALF} from './world.js';
const R=.28,GAP=.56;
function random(seed){return()=>{seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// Spots on a staggered grid, nearest the machine first, so a crowd starts shoulder to shoulder but not overlapping.
function spots(goal){
 const list=[],D=.72;
 for(let j=0,z=1.5-HALF;z<HALF-1.5;z+=D*.87,j++)for(let x=1.5-HALF+(j%2)*D/2;x<HALF-1.5;x+=D){
  const d=Math.hypot(x-goal.x,z-goal.z);if(d>4.5)list.push([x,z,d]);
 }
 return list.sort((a,b)=>a[2]-b[2]);
}

export function bodyCrowd(world,goal){
 const rnd=random(7),list=[],free=spots(goal);
 return {list,get count(){return list.length},
  resize(n){
   while(list.length>n)world.remove(list.pop());
   while(list.length<n){
    const [x,z]=free[list.length],b=world.add('walker',{capsule:{radius:R,height:1.2},at:[x,world.height(x,z)+R+.62,z],mass:80,friction:.3,upright:true});
    b.pace=.7+rnd()*.9;b.phase=rnd()*6.28;b.yaw=0;list.push(b);
   }
  },
  step(goal){
   for(const b of list){
    const dx=goal.x-b.x,dz=goal.z-b.z,l=Math.hypot(dx,dz)||1;
    b.yaw=Math.atan2(dx,dz);
    world.physics.walk(b.body,dx/l*b.pace,dz/l*b.pace);
   }
  }};
}

export function lightCrowd(world,goal){
 const free=spots(goal),rnd=random(7),CELL=.6,W=Math.ceil(2*HALF/CELL),max=6000;
 const x=new Float32Array(max),y=new Float32Array(max),z=new Float32Array(max),yaw=new Float32Array(max),pace=new Float32Array(max),phase=new Float32Array(max);
 const head=new Int32Array(W*W),next=new Int32Array(max);
 let count=0;
 const cell=v=>Math.max(0,Math.min(W-1,(v+HALF)/CELL|0));
 return {x,y,z,yaw,phase,pace,get count(){return count},
  resize(n){
   for(;count<n;count++){[x[count],z[count]]=free[count];y[count]=world.height(x[count],z[count]);pace[count]=.7+rnd()*.9;phase[count]=rnd()*6.28}
   count=n;
  },
  step(goal,dt=1/60){
   head.fill(-1);
   for(let i=0;i<count;i++){const c=cell(z[i])*W+cell(x[i]);next[i]=head[c];head[c]=i}
   const s=Math.sin(goal.yaw),c=Math.cos(goal.yaw);
   for(let i=0;i<count;i++){
    const dx=goal.x-x[i],dz=goal.z-z[i],l=Math.hypot(dx,dz)||1;
    let mx=dx/l*pace[i]*dt,mz=dz/l*pace[i]*dt;
    const cx=cell(x[i]),cz=cell(z[i]);
    for(let b=Math.max(0,cz-1);b<=Math.min(W-1,cz+1);b++)for(let a=Math.max(0,cx-1);a<=Math.min(W-1,cx+1);a++)
     for(let j=head[b*W+a];j>=0;j=next[j])if(j!==i){
      const ex=x[i]-x[j],ez=z[i]-z[j],d2=ex*ex+ez*ez;
      if(d2<GAP*GAP&&d2>1e-8){const d=Math.sqrt(d2),push=(GAP-d)/d*.35;mx+=ex*push;mz+=ez*push}
     }
    // Keep clear of the machine's footprint.
    const u=-dx*c+dz*s,v=-dx*s-dz*c,pu=2-Math.abs(u),pv=3-Math.abs(v);
    if(pu>0&&pv>0){if(pu<pv){const q=Math.sign(u)*pu*.5;mx+=q*c;mz-=q*s}else{const q=Math.sign(v)*pv*.5;mx+=q*s;mz+=q*c}}
    const m=Math.hypot(mx,mz),f=m>.2?.2/m:1;
    x[i]=Math.max(1-HALF,Math.min(HALF-1,x[i]+mx*f));z[i]=Math.max(1-HALF,Math.min(HALF-1,z[i]+mz*f));
    y[i]=world.height(x[i],z[i]);yaw[i]=Math.atan2(dx,dz);
   }
  }};
}
