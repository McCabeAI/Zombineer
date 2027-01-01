import {openDoor} from './decay.js';

const sides=[-1,1], wood='#995533', oak='#c3824b', pine='#397566', trim='#ffd591',
      dark='#57362a', seam='#76a18a', iron='#424349', stone='#968875', brass='#dfa551';

// A hand-painted sign tipped out under the truss. Flat strokes stay legible
// in the sprite atlas without a second material or a font dependency.
function sign(k,lod){
 k.group(0,4.79,4.99,-.44,0,0,()=>{
   k.box(0,0,0,5.45,1.42,.24,trim,lod?0:.11);
   k.box(0,0,.11,5.26,1.24,.17,'#963e29',lod?0:.08);
   if(lod===2)return;
   ['abf','abcdef','ab','abdefgh','abdfi'].forEach((letters,i)=>{
     const x=(i-2)*.89;
     const point=(dx,dy)=>[x+dx,dy,.2];
     const ivory='#fff4c7';
     function paint(letter,left,bottom,w,h){
       if(!letters.includes(letter))return;
       const right=left+w,top=bottom+h;
       k.quad(point(left,bottom),point(right,bottom),point(right,top),point(left,top),ivory);
     }
     paint('a',-.34,0,.16,.43);
     paint('b',-.34,-.43,.16,.43);
     paint('c',.18,0,.16,.43);
     paint('d',-.18,.27,.52,.16);
     paint('e',.18,-.43,.16,.43);
     paint('f',-.18,-.43,.52,.16);
     paint('g',0,-.08,.18,.16);
     paint('g',.18,0,.16,.08);
     paint('h',.18,.19,.16,.09);
     paint('i',-.18,-.08,.43,.16);
     if(i===2){
       for(const s of sides){
         const strip=(a,b,c,d)=>s>0?k.quad(a,b,c,d,ivory):k.quad(d,c,b,a,ivory);
         strip(point(-.18,s*.27),point(.1,s*.27),point(.16,s*.43),point(-.18,s*.43));
         strip(point(.18,s*.19),point(.34,s*.25),point(.16,s*.43),point(.1,s*.27));
       }
       k.quad(point(.18,-.19),point(.34,-.25),point(.34,.25),point(.18,.19),ivory);
     }
   });
   for(const s of sides)k.cyl(s*2.42,0,.2,.096,.1,brass,6,Math.PI/2);
 });
}

function chimney(k,lod){
 k.group(-6.17,0,-1.45,0,0,0,()=>{
   k.box(0,5,0,1.7,10,1.6,stone);
   k.box(0,9.87,0,2.04,.34,1.95,'#c3b099',lod?0:.08);
   k.box(0,10.23,0,1.41,.44,1.36,dark);
   k.box(0,10.61,0,1.83,.34,1.72,stone,lod?0:.09);
   k.box(0,10.79,0,1.26,.04,1.18,'#2c2929');
   if(lod)return;
   for(let i=0;i<5;i++){
     const c=['#75685f','#c0aa95','#ab9786'][i%3];
     k.box(i%2?.34:-.36,8+i*.38,.8,.93,.32,.09,c);
     for(const s of sides)k.box(s*.85,8+i*.38,i%2?-.23:.32,.06,.32,.91,c);
   }
 });
}

