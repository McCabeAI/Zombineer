import {aged,openDoor} from './decay.js';

const sides=[-1,1], pi=Math.PI;
const fir='#2c6353', cream='#ffe2a9', amber='#df963d', zinc='#899191',
 iron='#343e42', beam='#834d31', pine='#be7c43', rail='#d4a061';

// A former park fire lookout. Each landing switches the direction of travel.
// The last flight enters through a hatch in the floor of the glazed cabin.
export function fireLookout(k,lod,v=0){
 k=aged(k,1);
 const far=lod===2, fine=lod===0, rise=2.62, deck=4*rise;
 const radius=y=>3.12-.066*y;
 const leg=(x,y,z)=>[x*radius(y),y,z*radius(y)];
 for(const x of sides)for(const z of sides){
  k.box(x*3.1,.28,z*3.1,1.08,.56,1.08,'#aa9b80',fine?.09:0);
  k.beam(leg(x,.4,z),leg(x,deck-.2,z),.47,.47,beam);
  k.box(x*3.06,.75,z*3.06,.64,.54,.64,iron);
  if(!far)for(const y of [.94,5.2,9.72]){
   const [a,,b]=leg(x,y,z);
   k.box(a,y,b,.58,.19,.58,'#796451');
   if(fine)k.cyl(a,y,b+z*.31,.072,.095,zinc,6,pi/2);
  }
 }
 for(let i=0;i<4;i++)k.group(0,0,0,0,i*pi/2,0,()=>{
  for(let j=0;j<2;j++){
   const lo=j?5.24:1,hi=j?10.15:5.24;
   // Open the front bay at ground level so the trail meets the stairs.
   if(i===0&&j===0)continue;
   for(const s of sides)k.beam(leg(s,lo,1),leg(-s,hi,1),.22,.23,pine);
   if(!far)k.cyl(0,(lo+hi)/2,radius((lo+hi)/2)+.13,.19,.11,iron,8,pi/2);
  }
  for(const y of [5.24,9.89])k.box(0,y,radius(y),radius(y)*2,.27,.3,beam);
 });
 k.box(.66,.088,2.52,1.54,.176,1.32,'#aa9b80');
 for(let i=0;i<4;i++){
  const s=i%2?-1:1, x=.66*s, y=rise*i, step=rise/13;
  if(i){
   k.box(0,y-.12,2.39*s,4.97,.24,1.12,pine);
   if(!far){
    k.box(0,y+.79,2.9*s,4.97,.13,.11,rail);
    for(const dx of [-2.38,0,2.38])k.box(dx,y+.4,2.9*s,.12,.81,.12,beam);
   }
  }
  for(const side of sides){
   const a=x+.54*side;
   k.beam([a,y+.1,1.86*s],[a,y+rise,-1.86*s],.13,.19,beam);
   if(!far){
    k.beam([a,y+.9,1.86*s],[a,y+rise+.9,-1.86*s],.082,.094,rail);
    for(const t of [0,.5,1])k.box(a,y+rise*t+.46,(1-2*t)*1.86*s,.085,.91,.085,beam);
   }
  }
  if(far)k.beam([x,y+.1,1.86*s],[x,y+rise,-1.86*s],1.12,.14,pine);
  else for(let j=0;j<13;j++)
   k.box(x,y+step*(j+1)-.065,(1.86-3.72*(j+.5)/13)*s,1.14,.13,.313,j%4===1?rail:pine);
 }
 // Wraparound plank deck with an opening for the final stair.
 k.box(-2.4,deck-.21,0,2.26,.42,7.08,beam);
 k.box(1.76,deck-.21,0,3.54,.42,7.08,beam);
 k.box(-.64,deck-.21,-2.55,1.28,.42,1.98,beam);
 k.box(-.64,deck-.21,2.72,1.28,.42,1.64,beam);
 for(let i=0;i<4;i++)k.group(0,deck,0,0,i*pi/2,0,()=>{
  k.box(0,-.16,3.49,7.06,.26,.18,fir);
  for(const y of far?[1.03]:[.48,1.03])k.box(0,y,3.37,6.9,.125,.14,y>.5?cream:rail);
  for(let j=-2;j<2;j++)k.box(1.68*j,.53,3.36,.17,1.13,.17,pine);
  if(fine)for(let j=-7;j<=7;j++)if(j%4)k.box(.42*j,.52,3.36,.064,.92,.064,rail);
 });
 // An enamel pine badge on the public viewing gallery.
 k.group(0,deck+.36,3.54,-.28,0,0,()=>{
  k.box(0,0,0,1.96,1.82,.17,cream,fine?.065:0);
  k.box(0,0,.09,1.76,1.61,.08,fir);
  k.box(0,-.41,.15,.17,.51,.055,amber);
  for(const y of [0,.32])k.tri([-.58+y*.49,y-.37,.175],[.58-y*.49,y-.37,.175],[0,y+.34,.175],cream);
 });
 k.group(0,deck,-.3,0,0,0,()=>{
  k.box(0,.46,0,4.5,.92,4.12,amber);
  k.box(0,1.82,0,4.35,1.91,4.02,'#31505b');
  for(const y of [.14,.96,2.71])k.box(0,y,0,4.69,.17,4.29,fir);
  for(const s of sides){
   for(let j=-2;j<=2;j++){
    k.box(1.085*j,1.82,s*2.035,.13,1.76,.17,cream);
    k.box(s*2.198,1.82,j,.17,1.76,.13,cream);
   }
   if(!far){
    k.box(0,2.25,2.04*s,4.34,.081,.082,cream);
    k.box(2.2*s,2.25,0,.082,.081,4.1,cream);
    k.box(2.19*s,1.63,-.5,.12,1.17,.79,'#647b7c');
   }
  }
  k.box(.54,1.15,2.11,1.22,2.32,.17,fir);
  openDoor(k,lod,.54,1.09,2.22,.95,2.15,fir,-1,1.06);
  if(!far){
   k.box(-1.6,1.63,2.035,.91,1.1,.06,'#18272e');
   k.box(-1.6,1.81,2.18,1.2,.24,.09,beam,0,0,0,-.32);
  }
  // Faded sheet metal, a replacement panel and the four raised hip seams.
  k.box(0,2.83,0,5.67,.25,5.67,cream,fine?.086:0);
  for(let i=0;i<4;i++)k.group(0,0,0,0,i*pi/2,0,()=>{
   const peak=[0,4.54,0], left=[-2.88,2.95,2.88],right=[2.88,2.95,2.88];
   k.tri(left,right,peak,i%2?'#b74730':'#d35637');
   k.beam(left,peak,.13,.12,'#783d32');
   k.box(0,2.95,2.84,5.76,.14,.15,'#893f2e');
   if(!far)for(let j=-3;j<=3;j++){
    const h=Math.abs(j)*.72;
    k.beam([.72*j,2.99,2.86],[.72*j,4.58-h*1.59/2.88,h],.047,.069,'#a9412a');
   }
   if(i===3)k.tri([0,2.97,2.88],[.72,2.97,2.88],[.72,4.16,.72],'#8b6654');
  });
  k.cyl(0,4.52,0,.55,.42,fir,8,0,0,0,.32);
  k.ball(0,4.8,0,.25,.24,.25,amber);
 });
}

