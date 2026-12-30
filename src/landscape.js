import {tradeTracks,rng,river,width,roads,TAU} from './valley.js';

export function sheet(w,h) {
 const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
// Tileable brushwork for the canvas path. Generate once, including the overlap
// at the edges, then sample in world space so that no stroke follows the camera.
function swatch(base,light,dark,meadow){
 const random=rng(435);
 const g=sheet(512,512).getContext('2d',{willReadFrequently:true});
 g.fillStyle=base;g.fillRect(0,0,512,512);
 for(const [count,size,opacity] of [[190,65,.074],[1600,15,.051],[48000,2.8,.102]]){
  for(let i=0;i<count;i++){
   let x=random()*512,z=random()*512,r=size*(.26+random());
   g.globalAlpha=opacity*(.32+random());g.fillStyle=random()<.5?light:dark;
   for(let a=x+r>512?-512:0;a<=(x<r?512:0);a+=512)
   for(let b=z+r>512?-512:0;b<=(z<r?512:0);b+=512){
    g.beginPath();g.ellipse(x+a,z+b,r,.68*r,0,0,TAU);g.fill();
   }
  }
 }
 if(meadow)for(let i=0;i<2000;i++){
  let x=random()*512,y=random()*512;
  g.globalAlpha=.15;g.strokeStyle=random()<.4?dark:light;g.lineWidth=1.5;
  g.beginPath();g.moveTo(x,y);g.lineTo(x-2,y-3);g.moveTo(x,y);g.lineTo(x+2,y-5);g.stroke();
 }
 return g.canvas;
}
export function groundPainter(g){
 const turf=g.createPattern(swatch('#96b549','#e0dc71','#426829',true),'repeat');
 const dirt=g.createPattern(swatch('#dbab6c','#ffe1a8','#90603b',false),'repeat');
 const water=g.createPattern(swatch('#35a9b6','#81f5e6','#116296',false),'repeat');
 for(const p of [turf,dirt,water])p.setTransform(new DOMMatrix().scale(.032));
 const path=new Path2D();
 const seed=rng(234);
 for(const [x,z,X,Z,r] of roads){
   const turn=Math.atan2(Z-z,X-x),n=Math.ceil(Math.hypot(X-x,Z-z)/.26);
   for(const side of [1,-1])for(let i=0;i<=n;i++){
     let t=side===1?i/n:1-i/n,w=r*side*(.96+.14*seed());
     let a=x+(X-x)*t-Math.sin(turn)*w,b=z+(Z-z)*t+Math.cos(turn)*w;
     if(i===0&&side===1)path.moveTo(a,b);else path.lineTo(a,b);
   }
   path.closePath();path.moveTo(x+r,z);path.arc(x,z,r,0,-TAU,true);
   path.moveTo(X+r,Z);path.arc(X,Z,r,0,-TAU,true);
 }
 function shore(sign,from,to,offset=0){
   const a=from*5,b=to*5;
   for(let i=a;i!==b;i+=sign){
    const z=i/5,x=river(z)+sign*(width(z)+offset+.1*Math.sin(z*3)+.081*Math.sin(z*23.5));
    g.lineTo(x,z);
   }
 }
 const sheen=rng(844),runs=Array.from({length:650},()=>[sheen()*64,sheen()*1.9-.95,sheen()*5]);
 return function land(cam,x0,x1,z0,z1,t){
   g.fillStyle=turf;g.fillRect(x0-1,z0-1,x1-x0+2,z1-z0+2);
   g.fillStyle=dirt;g.lineJoin='round';g.lineWidth=.18;g.strokeStyle='#86602849';g.stroke(path);g.fill(path);
   tradeTracks(g,'#784b27');
   if(x0>11||x1< -37)return;
   let from=Math.floor(z0)-3,to=Math.ceil(z1)+3;
   g.beginPath();shore(1,from,to);shore(-1,to,from);g.closePath();
   g.lineWidth=.57;g.strokeStyle='#52652d55';g.stroke();
   g.lineWidth=.34;g.strokeStyle='#ae834e';g.stroke();
   g.fillStyle=water;g.fill();g.save();g.clip();
   g.lineWidth=.9;g.strokeStyle='#8edec28f';g.stroke();g.lineWidth=.18;g.strokeStyle='#c4fcdaae';g.stroke();
   if(cam.zoom>5)for(let i=Math.floor(from/64);i<=Math.floor(to/64);i++)for(const [start,s,n] of runs){
     const z=i*64+(start+t*1.2)%64;
     if(z<from||z>to)continue;
     const x=river(z)+width(z)*s, a=Math.sin(n*7+2*t);
     g.globalAlpha=.2+.19*a;g.lineWidth=.043+.03*n*.2;g.strokeStyle=n>1?'#ddffff':'#194e7c';
     g.beginPath();g.moveTo(x,z);g.quadraticCurveTo(x+.16,z+.08,x+.3+n*.09,z-.01);g.stroke();
   }
   g.restore();
 };
}