export function lodge(k,lod,v=0){
 const near=lod===0;
 // Stone sill, cedar walls and a recessed porch on either side of the entry.
 k.box(0,.3,-.35,15.55,.6,10.6,stone);
 k.box(0,2.84,-1.55,15.1,4.5,8.3,wood);
 k.box(0,2.85,3,6.35,4.5,1.66,oak);
 k.box(0,.68,3.83,15.84,.24,2.45,oak,near?.06:0);
 for(let i=0;i<4;i++)k.box(0,.1*(4-i),5.13+i*.36,4.6,.2*(4-i),.38,i%2?stone:'#b4a28b');

 for(const s of sides){
   k.tri([7.54*s,5,-1.5+4.14*s],[7.54*s,5,-1.5-4.14*s],[7.54*s,8.85,-1.5],wood);
   // Long roof and cross gable. Deep edging, standing seams and a few
   // oxidised panels break up the two big roof planes at game scale.
   k.group(0,6.91,-1.5+2.34*s,Math.atan2(3.95,4.68)*s,0,0,()=>{
     k.box(0,0,0,16.8,.36,6.21,pine,near?.14:0);
     k.box(0,-.15,3.06*s,16.99,.41,.29,dark);
     k.box(0,.08,3.05*s,17.06,.15,.28,trim);
     for(const side of sides)k.box(side*8.29,0,0,.29,.44,6.3,oak);
     if(lod===2)return;
     for(let i=-6;i<=6;i++)k.box(i*1.26,.2,0,.085,.09,6.04,seam);
     for(const [x,z,w] of [[5.67,1.91,1.32],[-4.41,-.92,2.15],[-6.93,2.44,.65]])
       k.box(x,.18,z,1.16,.033,w,'#537e69');
     // Buckled patch and streaks below a failed joint.
     if(s===1)k.box(-4.41,.24,1.65,1.09,.11,1.17,'#917361',0,-.075,.07);
     if(near&&s===1){
       for(const dx of [-.36,.36])k.cyl(-4.41+dx,.34,1.95,.071,.12,iron,6);
       for(const [x,z,w] of [[5.19,1.75,.17],[5.4,1.36,.09],[6.1,2.39,.23],[-4.02,2.43,.3]])
         k.box(x,.201,z,w,.03,.73,'#99684d');
     }
   });
   k.group(1.91*s,7.05,1.71,0,0,-Math.atan2(4.3,3.82)*s,()=>{
     k.box(0,0,0,5.83,.42,6.64,pine,near?.14:0);
     k.box(s*2.8,-.15,0,.27,.44,6.66,oak);
     k.box(0,0,3.27,5.98,.52,.34,oak);
     k.box(0,.23,3.4,6.04,.13,.21,trim);
     if(lod!==2)for(let i=-2;i<=2;i++)k.box(0,.23,i*1.18,5.78,.1,.09,seam);
   });
   // Covered gallery.
   k.box(s*5.55,4.56,3.68,5.17,.26,3.01,pine,0,.45);
   k.box(s*5.55,3.82,5.01,5.21,.33,.29,oak);
   k.box(s*5.55,3.99,5.01,5.26,.12,.31,trim);
   for(const x of [2.99,7.34]){
     const height=x<4?4.42:3.07;
     k.box(s*x,.8+height/2,4.55,.44,height,.45,wood);
     k.box(s*x,1,4.55,.73,1.27,.73,stone);
     if(lod===2)continue;
     k.box(s*x,1.58,4.55,.74,.17,.74,'#c4b29b');
     k.box(s*x,1.77,4.55,.53,.22,.53,iron);
     k.beam([s*x,2.64,4.55],[s*(x<4?x+1:x-1),3.73,4.55],.23,.25,oak);
     if(near)k.cyl(s*x,1.78,4.84,.084,.09,brass,6,Math.PI/2);
   }
   k.box(s*5.18,1.74,4.58,4.33,.17,.22,oak);
   if(lod!==2)for(let j=0;j<6;j++){
     if(s<0&&j===2)continue;
     k.box(s*(3.54+j*.65),1.21,4.58,.12,.93,.12,dark,0,0,0,s<0&&j===1?.32:0);
   }
   openDoor(k,lod,s*.63,2.13,3.84,1.26,2.66,'#883a26',-s,1.36);
   k.box(s*1.36,2.28,3.89,.19,3.04,.25,dark);
   if(lod===2)continue;
   function windowBay(x,y,z){
     k.box(x,y,z,2.38,2.07,.16,trim);
     k.box(x,y,z+.09,2.1,1.83,.09,'#344246');
     k.box(x,y,z+.15,.12,1.85,.09,oak);
     if(near)k.box(x,y+.36,z+.16,2.11,.09,.09,oak);
   }
   windowBay(s*5.22,2.39,2.6);
   k.group(s*3.7,0,-5.7,0,Math.PI,0,()=>{
     for(const x of [-1.72,1.72])windowBay(x,2.47,0);
     k.box(3.63,2.85,0,.29,4.55,.29,dark);
     if(near)for(let i=1;i<9;i++)k.box(0,.83+i*.45,0,7.5,.055,.09,dark);
   });
   k.group(s*7.55,0,-1.5,0,s*Math.PI/2,0,()=>{
     for(const x of [-1.83,1.83])windowBay(x,2.25,0);
     k.box(0,4.65,0,8.53,.29,.34,dark);
     k.box(1.91,2.04,.26,2.83,.34,.12,wood,0,0,0,.31);
     k.box(1.78,2.63,.35,2.78,.27,.12,oak,0,0,0,-.11);
   });
   for(const x of [1.77,2.46])k.box(s*x,2.51,3.88,.5,2.1,.12,'#333f3f');
   if(s===1)k.box(2.1,2.22,4,1.46,.24,.13,wood,0,0,0,-.29);
   if(near){
     for(let j=0;j<5;j++)k.box(s*(3.61+j*.98),4.69,3.68,.08,.12,2.9,seam,0,.45);
     for(let i=1;i<9;i++)k.box(s*7.55,.83+i*.45,-1.52,.09,.055,8.21,dark);
   }
 }
 k.box(0,8.95,-1.5,17.09,.33,.49,oak,near?.15:0);
 k.box(0,9.19,1.74,.53,.4,6.74,oak,near?.16:0);
 k.box(0,3.64,3.91,5.92,.29,.35,dark);
 k.box(0,4.91,4.55,6.85,.72,.52,wood);
 k.tri([-3.47,5,4.56],[3.47,5,4.56],[0,9.01,4.56],dark);
 k.box(0,6.86,4.63,.28,3.71,.28,oak);
 for(const s of sides){
   k.beam([0,5.13,4.65],[s*1.93,6.77,4.65],.24,.21,oak);
   if(lod!==2)for(let i=1;i<=3;i++)
     k.cyl(s*i*.99,9.21-i*1.12,5.26,.12,.11,iron,6,Math.PI/2);
 }
 sign(k,lod);
 chimney(k,lod);
}