export function picnicTable(k,lod,v=0){
 const wood=v===1?'#945338':'#bf7d42', trim=v===1?'#b37d53':'#d99852';
 const fine=lod===0;
 for(const x of [-.77,.77]){
  for(const s of sides){
   k.beam([x,.043,s*.632],[x,.785,s*.161],.133,.15,beam);
   if(lod<2)for(const y of [.34,.73])
    k.cyl(x+Math.sign(x)*.087,y,s*(y>.6?.2:.455),.045,.08,zinc,6,0,0,pi/2);
  }
  k.box(x,.341,0,.14,.139,1.81,beam);
  k.box(x,.727,0,.14,.119,.88,beam);
  if(lod<2)k.beam([x,.383,0],[x*.21,.758,0],.097,.109,wood);
 }
 for(const s of sides){
  k.box(0,.47,s*.771,2.36,.123,.35,trim,fine?.028:0);
  if(fine)for(const x of [-.77,.77])k.cyl(x,.536,s*.771,.034,.017,iron,6);
 }
 for(let i=-1;i<=1;i++){
  const lost=v===2&&i===1;
  if(lost){
   k.box(-.69,.847,.303,1.015,.124,.28,wood);
   k.box(.897,.847,.303,.604,.124,.28,trim);
  }else k.box(0,.847,.303*i,2.40,.124,.28,i===0?wood:trim,fine?.024:0);
  if(fine)for(const x of [-.77,.77])k.cyl(x,.912,.303*i,.034,.017,iron,6);
 }
 if(fine){
  for(const x of [-.94,.42,.66])k.box(x,.91,-.26,.3,.006,.02,'#97653a',0,0,.08);
  k.box(-.32,.91,.02,.64,.006,.023,wood,0,0,-.07);
 }
}
