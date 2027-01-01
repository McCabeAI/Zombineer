import {rng,TAU} from "./valley.js";

export function sheet(w,h) {
 const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
// Tileable brushwork for the canvas path. Generate once, including the overlap
// at the edges, then sample in world space so that no stroke follows the camera.
export function swatch(base,light,dark,meadow){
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
