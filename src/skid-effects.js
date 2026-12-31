import {rng,TAU} from './valley.js';

// Short world-space trails survive camera motion. A separate random sequence
// keeps tyre smoke and landing debris independent of the driver's luck.
export function skidEffects(){
 let time,rand,trail,last,car;
 function reset(){
  time=0;rand=rng(4181);trail=[];last=car=null;
 }
 reset();
 function step(p,dt){
  time+=dt;
  const active=trail.length;
  while(trail.length&&time-trail[0].t>2.6)trail.shift();
  if(p)car=p;
  if(p?.impact>0){
   for(let i=0;i<16*p.impact;i++){
    const a=i*2.4+rand(),v=(4+rand()*8)*p.impact;
    trail.push({t:time,x:p.x,z:p.z,vx:v*Math.cos(a),vz:v*Math.sin(a),
     up:1.6+rand()*3,spark:i%3&&!p.offroad,dust:i%3===0&&p.offroad});
   }
  }
  const slip=Math.abs(p?.skid||0);
  if(slip<.04||p.airborne)last=null;
  else if(!last||time-last.t>=.028){
   const {x,z,yaw,offroad}=p,c=Math.cos(yaw),s=Math.sin(yaw);
   const wheels=[-.83,.83].map(d=>({x:x-1.28*s+d*c,z:z-1.28*c-d*s}));
   if(last&&Math.hypot(x-last.x,z-last.z)<5){
    trail.push({t:time,wheels,from:last.wheels,slip,offroad,
     puff:wheels[+(rand()<.5)],drift:rand()*1.6-.8});
   }
   last={x,z,wheels,t:time};
  }
  if(trail.length>180)trail.splice(0,trail.length-180);
  return !!(active||trail.length);
 }
 function draw(g,project,s){
  if(!trail.length)return;
  g.save();
  // The overlay sits above the 3D car. Keep the cabin clear in a spin.
  const [x,y]=project(car,(car.lift||0)+.76);
  g.beginPath();g.rect(0,0,g.canvas.width,g.canvas.height);g.moveTo(x+1.32*s,y);
  g.ellipse(x,y,1.32*s,1.08*s,0,0,TAU);g.clip('evenodd');
  function stroke(a,b,w,color){
   g.lineWidth=Math.max(1,s*w);g.strokeStyle=color;
   g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke();
  }
  for(const p of trail){
   const t=time-p.t;
   if(p.wheels){
    g.globalAlpha=(.35+.46*p.slip)*Math.min(1,2.6-t);
    for(let i=0;i<2;i++)
     stroke(project(p.from[i]),project(p.wheels[i]),.21,p.offroad?'#634224':'#211f23');
    if(t>.85)continue;
    const [a,b]=project({x:p.puff.x+p.drift*t,z:p.puff.z},.15+t);
    const r=s*(.23+t)*(.65+.6*p.slip);
    g.globalAlpha=(.08+.33*p.slip)*(1-t/.85);
    g.fillStyle=p.offroad?'#e8bb78':'#f8f7ed';
    g.beginPath();g.arc(a,b,r,0,TAU);g.fill();
   }else{
    // A short, gravity-bound arc. Hot sparks streak along their velocity.
    if(t>p.up/4.9)continue;
    const at=u=>project({x:p.x+p.vx*u,z:p.z+p.vz*u},u*(p.up-4.9*u));
    g.globalAlpha=1-4.9*t/p.up;
    if(p.dust){
     g.globalAlpha*=.65;g.fillStyle='#efc789';
     g.beginPath();g.arc(...at(t),s*(.3+t*2),0,TAU);g.fill();
     continue;
    }
    stroke(at(t),at(Math.max(0,t-(p.spark?.065:.023))),p.spark?.13:.22,
     p.spark?t<.25?'#fff6b0':'#ff9239':'#493226');
   }
  }
  g.restore();
 }
 return {reset,step,draw};
}
