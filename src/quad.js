// A short, wide utility quad. The rack, grips and wheels stay in this
// footprint even when the front suspension has folded under the fender.
export const quadSizes={quad:[1.38,2.32]};
const H=Math.PI/2,sides=[-1,1],paint=['#d64328','#40898c','#e8a525','#708e43'];
const tire='#26242a',iron='#3d494d',steel='#a7b6b3',seat='#44342d',cream='#ffedbb';

function quad(k,lod=0,v=0){
 const c=paint[v%4],hit=v>=4,near=lod===0,mid=lod<2;
 const box=(x,y,z,w,h,d,color,r=0,...a)=>k.box(x,y,z,w,h,d,color,near?r:0,...a);
 for(const z of [-.703,.703]){
  if(mid)k.cyl(0,.35,z,.069,.96,iron,6,0,0,H);
  for(const s of sides){
   const bent=hit&&z>0&&s===1;
   k.group(bent?.362:s*.475,.35,z,0,bent?.43:0,bent?-.24:0,()=>{
    const disc=(x,r,w,color)=>k.cyl(s*x,0,0,r,w,color,near?12:8,0,0,H);
    disc(0,bent?.277:near?.322:.35,.32,tire);
    disc(.161,.182,.033,steel);
    if(mid)disc(.18,.118,.022,iron);
    if(near){
     disc(.194,.058,.02,cream);
     for(let j=0;j<12;j++){
      const a=j*Math.PI/6,r=bent?.276:.325;
      box(0,r*Math.cos(a),r*Math.sin(a),.34,.05,.088,'#39383b',0,a);
     }
    }
   });
   if(bent)box(.423,.059,z,.367,.118,.565,tire,.055,0,.29);
  }
 }

 box(0,.358,0,1.062,.104,.665,iron,.047);
 box(0,.531,-.02,.529,.425,1.97,iron,.102);
 box(0,.706,-.011,.462,.287,1.316,c,.104);
 box(0,.856,-.236,.474,.187,.921,seat,.09,-.085);
 box(0,.845,.271,.473,.249,.484,c,.101);
 box(0,.767,-.717,1.299,.164,.694,c,.079);
 box(0,.784,.737,hit?.572:1.296,.18,.637,c,.085);
 box(0,.632,1.008,.609,.281,.134,tire,.05);
 box(0,.469,1.087,.77,.088,.088,steel,.034,0,0,hit?.29:0);
 if(mid){
  box(0,.878,.76,.227,.016,.402,cream,.007);
  box(0,.889,.76,.151,.01,.402,c);
 }
 if(hit){
  // A split mudguard sticks up over a dark, exposed wheel well.
  box(-.462,.784,.717,.386,.178,.656,c,.074);
  box(.386,.926,.697,.48,.104,.549,c,.043,.18,-.13,.96);
  k.beam([.24,.719,.924],[.504,1.087,.953],.055,.058,steel);
  if(mid){
   k.tri([.28,.893,.581],[-.085,.898,.739],[.21,.898,.692],iron);
   k.tri([.28,.893,.652],[.09,.898,.746],[.277,.893,.734],tire);
  }
 }
 k.beam([0,.855,.43],[0,1.112,.302],.108,.104,iron);
 box(0,1.126,.302,.251,.15,.153,c,.056);
 for(const s of sides){
  const torn=hit&&s===1,y=torn?.963:1.187;
  k.beam([0,1.11,.31],[s*.375,y,.212],.05,.05,steel);
  box(.396*s,y,.203,.207,.078,.079,tire,.035,0,.24*s,torn?-.49:0);
  box(s*.357,.795,1.043,.22,.132,.069,torn?iron:cream,.034);
  if(!mid)continue;
  box(s*.419,.732,-1.052,.187,.082,.046,'#fb6041',.016);
  k.beam([s*.312,.457,1.083],[s*.357,.714,1.059],.06,.06,steel);
  box(s*.422,.901,-.74,.05,.092,.461,iron);
  if(near){
   k.cyl(.279*s,.567,-.066,.137,.057,steel,10,0,0,H);
   k.cyl(.31*s,.567,-.066,.078,.028,iron,8,0,0,H);
   for(let i=-1;i<=1;i++)box(s*.419,.423,.141*i,.182,.032,.038,tire);
  }
 }
 if(!mid)return;
 for(const j of [-1,0,1]){
  box(0,.939,-.733+j*.207,.888,.052,.051,iron);
  box(0,.662+j*.064,1.083,.467,.027,.023,steel);
 }
 if(near){
  k.cyl(0,.979,.216,.081,.043,steel,10);
  k.cyl(0,1.154,.216,.066,.047,'#253337',10,H);
  k.cyl(0,1.154,.187,.047,.013,'#77abaf',10,H);
 }
}

export const quadModels={quad};
