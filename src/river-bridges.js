// Road bridges over the river where no place of its own carries the road.
// Deck heights are metres over the footing of the bridge, which is the same
// over all the water under it. Local +X runs along the road.
import {channel,bank} from './region.js';

// How far the deck runs onto each bank, and its top there and over the water.
const APRON=5,END=.17,OVER=.07;
const road=(z,width)=>({x:channel(z),z,yaw:0,width,length:2*(bank(z)+APRON)});
// The trade route crosses the lower river on the way to the coast.
export const riverBridges=[road(8210,8)];
export const riverBridgeItems=riverBridges.map(({x,z,yaw},i)=>
 ({site:'river-'+i,unlisted:true,type:'riverBridge',x,z,yaw,variant:i,scale:1,cull:60}));
export function deckHeight({length},u){
 const t=Math.max(0,(Math.abs(u)-length/2+APRON)/APRON);
 return OVER+(END-OVER)*t;
}

function riverBridge(k,l,v){
 const b=riverBridges[v],{length,width}=b,half=length/2,water=half-APRON,side=width/2;
 const dark='#2b4955',cream='#f6e2a6',orange='#cd6639',timber='#8a6443',pale='#d2bea0',asphalt='#797e76';
 const ends=[-half,-water,water,half],top=u=>deckHeight(b,u);
 for(let i=1;i<4;i++){
  const a=ends[i-1],c=ends[i];
  const run=(z,y,h,d,color)=>k.beam([a,top(a)+y,z],[c,top(c)+y,z],d,h,color);
  k.beam([a,top(a)-.11,0],[c,top(c)-.11,0],.22,width,'#5a6366');
  k.box((a+c)/2,(top(a)+top(c))/2-.003,0,c-a,.02,width-1.1,asphalt,0,0,0,Math.atan2(top(c)-top(a),c-a));
  for(const s of [-1,1]){
   // Timber curbs, a steel girder beneath, and a rail above.
   run(s*(side-.28),.1,.24,.5,pale);
   run(s*(side-.35),-.33,.3,.34,dark);
   run(s*(side-.14),1.02,.14,.16,orange);
   if(l<2)run(s*(side-.14),.6,.08,.1,dark);
  }
 }
 // Dashes as on the road either side.
 if(l<2)for(let u=-half+1.6;u<half-1;u+=7)k.box(u,top(u)+.016,0,3.1,.014,.16,'#efd17f');
 if(!l)for(let u=-half+.8;u<half;u+=1.6)for(const s of [-1,1])k.box(u,top(u)+.02,s*(side-.28),.07,.24,.52,timber);
 for(let u=-half+.3;u<=half;u+=(length-.6)/Math.round(length/(l<2?2.6:5.2)))
  for(const s of [-1,1])k.box(u,top(u)+.55,s*(side-.14),.16,1.08,.18,dark);
 for(const u of [-half+.4,half-.4])for(const s of [-1,1]){
  k.box(u,top(u)+.72,s*(side-.1),.62,1.5,.62,'#ad967b');
  k.box(u,top(u)+1.54,s*(side-.1),.76,.18,.76,cream);
 }
 // Pile bents down to the river bed, braced below the deck.
 const bays=Math.ceil(water*2/11),bay=water*2/bays;
 for(let i=0;i<=bays;i++){
  const u=-water+i*bay;
  k.box(u,-.42,0,.9,.42,width+.9,pale);
  for(const s of [-1,0,1])k.cyl(u,-2.7,s*(side-.35),.34,4.6,timber,l?6:10);
  if(l<2)for(const s of [-1,1])k.beam([u+.36,-.65,-s*(side-.35)],[u+.36,-2.3,s*(side-.35)],.16,.16,'#674831');
 }
 // A low steel truss stands either side of the water.
 const panels=Math.round(water*2/5.6),step=water*2/panels,high=1.9;
 for(const s of [-1,1]){
  const z=s*(side+.22),low=top(0)+.06;
  k.beam([-water,low,z],[water,low,z],.26,.22,dark);
  k.beam([-water+step/2,high,z],[water-step/2,high,z],.26,.24,dark);
  for(let i=0;i<panels;i++){
   const u=-water+i*step;
   k.beam([u,low,z],[u+step/2,high,z],.2,.2,orange);
   k.beam([u+step/2,high,z],[u+step,low,z],.2,.2,orange);
   if(l<2)k.box(u+step/2,high,z,.4,.34,.36,cream);
  }
 }
}
export const riverBridgeModels={riverBridge};
