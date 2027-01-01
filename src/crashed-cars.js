// Each wreck is one car. Build it in chassis coordinates (+Z forward),
// then rest it on the roof, right flank or wheels before applying road yaw.
export const crashSizes={roofCar:[1.94,4.32],sideCar:[1.66,4.32],smashedCar:[1.94,4.32],crushedCar:[1.94,4.32]};
const H=Math.PI/2,pair=[-1,1],rubber='#26242a',cavity='#211d22',iron='#3d4143',rust='#a05232';
const paints=['#cc4937','#3d9197','#e29b38','#624338'];

function wreck(k,lod,v,pose){
 const close=lod===0,mid=lod<2,burnt=v===3,impact=pose==='nose'||pose==='broadside',inverted=pose==='roof';
 const body=paints[v],trim=burnt?'#705e51':'#b7bfaf',glass=burnt?cavity:'#284253',frame=burnt?'#403031':iron;
 const box=(x,y,z,w,h,d,c,r=0,...a)=>k.box(x,y,z,w,h,d,c,close?r:0,...a);
 const n=close?16:8;
 function wheels(){
  for(const front of [false,true]){
   const z=front?(impact?1.09:1.32):-1.31;
   if(mid)box(0,.34,z,1.57,.145,.16,frame);
   for(const s of pair){
    const buckled=front&&s===1;
    const x=s*(buckled?.74:.798);
    k.group(x,.35,z,0,buckled?.25:0,0,()=>{
     const hub=(u,r,w,c)=>k.cyl(u*s,0,0,r,w,c,n,0,0,H);
     hub(0,.35,.26,rubber);
     hub(.133,.211,.04,trim);
     if(mid){
      hub(.158,.137,.019,frame);
      if(close){
       hub(.169,.064,.005,trim);
       for(let i=0;i<6;i++){
        const a=i*Math.PI/3;
        k.cyl(.156*s,.167*Math.cos(a),.167*Math.sin(a),.025,.01,rubber,5,0,0,H);
       }
      }
     }
    });
   }
  }
 }

 function underbody(){
  // Large differences in value separate the exhaust, transmission tunnel
  // and crossmembers from the pan at ordinary play distances.
  box(0,.304,-.024,1.452,.166,3.79,frame,.06);
  box(0,.202,.36,.23,.16,2.19,'#665951',.047);
  for(const s of pair){
   box(.584*s,.186,0,.104,.14,3.44,burnt?'#78523d':'#676765',.027);
   box(0,.206,1.25*s,1.44,.146,.158,rubber,.02);
  }
  box(-.066,.177,1.23,.693,.212,.67,burnt?'#2f2828':'#566367',.056);
  box(.01,.193,-.829,.89,.157,.577,'#28282b',.031);
  box(.31,.151,-1.488,.323,.173,.584,trim,.057);
  k.rod([.31,.14,-1.5],[.31,.14,1.34],.052,trim,6);
  if(!mid)return;
  k.rod([.31,.14,-1.5],[.47,.175,-2.108],.056,trim,7);
  for(let i=-1;i<=1;i++)box(i*.165-.07,.063,1.229,.058,.04,.49,'#857874',.015);
  box(-.32,.21,.47,.425,.105,.68,iron,.028);
  for(const z of [-.568,.598])box(0,.243,z,1.218,.085,.06,rubber);
  if(close){
   for(const z of [-1.19,-.04,.811,1.46])
    for(const x of [-.584,.584])k.cyl(x,.11,z,.04,.023,trim,6);
   for(const s of pair)k.rod([s*.22,.187,-.58],[s*.52,.131,-1.32],.035,iron,6);
  }
 }

 // The side of the car caught across the bus folds down past the
 // passenger seats. Leave torn steel around the hole in the roof.
 function collapsed(){
  box(0,.956,-.23,1.55,.076,2.25,cavity);
  const a=[-.77,.94,-1.46],b=[-.64,1.54,-.96],c=[-.59,1.47,.49],d=[-.73,.93,.91];
  const e=[.71,1.29,-.91],f=[.05,1.03,-.2],h=[.56,1.24,.55];
  k.quad(a,b,c,d,glass);
  k.tri(b,e,f,body);k.tri(b,f,c,body);k.tri(c,f,h,body);
  k.quad(a,[.77,.94,-1.46],e,b,glass);
  k.tri(d,c,[.1,1.02,.76],glass);
  k.beam(a,b,.09,.11,body);k.beam(c,d,.09,.11,body);
  k.beam([.81,.9,-1.45],e,.1,.13,body);
  k.beam([.79,.91,.9],h,.09,.13,body);
  k.beam(b,c,.11,.12,body);
  k.beam(e,f,.09,.08,trim);k.beam(f,h,.09,.08,trim);
  box(.615,1.088,-.27,.53,.12,.87,body,.034,.19,.21,.51);
  if(!mid)return;
  k.tri([-.62,1.57,-.87],[-.19,1.32,-.42],[-.39,1.44,-.53],frame);
  k.beam([.74,.9,-.25],f,.092,.134,frame);
  k.beam([-.73,.99,-.25],[-.61,1.49,-.21],.07,.063,body);
  k.beam([.87,1.26,-.6],[.89,1.05,.26],.052,.04,trim);
  if(close)k.beam([-.65,1.56,-.82],[-.081,1.19,-.19],.042,.048,trim);
 }

 function cabin(){
  const roofY=inverted?1.3:1.51;
  box(0,.859,-.183,1.477,.139,2.484,cavity,.04);
  box(0,roofY+.061,-.213,1.376,.122,1.57,body,.057);
  // The roof posts bridge hollow window openings. Leave a broken edge of
  // glass below the front impact so the interior is visible from above.
  for(const s of pair){
   const x=s*.775,u=s*.63;
   k.beam([x,.89,-1.484],[u,roofY,-.977],.102,.159,body);
   k.beam([x,.9,1.047],[u,roofY,.521],.082,.08,body);
   k.beam([x,.912,-.202],[u,roofY,-.181],.09,.085,frame);
   if(mid){
    box(.81*s,.679,-.087,.074,.509,1.684,body,.021);
    box(.852*s,.665,-.202,.014,.495,.026,frame);
    box(.85*s,.934,-.116,.027,.05,1.744,trim);
    for(const z of [-.703,-.073])box(.855*s,.808,z,.027,.056,.166,trim,.012);
    if(!burnt)box(s*.36,1.043,-.103,.571,.297,.144,'#735343',.056,-.21);
    k.beam([u,roofY-.018,-.945],[u,roofY-.018,.5],.058,.079,trim);
    if(!burnt){
     // Rear side glass only. +X is the exposed flank of the rolled car.
     const a=[x,.954,-1.36],b=[u,roofY,-.917],c=[u,roofY,-.24],d=[x,.954,-.246];
     if(s>0)k.quad(a,b,c,d,glass);
     else k.quad(d,c,b,a,glass);
    }
   }
  }
  if(!burnt){
   const front=(x,t)=>[x,.948+t*(roofY-.948),1.048-.528*t];
   const a=front(-.71,0),b=front(.71,0),c=front(.59,1),d=front(-.6,1);
   k.quad([-.71,.938,-1.454],[-.593,roofY,-.953],[.593,roofY,-.953],[.71,.938,-1.454],glass);
   k.quad(a,b,front(.17,.36),front(-.33,.18),glass);
   k.tri(a,front(-.27,.46),d,glass);
   k.quad(b,c,front(.134,.73),front(.307,.61),glass);
   if(mid){
    k.tri(d,front(-.31,.8),c,glass);
    if(close)for(const [x,t,u,f] of [[-.32,.45,-.68,.67],[.295,.6,.69,.19],[.44,.44,.59,.52],[-.198,.24,.122,0]])
     k.rod(front(x,t),front(u,f),.016,'#a4c6c0',5);
   }
  }
  if(mid&&!inverted){
   // A patch of buckled sheet metal and paint scraped back by the road.
   const edge=[[-.5,-.49],[-.57,-.28],[-.31,-.41],[-.29,-.33],[-.07,-.58],
    [-.16,-.66],[.07,-.8],[-.3,-.75],[-.56,-.59]];
   const rim=([x,z])=>[x,roofY+.126,z];
   for(let i=0;i<edge.length;i++)
    k.tri([-.348,roofY+.139,-.558],rim(edge[i]),rim(edge[(i+1)%edge.length]),
     burnt?cavity:i%3===0?frame:rust);
   if(close){
    k.tri(rim([-.56,.24]),rim([-.27,.093]),rim([-.56,.137]),trim);
    k.tri(rim([-.51,.005]),rim([-.06,-.278]),rim([-.41,-.144]),frame);
   }
  }
 }

 function crumple(){
  // Front rail concertinas unevenly. The exposed engine sits below the
  // folded bonnet, well inside the car's original width and length.
  box(0,.47,1.375,1.38,.238,.996,frame,.055);
  box(0,.713,1.37,1.208,.253,.91,cavity,.06);
  box(-.1,.813,1.328,.72,.447,.61,iron,.086,0,.138);
  box(-.132,1.02,1.34,.443,.137,.524,burnt?rust:'#859394',.034,0,.138);
  box(.037,1.204,.958,1.416,.093,.807,body,.031,-.897,.04,-.158);
  box(-.013,1.38,1.365,1.244,.084,.527,body,.039,.552,-.116,-.184);
  box(.67,.775,1.28,.246,.317,1.009,body,.074,.2,-.236,-.15);
  box(-.702,.783,1.257,.237,.389,.858,body,.067,-.425,.109,.074);
  box(-.167,.44,1.904,1.393,.148,.152,trim,.039,-.116,-.17,-.228);
  box(.638,.304,1.816,.393,.138,.142,frame,.03,.022,.95,.048);
  if(mid){
   k.cyl(-.658,.853,1.64,.151,.122,burnt?cavity:'#ffdb8f',n,H,.118);
   box(.338,.89,1.324,.253,.249,.395,'#6e4031',.031,.02,.169);
   box(-.087,.69,1.83,.801,.317,.098,iron,.024,.308,.12,-.144);
   if(close){
    for(let j=-1;j<=1;j++){
     box(-.144,1.097,1.342+j*.119,.336,.02,.032,frame,.006,0,.138);
     box(-.087,.71+j*.061,1.896,.684,.023,.024,trim,0,0,.12,-.144);
    }
    k.rod([.37,1.023,1.418],[.033,.798,1.68],.041,rubber);
   }
  }
 }

 function build(){
  const nose=impact?.938:2.02;
  box(0,.631,(nose-2.029)/2,1.663,.626,nose+2.029,body,.132);
  box(0,.325,-.103,1.546,.115,impact?2.45:3.7,frame,.027);
  box(0,.879,-1.663,1.568,.191,.743,body,.071);
  box(0,.447,-2.033,1.626,.156,.157,trim,.051,0,.015,.034);
  if(impact)crumple();
  else{
   box(0,.94,1.471,1.555,.102,1.01,body,.036,-.047,.025,.048);
   box(.009,.418,2.024,1.587,.157,.154,trim,.047,0,-.045,.103);
   box(0,.679,2.023,.792,.248,.048,frame,.02);
   underbody();
  }
  if(mid)for(const s of pair){
   box(s*.57,.717,-2.025,.319,.15,.07,burnt?cavity:'#ac382a',.019);
   if(!impact)box(s*.588,.741,2.021,.276,.152,.103,burnt||s<0?cavity:'#ffedc5',.032);
   if(close)box(s*.801,.389,-.14,.077,.092,1.638,frame,.017);
  }
  if(pose==='broadside')collapsed();else cabin();
  wheels();
 }
 if(inverted)k.group(0,1.422,0,0,0,Math.PI,build);
 // The outer face of the wheel changes with its rim detail.
 else if(pose==='side')k.group(.816,[.97,.965,.951][lod],0,0,0,H,build);
 else build();
}

export const crashModels={
 roofCar:(k,lod,v)=>wreck(k,lod,v,'roof'),
 sideCar:(k,lod,v)=>wreck(k,lod,v,'side'),
 crushedCar:(k,lod,v)=>wreck(k,lod,v,'broadside'),
 smashedCar:(k,lod,v)=>wreck(k,lod,v,'nose')
};
