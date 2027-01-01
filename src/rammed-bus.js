// The bus at the tail of the queue. Keep the dislodged wheel, broken
// roof and folded bumper in its footprint so it is still one vehicle.
export const busSizes={rammedBus:[2.72,9.1]};
const rubber='#26242a',steel='#3a4952',rim='#b7c6bd',glass='#28516a',glint='#a6e6e8';
const orange='#f49c20',cream='#fff0c7',stripe='#c64223',seat='#923928';
const sides=[-1,1],H=Math.PI/2;

function rammedBus(k,lod){
 const near=lod===0,mid=lod<2;
 const box=(x,y,z,w,h,d,c,r=0,...a)=>k.box(x,y,z,w,h,d,c,near?r:0,...a);
 const beam=(a,b,w,c)=>k.beam(a,b,w,w,c);

 // The rear half retains the shape and rooftop fans of the transit fleet.
 box(0,.55,-.27,2.12,.4,8.34,steel);
 box(0,1.05,-1.09,2.35,.94,6.7,orange,.14);
 box(0,1.55,-1.09,2.38,.24,6.72,cream,.08);
 box(0,2.16,-2.24,2.26,1.12,4.3,glass,.13);
 box(0,2.83,-1.47,2.35,.37,5.94,orange,.15);
 box(0,3.01,-1.61,2.07,.07,5.38,cream,.033);
 box(0,3.12,-2.64,1.56,.28,2.4,rim,.13);
 box(0,.62,-4.46,2.28,.22,.17,rim,.056);
 if(mid){
  for(const z of [-3.2,-2.09]){
   k.cyl(0,3.26,z,.46,.053,steel,near?16:8);
   if(near){
    k.cyl(0,3.302,z,.13,.051,rim,8);
    for(let j=-2;j<=2;j++)box(0,3.297,z+j*.136,.69,.023,.04,rim);
   }
  }
  box(0,2.15,-4.406,1.89,.91,.062,glass);
  for(let i=-1;i<=1;i++)box(0,1.091+i*.133,-4.442,1.23,.06,.024,steel);
  for(const s of sides)box(.88*s,1.028,-4.435,.22,.37,.09,stripe,.039);
  box(0,3.058,-.62,1.04,.076,.96,steel,.037);
  box(.03,3.121,-.59,.92,.076,.84,orange,.035,.052,-.059);
 }
 for(const s of sides){
  box(1.168*s,1.265,-1.09,.048,.223,6.586,stripe);
  for(let i=0;i<6;i++){
   const z=-4.3+i*1.053;
   box(s*1.101,2.16,z,.124,1.16,.108,cream);
   if(near&&i<4){
    box(s*1.135,2.445,z+.525,.015,.049,.99,steel);
    box(s*1.135,2.548,z+.525,.015,.116,.962,'#56869a');
    if(i===3){
     const crack=(dy,dz)=>[s*1.14,dy,z+dz];
     beam(crack(2.46,.913),crack(2.09,.593),.018,glint);
     beam(crack(2.09,.593),crack(1.659,.667),.018,glint);
     beam(crack(2.09,.593),crack(2.008,.246),.018,glint);
    }
   }
  }
  if(near){
   box(s*1.179,.87,-1.183,.026,.41,1.85,'#d67820');
   for(let j=-1;j<=1;j++)box(s*1.2,.94,-1.183+j*.52,.04,.073,.201,rim);
  }
  for(const z of [-2.83,2.42]){
   const bent=z>0&&s<0;
   if(!mid){
    box(1.04*s,.515,z,.361,1.03,.977,rubber);
    continue;
   }
   k.group((bent?.96:1.027)*s,.515,bent?z-.24:z,0,bent?-.42:0,0,()=>{
    const hub=(x,r,w,c)=>k.cyl(s*x,0,0,r,w,c,near?16:8,0,0,H);
    hub(0,.515,.386,rubber);
    hub(.2,.292,.063,rim);
    hub(.24,.18,.035,steel);
    if(near)hub(.26,.115,.042,rim);
   });
  }
 }

 // The cab folded back to the front axle. The dark cavity and sharp
 // bend in the belt line stay visible when the smaller details drop out.
 box(0,1.11,2.94,2.041,.61,1.61,steel,.087);
 box(0,1.458,2.974,1.91,.124,1.647,rubber);
 for(const s of sides){
  box(1.032*s,1.188,2.50,.179,.88,.791,orange,.04,.355,-.315*s);
  box(1.058*s,1.073,3.147,.219,.81,.819,orange,.05,-.335,.414*s);
  beam([1.145*s,1.552,2.17],[.941*s,1.805,2.822],.209,cream);
  beam([.941*s,1.805,2.822],[1.14*s,1.291,3.586],.183,cream);
  beam([1.098*s,2.774,1.437],[.981*s,1.769,1.881],.136,orange);
  if(mid){
   // Window teeth between the last intact pane and the torn roof.
   for(const [z,h] of [[-.13,.53],[.21,.221],[.49,.329],[1.11,.172],[1.45,.372]]){
    const p=[1.108*s,1.65,z],q=[1.108*s,1.65,z+.314],tip=[1.102*s,1.65+h,z+.08];
    k.tri(p,q,tip,glass);
    k.tri(tip,q,p,glass);
    if(near)beam(p,tip,.026,glint);
   }
   for(const z of [.406,1.494]){
    box(.561*s,1.937,z,.781,.681,.162,seat,.076,z>1?.3:-.12,s*.105);
    box(.561*s,1.726,z+.291,.763,.17,.561,seat,.064);
    if(near)box(.561*s,2.211,z+(z>1?.102:-.048),.548,.124,.163,'#e18a40',.055);
   }
  }
 }
 // A buckled strip of sheet metal juts up over the first two seats.
 box(.024,2.992,1.681,2.287,.176,.724,orange,.068,-.535,.065,.091);
 box(.423,2.949,2.357,1.365,.135,1.123,orange,.046,.648,.149,.142);
 box(.441,2.849,2.361,1.341,.082,1.138,steel,0,.648,.149,.142);
 beam([1.057,2.531,2.643],[1.118,1.388,3.554],.129,orange);
 beam([-.978,2.818,1.972],[-1.136,1.494,3.289],.119,orange);
 box(.31,2.514,2.743,1.757,.287,.236,steel,.048,.19,.15,-.198);
 if(mid){
  box(.41,2.52,2.867,.881,.094,.051,orange,0,.19,.15,-.198);
  box(-.551,2.954,2.288,.654,.098,.739,cream,0,.65,.115,.524);
  box(-.588,2.138,2.471,.653,.639,.184,steel,.065,.43,.102);
  box(.002,1.647,3.39,1.61,.29,.479,steel,.09,.202,-.215,.135);
  box(-.638,1.761,3.244,.639,.151,.291,rubber,.047,.156,.221,.287);
  // Remnants of the windshield on the far pillar.
  k.tri([1.063,2.442,2.706],[.361,2.494,2.787],[1.083,1.488,3.512],glass);
  beam([.361,2.494,2.787],[1.083,1.488,3.512],.034,glint);
  k.ring(-.526,2.008,2.949,.208,.046,rubber,10,5,-.976);
  beam([-.526,2.008,2.949],[-.526,1.356,3.333],.085,steel);
  if(near){
   for(const [x,y,z] of [[-.76,1.86,3.24],[.416,1.927,3.447],[.106,1.827,3.316]]){
    k.tri([x-.125,y,z],[x+.082,y+.183,z-.103],[x+.178,y,z+.036],glass);
    beam([x-.125,y,z],[x+.082,y+.183,z-.103],.025,glint);
   }
   beam([-.706,2.008,2.949],[-.346,2.008,2.949],.051,steel);
   k.cyl(-.526,2.008,2.949,.087,.118,rubber,8,-.976);
  }
 }

 // The lower grille has been driven up against the car at the nose.
 box(.06,.74,4.21,1.91,.64,.17,steel,.045,-.35,.023,.09);
 beam([-.92,1.11,4.27],[.14,.96,4.49],.076,rim);
 beam([.14,.96,4.49],[1.1,1.14,4.32],.076,orange);
 if(mid)for(let i=0;i<3;i++)
  box(.13,.7+i*.081,4.35,.85,.046,.06,rubber,0,.12,.16,.11);

 // A V-shaped bumper and offset grille expose the crushed front rails.
 box(.074,1.092,3.854,1.626,.851,.49,rubber,.061,.31,-.16,.134);
 box(.701,1.375,3.657,.94,.409,.726,orange,.051,-.126,-.213,.19);
 box(-.271,1.454,3.725,1.179,.185,.632,orange,.042,.485,-.311,-.205);
 box(.301,1.541,3.934,.771,.114,.43,cream,.024,.044,-.162,.681);
 box(-.693,1.043,3.685,.861,.528,.463,stripe,.04,.347,-.22,-.36);
 beam([-1.23,.198,4.173],[-.189,.716,3.851],.181,rim);
 beam([-.189,.716,3.851],[1.14,.494,4.38],.226,rim);
 if(mid){
  for(let j=-1;j<=1;j++)box(.049,1.051+j*.117,4.105,.968,.054,.055,rim,0,.34,-.16,.134);
  box(.906,1.242,4.059,.381,.226,.133,cream,.048,0,-.226,.133);
  box(-.884,.919,3.972,.36,.186,.104,rubber,.04,0,-.239,-.347);
  box(-.161,.542,4.049,.426,.185,.042,cream,.013,.26,-.115,.257);
  if(near){
   for(const s of sides){
    box(.84*s,.544,4.009,.182,.181,.838,steel,0,.116,-.234*s);
    beam([1.177*s,1.268,2.106],[1.087*s,1.531,2.783],.131,stripe);
    beam([1.087*s,1.531,2.783],[1.235*s,1.042,3.601],.127,stripe);
   }
  }
 }
}
export const busModels={rammedBus};
