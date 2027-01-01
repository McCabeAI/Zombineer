import {aged,openDoor,breach} from './decay.js';
// A general store with a corrugated roof, shuttered display and raised lettering.
const teal='#34757b',mint='#60a298',deep='#21494d',plank='#b27c4a',end='#684537',iron='#394047',cream='#fce4b3',gold='#faba35',brick='#b74732'
const sides=[-1,1], half=Math.PI/2
const lettering=[
 [[0,3,5,1.25],[-1.88,1.5,1.24,3],[0,0,5,1.25],[1.88,-1.5,1.24,3],[0,-3,5,1.25]],
 [[0,3,5,1.25],[0,-.49,1.32,6.18]],
 [[0,3,4,1.25],[0,-3,4,1.25],[-1.88,0,1.24,5.99],[1.88,0,1.24,5.99]],
 [[-1.88,0,1.24,7.22],[0,3,4.05,1.25],[0,0,4.1,1.25],[1.875,1.5,1.25,2.97],[.93,-1.66,1.36,3.83,.573]],
 [[-1.88,0,1.24,7.22],[.46,3,4,1.25],[.29,0,3.58,1.25],[.46,-3,4,1.25]]
]
function sign(k,l){
 for(const x of [-2.46,2.46])k.box(x,4.373,.78,.28,1.678,.284,end)
 k.group(0,5.339,1.231,-.493,0,0,()=>{
  k.box(0,0,0,7.487,2.377,.362,deep,l?0:.17)
  k.box(0,0,.156,7.244,2.173,.228,gold,l?0:.103)
  if(!l){
    k.box(0,0,.21,6.934,1.946,.156,'#ffcf57',.076)
    for(const x of sides)for(const y of sides)k.cyl(x*3.404,y*.897,.316,.076,.067,iron,6,half)
  }
  lettering.forEach((glyph,i)=>{
   for(const [x,y,w,h,a=0] of glyph){
    k.box((i-2)*1.282+x*.207,y*.211,.334,w*.209,h*.212,.128,'#352f2d',0,0,0,a)
   }
  })
 })
}
export function market(k,lod=0,variant=0){
 const stage=variant>>3;
 k=aged(k,stage);
 const l=lod, wall=variant%2?'#c7976e':'#dfbc86'
 const box=(...args)=>k.box(...args)
 box(0,1.782,-1.018,8.23,3.56,5.414,wall,l?0:.093)
 box(0,.271,-1.018,8.348,.531,5.55,deep)
 box(0,.181,2.641,8.729,.354,2.136,end,l?0:.068)
 box(0,.375,2.641,8.759,.138,2.155,plank)
 if(!l){
  for(let i=-7;i<=7;i++)box(i*.565,.446,2.676,.021,.015,2.01,end)
  for(const x of sides)for(const z of [-3.56,1.52])box(4.033*x,1.867,z,.335,3.32,.358,end)
 }
 const peak=4.516
 for(const s of sides){
   box(0,3.993,-1.039+s*1.424,8.786,.247,3.093,teal,l?0:.081,s*.327)
   box(0,3.482,-1.039+s*2.86,8.879,.255,.184,deep)
   if(l<2)for(let j=-4;j<=4;j++){
     box(j*1.059,4.119,-1.039+s*1.424,.082,.071,3.069,j%2?mint:deep,0,s*.327)
   }
   const x=4.103*s
   const a=[x,3.478,-3.74],b=[x,3.478,1.65],c=[x,peak,-1.039]
   k.tri(a,s<0?b:c,s<0?c:b,wall)
   if(l<2){
     for(const z of [-2.34,-.03]){
       box(s*4.125,1.962,z,.119,1.28,1.38,end)
       box(s*4.18,1.954,z,.091,1.021,1.165,'#3b5362')
       box(s*4.24,1.956,z,.065,.082,1.231,cream)
       box(s*4.24,1.944,z,.065,1.174,.066,cream)
     }
   }
 }
 box(0,peak,-1.039,8.922,.237,.317,mint,l?0:.108)
 // Taller door at right, shadowed shop window to the left.
 box(-1.176,1.846,1.752,4.935,2.184,.234,deep)
 box(-1.173,1.842,1.879,4.64,1.899,.088,'#213744')
 box(2.463,1.714,1.742,1.877,2.592,.216,end)
 if(stage)openDoor(k,lod,2.451,1.678,1.91,1.498,2.41,teal,-1);
 else {
 box(2.451,1.647,1.887,1.498,2.436,.12,teal)
 box(2.455,2.024,1.959,1.121,1.162,.059,'#172e36')
 }
 if(stage===2)breach(k,lod,-2.723,1.91,1.997,1.43,1.62);
 for(let i=-1;i<=1;i++){
   const x=-1.172+i*1.549
   box(x,1.886,1.925,1.347,1.641,.038,i===0?'#324d59':'#558087')
   if(l<2){
     box(x,2.353,1.952,1.347,.554,.049,i?'#91b2ae':'#57787f')
     box(x,2.033,1.976,1.396,.077,.071,cream)
   }
 }
 box(-1.17,.885,1.86,5.123,.163,.453,cream)
 box(-1.721,1.705,2.053,3.922,.287,.131,plank,0,0,0,.358)
 box(-1.531,1.574,2.19,3.673,.293,.104,'#d59959',0,0,0,-.24)
 if(l<2){
   if(!stage)box(2.462,2.094,2.036,1.442,.211,.073,plank,0,0,0,-.18)
   if(!stage)k.cyl(2.904,1.313,2.037,.101,.163,gold,8,half)
   for(const s of sides){
     box(-1.17+s*.775,1.835,1.97,.098,1.944,.076,cream)
     box(2.46+s*.839,1.736,1.91,.143,2.558,.17,cream)
     if(!l)for(const [cx,cy,cz,a] of [[-1.721,1.705,2.121,.358],[-1.531,1.574,2.248,-.24]]){
       k.cyl(cx+s*1.55,cy+s*1.55*Math.tan(a),cz,.048,.043,iron,6,half)
     }
   }
 }
 // Deep striped awning over the timber loading porch.
 for(const s of sides){
   box(s*4.028,1.735,3.479,.267,2.792,.271,end)
   box(s*4.028,.733,3.479,.321,.504,.324,iron)
   if(l<2){
     k.beam([s*4.03,2.15,3.49],[s*3.27,2.97,3.49],.192,.188,plank)
     box(s*4.028,2.702,3.479,.345,.143,.332,gold)
   }
 }
 box(0,3.025,3.44,8.78,.234,.252,end)
 for(let i=-6;i<=6;i++){
   if(stage===2&&(i===-3||i===4))continue;
   const x=i*.68,c=i%2===0?brick:cream
   box(x,3.321,2.669,.686,.139,2.151,c,0,.227)
   box(x,2.984,3.696,.682,.243,.144,c)
   if(!l)k.cyl(x,2.89,3.695,.334,.147,c,10,half)
 }
 if(l<2){
   if(!stage)for(const [x,y,z,r] of [[-3.05,.883,2.99,.074],[-1.98,.839,2.788,-.17],[-2.93,1.705,3,-.191]]){
     k.group(x,y,z,0,r,0,()=>{
       box(0,0,0,.906,.863,.821,plank,l?0:.044)
       for(const s of sides)box(0,s*.357,.424,.918,.122,.088,end)
       k.beam([-.39,-.295,.455],[.39,.301,.455],.117,.074,cream)
     })
   }
   box(2.484,.135,3.738,2.169,.264,.481,stone,l?0:.045)
 }
 if(stage===2)breach(k,lod,1.46,4.152,-2.477,2.925,2.17,-half-.327,true);
 sign(k,l)
}
const stone='#978467'
